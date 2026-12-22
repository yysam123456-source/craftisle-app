/**
 * HAR (HTTP Archive) reader for the B7 family. One parser feeds three tools:
 * the analyser, the before/after comparison and the sanitiser. Everything here
 * is pure so the same code runs in the page and in tests.
 */

import { fail, ok, type ToolOutcome } from "./types";

export type HarEntry = {
  index: number;
  method: string;
  url: string;
  host: string;
  path: string;
  status: number;
  statusText: string;
  mimeType: string;
  startedDateTime: string;
  time: number;
  size: number;
  transferred: number;
  resourceType: string;
  cacheHit: boolean;
  blocked: boolean;
  serverIP: string | null;
  started: number;
};

export type HarDocument = {
  entries: HarEntry[];
  creator: string | null;
  version: string | null;
  pages: number;
};

export type HarReport = {
  document: HarDocument;
  requestCount: number;
  transferredBytes: number;
  uncompressedBytes: number;
  slowest: HarEntry[];
  largest: HarEntry[];
  byStatus: { label: string; count: number }[];
  byType: { label: string; count: number; bytes: number }[];
  byHost: { host: string; count: number; bytes: number; time: number }[];
  failures: HarEntry[];
  cacheHits: number;
  thirdPartyShare: number;
  warnings: string[];
};

const bodySize = (entry: Record<string, unknown>): number => {
  const response = (entry.response ?? {}) as Record<string, unknown>;
  const content = (response.content ?? {}) as Record<string, unknown>;
  const size = Number(content.size);
  if (Number.isFinite(size) && size > 0) return size;
  const text = typeof content.text === "string" ? content.text : "";
  if (text) return text.length;
  const body = Number(response.bodySize);
  return Number.isFinite(body) && body > 0 ? body : 0;
};

const transferred = (entry: Record<string, unknown>): number => {
  const response = (entry.response ?? {}) as Record<string, unknown>;
  const value = Number(response.bodySize);
  if (Number.isFinite(value) && value >= 0) return value;
  return bodySize(entry);
};

/** Build a normalised entry list from a parsed HAR object. */
export function readHar(text: string): ToolOutcome<HarDocument> {
  let parsed: unknown;
  try {
    parsed = JSON.parse(text);
  } catch (error) {
    return fail(error instanceof Error ? `That is not valid JSON: ${error.message}` : "That is not valid JSON.");
  }
  if (!parsed || typeof parsed !== "object") return fail("A HAR file is a JSON object.");
  const root = parsed as Record<string, unknown>;
  const log = (root.log ?? {}) as Record<string, unknown>;
  const rawEntries = Array.isArray(log.entries) ? (log.entries as Record<string, unknown>[]) : null;
  if (!rawEntries) return fail("No log.entries array: this is not a HAR file.");

  const entries: HarEntry[] = [];
  rawEntries.forEach((entry, index) => {
    const request = (entry.request ?? {}) as Record<string, unknown>;
    const response = (entry.response ?? {}) as Record<string, unknown>;
    const url = typeof request.url === "string" ? request.url : "";
    let host = "";
    let path = "";
    try {
      const parsedUrl = new URL(url);
      host = parsedUrl.host;
      path = `${parsedUrl.pathname}${parsedUrl.search}`;
    } catch {
      host = "(invalid url)";
      path = url;
    }
    const content = (response.content ?? {}) as Record<string, unknown>;
    const timings = (entry.timings ?? {}) as Record<string, unknown>;
    const wait = Number(timings.wait);
    const status = Number(response.status);
    entries.push({
      index: index + 1,
      method: typeof request.method === "string" ? request.method : "GET",
      url,
      host,
      path,
      status: Number.isFinite(status) ? status : 0,
      statusText: typeof response.statusText === "string" ? response.statusText : "",
      mimeType: typeof content.mimeType === "string" ? content.mimeType : "",
      startedDateTime: typeof entry.startedDateTime === "string" ? entry.startedDateTime : "",
      time: Number(entry.time) || 0,
      size: bodySize(entry),
      transferred: transferred(entry),
      resourceType: typeof entry._resourceType === "string" ? entry._resourceType : "",
      cacheHit: Number(response.status) === 304 || Number(wait) === 0,
      blocked: entry._blockedQueueing != null,
      serverIP: typeof response._serverIPAddress === "string" ? response._serverIPAddress : null,
      started: Date.parse(typeof entry.startedDateTime === "string" ? entry.startedDateTime : "") || 0,
    });
  });

  if (entries.length === 0) return fail("The HAR contains no requests.");
  return ok({
    entries,
    creator: typeof (log.creator as Record<string, unknown> | undefined)?.name === "string"
      ? String((log.creator as Record<string, unknown>).name)
      : null,
    version: typeof log.version === "string" ? log.version : null,
    pages: Array.isArray(log.pages) ? log.pages.length : 0,
  });
}

