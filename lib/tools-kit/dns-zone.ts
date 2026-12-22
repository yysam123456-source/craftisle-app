/**
 * BIND-style zone file reader for the B7 family. Handles $ORIGIN, $TTL, the
 * three spellings of an inherited owner name, parentheses that continue a
 * record across lines, and comments outside quotes — enough to audit a zone
 * without querying a nameserver.
 */

import { fail, ok, type ToolOutcome } from "./types";

export type ZoneRecord = {
  line: number;
  name: string;
  ttl: number | null;
  className: string | null;
  type: string;
  data: string;
};

export type ZoneReport = {
  origin: string;
  records: ZoneRecord[];
  byType: { type: string; count: number }[];
  warnings: string[];
};

const TYPES = new Set([
  "A", "AAAA", "CNAME", "MX", "TXT", "NS", "SOA", "SRV", "PTR", "CAA",
  "DS", "DNSKEY", "NSEC", "NSEC3", "NSEC3PARAM", "TLSA", "SSHFP", "HINFO",
  "SPF", "NAPTR", "LOC", "URI", "ALIAS", "DNAME", "HTTPS", "SVCB",
]);

/** Strip a comment, but only when the semicolon sits outside a quoted string. */
function stripComment(line: string): string {
  let quoted = false;
  for (let i = 0; i < line.length; i += 1) {
    const char = line[i];
    if (char === '"') quoted = !quoted;
    else if (char === ";" && !quoted) return line.slice(0, i);
  }
  return line;
}

function tokenise(line: string): string[] {
  const tokens: string[] = [];
  let current = "";
  let quoted = false;
  for (const char of line) {
    if (char === '"') {
      quoted = !quoted;
      current += char;
      continue;
    }
    if (!quoted && /\s/.test(char)) {
      if (current !== "") tokens.push(current);
      current = "";
      continue;
    }
    current += char;
  }
  if (current !== "") tokens.push(current);
  return tokens;
}

const IPV4 = /^(?:25[0-5]|2[0-4]\d|1?\d?\d)(?:\.(?:25[0-5]|2[0-4]\d|1?\d?\d)){3}$/;
const IPV6 = /^[0-9a-f:]+$/i;

