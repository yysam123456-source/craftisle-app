/**
 * Chrome net-export log reading. A netlog is a JSON file with a `constants`
 * block that maps event names to numbers and an `events` array that refers to
 * those numbers, so the parser has to invert the map before it can say
 * anything about a request.
 *
 * Scope: what a support engineer asks first — which hosts were contacted, which
 * requests failed and with what error, and where the time went. Byte-level
 * detail (sockets, QUIC sessions, proxy steps) is counted but not expanded.
 */

import { fail, ok, type ToolOutcome } from "./types";

type RawEvent = {
  time?: string;
  type?: number;
  phase?: number;
  source?: { id?: number | string; type?: number };
  params?: Record<string, unknown>;
};

type RawNetlog = {
  constants?: { logEventTypes?: Record<string, number>; logEventPhase?: Record<string, number> };
  events?: RawEvent[];
};

export type NetlogRequest = {
  id: string;
  url: string;
  host: string;
  error: string | null;
  status: number | null;
  startedAt: string | null;
  endedAt: string | null;
};

export type NetlogSummary = {
  startedAt: string | null;
  endedAt: string | null;
  eventCount: number;
  requestCount: number;
  hosts: { host: string; requests: number; failures: number }[];
  errors: { code: string; count: number; sample: string }[];
  eventTypes: { name: string; count: number }[];
  failed: NetlogRequest[];
};

const PHASE_BEGIN = 0;
const PHASE_END = 1;

/** Chrome writes hosts as URLs; the summary groups by the host part. */
const hostOf = (url: string): string => {
  try {
    return new URL(url).host || url;
  } catch {
    const match = /^[a-z]+:\/\/([^/?#]+)/i.exec(url);
    return match ? match[1] : url;
  }
};

const num = (value: unknown): number | null => (typeof value === "number" && Number.isFinite(value) ? value : null);

export function summariseNetlog(text: string): ToolOutcome<NetlogSummary> {
  if (text.trim() === "") return fail("Paste a net-export log first.");
  let raw: RawNetlog;
  try {
    raw = JSON.parse(text) as RawNetlog;
  } catch (error) {
    return fail(`That is not valid JSON: ${(error as Error).message.slice(0, 80)}`);
  }
  const events = raw.events;
  if (!Array.isArray(events) || events.length === 0) {
    return fail("No events array found — this does not look like a Chrome net-export log.");
  }

  const typeNames = new Map<number, string>();
  for (const [name, id] of Object.entries(raw.constants?.logEventTypes ?? {})) {
    if (typeof id === "number") typeNames.set(id, name);
  }
  const nameOf = (type: number | undefined): string => (type === undefined ? "UNKNOWN" : typeNames.get(type) ?? `TYPE_${type}`);

  const typeCounts = new Map<string, number>();
  const beginById = new Map<string, { url: string; time: string | null }>();
  const endById = new Map<string, { netError: string | null; status: number | null; time: string | null }>();

  for (const event of events) {
    const name = nameOf(event.type);
    typeCounts.set(name, (typeCounts.get(name) ?? 0) + 1);
    if (name !== "URL_REQUEST") continue;
    const id = event.source?.id;
    if (id === undefined) continue;
    const key = String(id);
    const params = event.params ?? {};
    const url = typeof params.url === "string" ? params.url : null;

    if (event.phase === PHASE_BEGIN && url) {
      beginById.set(key, { url, time: typeof event.time === "string" ? event.time : null });
    } else if (event.phase === PHASE_END) {
      const rawError = params.net_error;
      const netError =
        typeof rawError === "number" ? (rawError === 0 ? null : `net::${rawError}`) : typeof rawError === "string" && rawError !== "OK" ? rawError : null;
      const status = num(params.http_status_code) ?? num(params.status_code);
      const previous = endById.get(key);
      endById.set(key, {
        netError: netError ?? previous?.netError ?? null,
        status: status ?? previous?.status ?? null,
        time: typeof event.time === "string" ? event.time : previous?.time ?? null,
      });
    }
  }

  if (beginById.size === 0) {
    return fail("No URL_REQUEST events with a URL — the log may have been captured with a reduced event set.");
  }

  const requests: NetlogRequest[] = [];
  for (const [id, begin] of beginById) {
    const end = endById.get(id);
    requests.push({
      id,
      url: begin.url,
      host: hostOf(begin.url),
      error: end?.netError ?? null,
      status: end?.status ?? null,
      startedAt: begin.time,
      endedAt: end?.time ?? null,
    });
  }

  const hostMap = new Map<string, { requests: number; failures: number }>();
  for (const request of requests) {
    const row = hostMap.get(request.host) ?? { requests: 0, failures: 0 };
    row.requests += 1;
    if (request.error) row.failures += 1;
    hostMap.set(request.host, row);
  }
  const hosts = [...hostMap.entries()]
    .map(([host, row]) => ({ host, ...row }))
    .sort((a, b) => b.requests - a.requests || a.host.localeCompare(b.host))
    .slice(0, 20);

  const errorMap = new Map<string, { count: number; sample: string }>();
  for (const request of requests) {
    if (!request.error) continue;
    const row = errorMap.get(request.error) ?? { count: 0, sample: request.url };
    row.count += 1;
    errorMap.set(request.error, row);
  }
  const errors = [...errorMap.entries()]
    .map(([code, row]) => ({ code, ...row }))
    .sort((a, b) => b.count - a.count)
    .slice(0, 15);

  const eventTypes = [...typeCounts.entries()]
    .map(([name, count]) => ({ name, count }))
    .sort((a, b) => b.count - a.count)
    .slice(0, 12);

  const times = events.map((event) => (typeof event.time === "string" ? event.time : null)).filter((value): value is string => Boolean(value));
  const failed = requests.filter((request) => request.error).slice(0, 20);

  return ok({
    startedAt: times[0] ?? null,
    endedAt: times.length > 0 ? times[times.length - 1] : null,
    eventCount: events.length,
    requestCount: requests.length,
    hosts,
    errors,
    eventTypes,
    failed,
  });
}

/** Render the summary as the fixed-width report the tool shows. */
export function formatNetlogSummary(summary: NetlogSummary): string {
  const lines: string[] = [
    `events      ${summary.eventCount.toLocaleString("en-US")}`,
    `requests    ${summary.requestCount.toLocaleString("en-US")}`,
    `window      ${summary.startedAt ?? "—"} → ${summary.endedAt ?? "—"}`,
    "",
    "hosts (top 20)",
  ];
  for (const host of summary.hosts) {
    lines.push(`  ${String(host.requests).padStart(5)} req  ${String(host.failures).padStart(4)} fail  ${host.host}`);
  }
  if (summary.errors.length > 0) {
    lines.push("", "errors");
    for (const error of summary.errors) {
      lines.push(`  ${String(error.count).padStart(5)} ×  ${error.code}  e.g. ${error.sample.slice(0, 90)}`);
    }
  } else {
    lines.push("", "errors", "  none: every request completed without a net error.");
  }
  if (summary.failed.length > 0) {
    lines.push("", "failed requests");
    for (const request of summary.failed.slice(0, 12)) {
      lines.push(`  ${request.error}  ${request.url.slice(0, 110)}`);
    }
  }
  lines.push("", "event types (top 12)");
  for (const type of summary.eventTypes) lines.push(`  ${String(type.count).padStart(6)}  ${type.name}`);
  return lines.join("\n");
}