const mimePrefix = (mime: string): string => {
  const value = mime.toLowerCase();
  if (value.includes("javascript")) return "script";
  if (value.startsWith("text/css")) return "stylesheet";
  if (value.startsWith("image/")) return "image";
  if (value.startsWith("font/") || value.includes("woff") || value.includes("ttf")) return "font";
  if (value.includes("json")) return "fetch/xhr";
  if (value.startsWith("text/html")) return "document";
  if (value.startsWith("video/") || value.startsWith("audio/")) return "media";
  return "other";
};

const pct = (part: number, whole: number): number => (whole === 0 ? 0 : Math.round((part / whole) * 1000) / 10);

/** Summarise one HAR: volume, weight, slowest, heaviest, failures, third parties. */
export function analyseHar(text: string): ToolOutcome<HarReport> {
  const read = readHar(text);
  if (!read.ok) return read;
  const document = read.value;
  const entries = document.entries;

  const typeMap = new Map<string, { count: number; bytes: number }>();
  const hostMap = new Map<string, { count: number; bytes: number; time: number }>();
  const statusMap = new Map<string, number>();
  let transferredBytes = 0;
  let uncompressedBytes = 0;
  let cacheHits = 0;
  const failures: HarEntry[] = [];

  for (const entry of entries) {
    const type = entry.resourceType || mimePrefix(entry.mimeType);
    const typeEntry = typeMap.get(type) ?? { count: 0, bytes: 0 };
    typeEntry.count += 1;
    typeEntry.bytes += entry.size;
    typeMap.set(type, typeEntry);

    const hostEntry = hostMap.get(entry.host) ?? { count: 0, bytes: 0, time: 0 };
    hostEntry.count += 1;
    hostEntry.bytes += entry.size;
    hostEntry.time += entry.time;
    hostMap.set(entry.host, hostEntry);

    transferredBytes += entry.transferred;
    uncompressedBytes += entry.size;
    if (entry.cacheHit) cacheHits += 1;

    const bucket = entry.status === 0 ? "failed" : `${Math.floor(entry.status / 100)}xx`;
    statusMap.set(bucket, (statusMap.get(bucket) ?? 0) + 1);
    if (entry.status === 0 || entry.status >= 400) failures.push(entry);
  }

  const origin = entries[0]?.host ?? "";
  const byHost = [...hostMap.entries()]
    .map(([host, value]) => ({ host, ...value }))
    .sort((a, b) => b.bytes - a.bytes || b.count - a.count);
  const thirdPartyRequests = byHost.filter((entry) => entry.host !== origin).reduce((sum, entry) => sum + entry.count, 0);

  const warnings: string[] = [];
  if (failures.length > 0) warnings.push(`${failures.length} requests failed (status 0 or 4xx/5xx).`);
  const slowest = [...entries].sort((a, b) => b.time - a.time).slice(0, 10);
  if (slowest[0] && slowest[0].time > 1000) warnings.push(`The slowest request took ${Math.round(slowest[0].time)} ms: ${slowest[0].path}`);
  const renderBlocking = entries.filter((entry) => mimePrefix(entry.mimeType) === "script" && !entry.path.includes("async") && entry.size > 100_000);
  if (renderBlocking.length > 0) warnings.push(`${renderBlocking.length} script responses are larger than 100 KB; check whether they are deferred.`);
  if (cacheHits === 0 && entries.length > 20) warnings.push("No 304s and no zero-wait responses: nothing in this capture came from cache.");

  return ok({
    document,
    requestCount: entries.length,
    transferredBytes,
    uncompressedBytes,
    slowest,
    largest: [...entries].sort((a, b) => b.size - a.size).slice(0, 10),
    byStatus: [...statusMap.entries()].map(([label, count]) => ({ label, count })).sort((a, b) => b.count - a.count),
    byType: [...typeMap.entries()]
      .map(([label, value]) => ({ label, ...value }))
      .sort((a, b) => b.bytes - a.bytes),
    byHost,
    failures,
    cacheHits,
    thirdPartyShare: pct(thirdPartyRequests, entries.length),
    warnings,
  });
}