export function parseZone(text: string): ToolOutcome<ZoneReport> {
  const raw = text.replace(/\r\n/g, "\n").split("\n");
  if (text.trim() === "") return fail("Paste a zone file.");

  let origin = ".";
  let defaultTtl: number | null = null;
  let previousName: string | null = null;
  const records: ZoneRecord[] = [];
  const warnings: string[] = [];

  let buffer = "";
  let bufferStart = 0;
  let depth = 0;

  for (let index = 0; index < raw.length; index += 1) {
    const original = raw[index];
    const stripped = stripComment(original);
    if (stripped.trim() === "" && depth === 0) continue;

    const trimmed = stripped.trim();
    const opens = (trimmed.match(/\(/g) ?? []).length;
    const closes = (trimmed.match(/\)/g) ?? []).length;

    if (depth === 0) {
      bufferStart = index + 1;
      buffer = original.startsWith(" ") || original.startsWith("\t") ? ` __INHERIT__ ${stripped.trim()}` : stripped;
      buffer = buffer.replace(/[()]/g, " ");
      depth = opens - closes;
    } else {
      buffer += ` ${trimmed.replace(/[()]/g, " ")}`;
      depth += opens - closes;
    }
    if (depth > 0) continue;

    const lineText = buffer.replace(/\s+/g, " ").trim();
    buffer = "";
    if (lineText === "") continue;

    const tokens = tokenise(lineText);
    if (tokens.length === 0) continue;

    if (tokens[0].startsWith("$")) {
      const directive = tokens[0].toUpperCase();
      if (directive === "$ORIGIN" && tokens[1]) {
        origin = tokens[1];
      } else if (directive === "$TTL" && tokens[1]) {
        const ttl = Number(tokens[1]);
        if (Number.isFinite(ttl)) defaultTtl = ttl;
      } else if (directive === "$INCLUDE") {
        warnings.push(`Line ${bufferStart}: $INCLUDE pulls in another file; its records are not in this text.`);
      }
      continue;
    }

    let cursor = 0;
    let name: string;
    if (tokens[0] === "__INHERIT__") {
      name = previousName ?? "@";
      cursor = 1;
    } else {
      name = tokens[0];
      cursor = 1;
    }
    previousName = name;

    let ttl: number | null = null;
    let className: string | null = null;
    if (tokens[cursor] && /^\d+$/.test(tokens[cursor])) {
      ttl = Number(tokens[cursor]);
      cursor += 1;
    }
    if (tokens[cursor] && /^(IN|CH|HS)$/i.test(tokens[cursor])) {
      className = tokens[cursor].toUpperCase();
      cursor += 1;
    }

    const type = (tokens[cursor] ?? "").toUpperCase();
    if (!TYPES.has(type)) {
      warnings.push(`Line ${bufferStart}: "${type || tokens.join(" ")}" is not a record type this reader knows.`);
      continue;
    }
    cursor += 1;

    records.push({
      line: bufferStart,
      name,
      ttl: ttl ?? defaultTtl,
      className,
      type,
      data: tokens.slice(cursor).join(" "),
    });
  }

  const counts = new Map<string, number>();
  for (const record of records) counts.set(record.type, (counts.get(record.type) ?? 0) + 1);
  const byType = [...counts.entries()]
    .map(([type, count]) => ({ type, count }))
    .sort((a, b) => b.count - a.count || a.type.localeCompare(b.type));

  if (records.length === 0) return fail("No records were recognised in that text.");

  for (const record of records) {
    if (record.type === "A" && !IPV4.test(record.data.split(" ")[0] ?? "")) {
      warnings.push(`Line ${record.line}: ${record.name} A "${record.data}" is not an IPv4 address.`);
    }
    if (record.type === "AAAA" && !IPV6.test(record.data.split(" ")[0] ?? "")) {
      warnings.push(`Line ${record.line}: ${record.name} AAAA "${record.data}" is not an IPv6 address.`);
    }
    if (record.type === "MX") {
      const parts = record.data.split(" ");
      if (parts.length < 2 || !/^\d+$/.test(parts[0])) {
        warnings.push(`Line ${record.line}: ${record.name} MX needs a preference and an exchange host.`);
      }
    }
    if (record.ttl === null) {
      warnings.push(`Line ${record.line}: ${record.name} ${record.type} has no TTL and no $TTL is in effect.`);
    }
  }

  const names = new Set(records.map((record) => `${record.name}:${record.type}`));
  for (const record of records) {
    if (record.type !== "CNAME") continue;
    const siblings = records.filter((other) => other.name === record.name && other.type !== "CNAME" && other.type !== "RRSIG");
    if (siblings.length > 0) {
      warnings.push(`Line ${record.line}: ${record.name} has a CNAME beside ${[...new Set(siblings.map((item) => item.type))].join(", ")}. RFC 1034 forbids that.`);
    }
  }

  if (!names.has("@:SOA") && !records.some((record) => record.type === "SOA")) {
    warnings.push("No SOA record: a zone is not valid without one.");
  }
  if (!records.some((record) => record.type === "NS")) {
    warnings.push("No NS records: the zone does not delegate itself.");
  }
  for (const record of records) {
    if (record.type === "CNAME" && record.data.replace(/\.$/, "").toLowerCase() === record.name.replace(/\.$/, "").toLowerCase()) {
      warnings.push(`Line ${record.line}: ${record.name} is a CNAME pointing at itself.`);
    }
  }

  return ok({ origin, records, byType, warnings: [...new Set(warnings)] });
}

export function formatZoneReport(report: ZoneReport): string {
  const out: string[] = [];
  out.push(`Origin            ${report.origin}`);
  out.push(`Records           ${report.records.length}`);
  out.push("");
  out.push("BY TYPE");
  for (const entry of report.byType) out.push(`  ${entry.type.padEnd(10)}${entry.count}`);
  out.push("");
  out.push("RECORDS");
  for (const record of report.records) {
    out.push(`  ${String(record.line).padStart(5)}  ${record.name.padEnd(28)}${String(record.ttl ?? "—").padStart(7)}  ${record.type.padEnd(7)}${record.data}`);
  }
  if (report.warnings.length) {
    out.push("");
    out.push("WARNINGS");
    for (const warning of report.warnings) out.push(`  ! ${warning}`);
  }
  return out.join("\n");
}