const fmtBytes = (bytes: number): string => {
  const units = ["B", "KB", "MB", "GB"];
  let value = bytes;
  let unit = 0;
  while (value >= 1024 && unit < units.length - 1) {
    value /= 1024;
    unit += 1;
  }
  return `${unit === 0 ? Math.round(value) : value.toFixed(1)} ${units[unit]}`;
};

export function formatHarReport(report: HarReport): string {
  const out: string[] = [];
  out.push(`Requests          ${report.requestCount}`);
  out.push(`Transferred       ${fmtBytes(report.transferredBytes)}`);
  out.push(`Uncompressed      ${fmtBytes(report.uncompressedBytes)}`);
  out.push(`From cache        ${report.cacheHits} (${pct(report.cacheHits, report.requestCount)}%)`);
  out.push(`Third-party share ${report.thirdPartyShare}%`);
  out.push("");
  out.push("BY STATUS");
  for (const entry of report.byStatus) out.push(`  ${entry.label.padEnd(8)}${entry.count}`);
  out.push("");
  out.push("BY TYPE");
  for (const entry of report.byType) out.push(`  ${entry.label.padEnd(12)}${String(entry.count).padStart(4)}  ${fmtBytes(entry.bytes).padStart(9)}`);
  out.push("");
  out.push("BY HOST (heaviest first)");
  for (const entry of report.byHost.slice(0, 15)) {
    out.push(`  ${entry.host.padEnd(32)}${String(entry.count).padStart(4)}  ${fmtBytes(entry.bytes).padStart(9)}  ${Math.round(entry.time)} ms`);
  }
  if (report.byHost.length > 15) out.push(`  … ${report.byHost.length - 15} more hosts`);
  out.push("");
  out.push("SLOWEST");
  for (const entry of report.slowest) out.push(`  ${String(Math.round(entry.time)).padStart(6)} ms  ${entry.status}  ${entry.path.slice(0, 90)}`);
  out.push("");
  out.push("LARGEST");
  for (const entry of report.largest) out.push(`  ${fmtBytes(entry.size).padStart(9)}  ${entry.status}  ${entry.path.slice(0, 90)}`);
  if (report.warnings.length) {
    out.push("");
    out.push("WARNINGS");
    for (const warning of report.warnings) out.push(`  ! ${warning}`);
  }
  return out.join("\n");
}

export type HarComparison = {
  before: { requests: number; bytes: number; time: number };
  after: { requests: number; bytes: number; time: number };
  added: HarEntry[];
  removed: HarEntry[];
  changed: { url: string; beforeStatus: number; afterStatus: number; beforeTime: number; afterTime: number; beforeSize: number; afterSize: number }[];
  warnings: string[];
};

const keyOf = (entry: HarEntry): string => `${entry.method} ${entry.url.split("#")[0]}`;

export function compareHar(beforeText: string, afterText: string): ToolOutcome<HarComparison> {
  const before = readHar(beforeText);
  if (!before.ok) return before;
  const after = readHar(afterText);
  if (!after.ok) return after;

  const beforeMap = new Map<string, HarEntry>();
  for (const entry of before.value.entries) beforeMap.set(keyOf(entry), entry);
  const afterMap = new Map<string, HarEntry>();
  for (const entry of after.value.entries) afterMap.set(keyOf(entry), entry);

  const added = [...afterMap.entries()].filter(([key]) => !beforeMap.has(key)).map(([, entry]) => entry);
  const removed = [...beforeMap.entries()].filter(([key]) => !afterMap.has(key)).map(([, entry]) => entry);

  const changed: HarComparison["changed"] = [];
  for (const [key, entry] of afterMap) {
    const previous = beforeMap.get(key);
    if (!previous) continue;
    const timeDelta = Math.abs(entry.time - previous.time) / Math.max(previous.time, 1);
    const sizeDelta = Math.abs(entry.size - previous.size) / Math.max(previous.size, 1);
    if (entry.status !== previous.status || timeDelta > 0.25 || sizeDelta > 0.25) {
      changed.push({
        url: entry.path,
        beforeStatus: previous.status,
        afterStatus: entry.status,
        beforeTime: Math.round(previous.time),
        afterTime: Math.round(entry.time),
        beforeSize: previous.size,
        afterSize: entry.size,
      });
    }
  }

  const total = (entries: HarEntry[]) => ({
    requests: entries.length,
    bytes: entries.reduce((sum, entry) => sum + entry.size, 0),
    time: Math.round(entries.reduce((sum, entry) => Math.max(sum, entry.time), 0)),
  });

  const warnings: string[] = [];
  const beforeTotal = total(before.value.entries);
  const afterTotal = total(after.value.entries);
  if (added.length > 0) warnings.push(`${added.length} new requests appeared.`);
  if (removed.length > 0) warnings.push(`${removed.length} requests disappeared.`);
  const byteDelta = afterTotal.bytes - beforeTotal.bytes;
  if (Math.abs(byteDelta) / Math.max(beforeTotal.bytes, 1) > 0.1) {
    warnings.push(`Total weight moved ${byteDelta > 0 ? "up" : "down"} ${fmtBytes(Math.abs(byteDelta))} (${pct(Math.abs(byteDelta), beforeTotal.bytes)}%).`);
  }
  if (beforeTotal.requests !== afterTotal.requests) warnings.push("The request counts differ, so single-request timings are not directly comparable.");

  return ok({ before: beforeTotal, after: afterTotal, added, removed, changed, warnings });
}

export function formatHarComparison(comparison: HarComparison): string {
  const out: string[] = [];
  out.push(`Requests   ${comparison.before.requests} → ${comparison.after.requests}`);
  out.push(`Weight     ${fmtBytes(comparison.before.bytes)} → ${fmtBytes(comparison.after.bytes)}`);
  out.push(`Slowest    ${comparison.before.time} ms → ${comparison.after.time} ms`);
  out.push("");
  out.push(`ADDED (${comparison.added.length})`);
  if (comparison.added.length === 0) out.push("  none");
  for (const entry of comparison.added.slice(0, 100)) out.push(`  + ${entry.status} ${fmtBytes(entry.size).padStart(9)}  ${entry.path.slice(0, 100)}`);
  out.push("");
  out.push(`REMOVED (${comparison.removed.length})`);
  if (comparison.removed.length === 0) out.push("  none");
  for (const entry of comparison.removed.slice(0, 100)) out.push(`  - ${entry.status} ${fmtBytes(entry.size).padStart(9)}  ${entry.path.slice(0, 100)}`);
  out.push("");
  out.push(`CHANGED (${comparison.changed.length})`);
  if (comparison.changed.length === 0) out.push("  none");
  for (const entry of comparison.changed.slice(0, 100)) {
    out.push(`  ~ ${entry.url.slice(0, 80)}`);
    out.push(`      status ${entry.beforeStatus} → ${entry.afterStatus}, ${entry.beforeTime} → ${entry.afterTime} ms, ${fmtBytes(entry.beforeSize)} → ${fmtBytes(entry.afterSize)}`);
  }
  if (comparison.warnings.length) {
    out.push("");
    out.push("WARNINGS");
    for (const warning of comparison.warnings) out.push(`  ! ${warning}`);
  }
  return out.join("\n");
}

/** Header names whose values carry credentials or identifiers. */
const SECRET_HEADERS = new Set([
  "authorization", "cookie", "set-cookie", "proxy-authorization", "x-api-key", "x-auth-token",
  "x-csrf-token", "x-xsrf-token", "x-amz-security-token", "x-goog-signature",
]);

const QUERY_SECRETS = /^(token|access_token|id_token|refresh_token|api_key|apikey|key|secret|password|passwd|pwd|sig|signature|auth|session|sessionid|sid|code|jwt|bearer)$/i;

export type SanitiseStats = {
  headers: number;
  cookies: number;
  query: number;
  bodies: number;
  total: number;
};

/** Replace credential-bearing values in a HAR while keeping its shape. */
export function sanitiseHar(text: string): ToolOutcome<{ text: string; stats: SanitiseStats }> {
  let parsed: unknown;
  try {
    parsed = JSON.parse(text);
  } catch (error) {
    return fail(error instanceof Error ? `That is not valid JSON: ${error.message}` : "That is not valid JSON.");
  }
  const root = parsed as Record<string, unknown>;
  const log = (root.log ?? {}) as Record<string, unknown>;
  if (!Array.isArray(log.entries)) return fail("No log.entries array: this is not a HAR file.");

  const stats: SanitiseStats = { headers: 0, cookies: 0, query: 0, bodies: 0, total: 0 };

  const scrubUrl = (url: string): string => {
    try {
      const parsedUrl = new URL(url);
      for (const [name] of [...parsedUrl.searchParams.entries()]) {
        if (QUERY_SECRETS.test(name)) {
          parsedUrl.searchParams.set(name, "[redacted]");
          stats.query += 1;
        }
      }
      return parsedUrl.toString();
    } catch {
      return url;
    }
  };

  for (const entry of log.entries as Record<string, unknown>[]) {
    for (const side of ["request", "response"] as const) {
      const message = entry[side] as Record<string, unknown> | undefined;
      if (!message) continue;
      if (typeof message.url === "string") message.url = scrubUrl(message.url);

      const headers = message.headers;
      if (Array.isArray(headers)) {
        for (const header of headers as Record<string, unknown>[]) {
          const name = String(header.name ?? "").toLowerCase();
          if (SECRET_HEADERS.has(name)) {
            header.value = "[redacted]";
            stats.headers += 1;
          }
        }
      }

      const cookies = message.cookies;
      if (Array.isArray(cookies)) {
        for (const cookie of cookies as Record<string, unknown>[]) {
          if (cookie.value !== undefined) {
            cookie.value = "[redacted]";
            stats.cookies += 1;
          }
        }
      }

      const content = message.content as Record<string, unknown> | undefined;
      if (content && typeof content.text === "string" && content.text.length > 0) {
        const mime = String(content.mimeType ?? "");
        if (/json|javascript|xml|text/i.test(mime)) {
          const original = content.text;
          content.text = original
            .replace(/("?(?:password|passwd|secret|token|access_token|refresh_token|api[_-]?key|authorization|cookie|session[_-]?id)"?\s*:\s*)"[^"]*"/gi, '$1"[redacted]"')
            .replace(/\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}\b/g, "[redacted-email]")
            .replace(/\bBearer\s+[A-Za-z0-9._~+/-]+=*\b/gi, "Bearer [redacted]");
          if (content.text !== original) stats.bodies += 1;
        }
      }
    }
  }

  stats.total = stats.headers + stats.cookies + stats.query + stats.bodies;
  if (stats.total === 0) {
    return ok({ text, stats });
  }
  return ok({ text: JSON.stringify(root, null, 2), stats });
}
