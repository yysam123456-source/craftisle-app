/**
 * Content Studio core — text extraction, regex, Markdown, dates, SQL, social
 * copy rules, HTTP reference and encodings. Pure functions, no dependencies.
 * Covers P1-6/9/10/11/12/13 and P2-3/5/7.
 */

// ---------------------------------------------------------------------------
// P1-12 Text extraction / masking
// ---------------------------------------------------------------------------

export type ExtractKind = "email" | "phone" | "url" | "hashtag" | "mention" | "number" | "ip" | "creditcard";

const EXTRACT_PATTERNS: Record<ExtractKind, RegExp> = {
  email: /[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi,
  phone: /(?:\+?\d{1,3}[\s.-]?)?(?:\(?\d{2,4}\)?[\s.-]?)\d{3,4}[\s.-]?\d{3,4}/g,
  url: /https?:\/\/[^\s<>"']+/gi,
  hashtag: /#[\p{L}\p{N}_]+/gu,
  mention: /@[\p{L}\p{N}_]+/gu,
  number: /-?\d+(?:[.,]\d+)?/g,
  ip: /\b(?:\d{1,3}\.){3}\d{1,3}\b/g,
  creditcard: /\b(?:\d[ -]*?){13,19}\b/g,
};

export function extractMatches(text: string, kind: ExtractKind): string[] {
  return [...new Set(text.match(EXTRACT_PATTERNS[kind]) || [])];
}

/** Replace detected values with a stable placeholder, for GDPR/CCPA style cleanup. */
export function maskText(text: string, kinds: ExtractKind[]): { text: string; count: number } {
  let out = text;
  let count = 0;
  for (const kind of kinds) {
    out = out.replace(EXTRACT_PATTERNS[kind], () => {
      count += 1;
      return `[REDACTED_${kind.toUpperCase()}]`;
    });
  }
  return { text: out, count };
}

export function findRepeatedWords(text: string, minLen = 3): string[] {
  const words = text.toLowerCase().match(/[\p{L}]+/gu) || [];
  const counts = new Map<string, number>();
  for (const w of words) if (w.length >= minLen) counts.set(w, (counts.get(w) || 0) + 1);
  return [...counts.entries()].filter(([, n]) => n > 1).sort((a, b) => b[1] - a[1]).slice(0, 30).map(([w]) => w);
}

// ---------------------------------------------------------------------------
// P1-10 Regex workbench
// ---------------------------------------------------------------------------

export interface RegexResult {
  matches: { index: number; value: string; groups: string[] }[];
  error: string | null;
}

export function runRegex(text: string, pattern: string, flags: string): RegexResult {
  if (!pattern) return { matches: [], error: null };
  try {
    const re = new RegExp(pattern, flags.includes("g") ? flags : flags + "g");
    const matches: RegexResult["matches"] = [];
    let m: RegExpExecArray | null;
    let guard = 0;
    while ((m = re.exec(text)) !== null && guard < 5000) {
      matches.push({ index: m.index, value: m[0], groups: m.slice(1) });
      if (m[0] === "") re.lastIndex += 1;
      guard += 1;
    }
    return { matches, error: null };
  } catch (e) {
    return { matches: [], error: (e as Error).message };
  }
}

export function regexReplace(text: string, pattern: string, flags: string, replacement: string): string {
  try {
    return text.replace(new RegExp(pattern, flags.includes("g") ? flags : flags + "g"), replacement);
  } catch (e) {
    return `Error: ${(e as Error).message}`;
  }
}

export const REGEX_LIBRARY: { name: string; pattern: string; flags: string; hint: string }[] = [
  { name: "Email", pattern: "[A-Z0-9._%+-]+@[A-Z0-9.-]+\\.[A-Z]{2,}", flags: "gi", hint: "Email addresses" },
  { name: "URL", pattern: "https?://[^\\s<>]+", flags: "gi", hint: "HTTP(S) links" },
  { name: "IPv4", pattern: "\\b(?:\\d{1,3}\\.){3}\\d{1,3}\\b", flags: "g", hint: "IP addresses" },
  { name: "Date YYYY-MM-DD", pattern: "\\d{4}-\\d{2}-\\d{2}", flags: "g", hint: "ISO dates" },
  { name: "Hex color", pattern: "#(?:[0-9a-fA-F]{3}|[0-9a-fA-F]{6})\\b", flags: "g", hint: "CSS hex colors" },
  { name: "UUID", pattern: "[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}", flags: "gi", hint: "UUID strings" },
  { name: "Whitespace lines", pattern: "^\\s*$", flags: "gm", hint: "Blank lines" },
  { name: "HTML tag", pattern: "<\\/?[a-zA-Z][^>]*>", flags: "g", hint: "Opening/closing tags" },
];

export function escapeRegex(s: string): string {
  return s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

// ---------------------------------------------------------------------------
// P1-11 Markdown tools
// ---------------------------------------------------------------------------

export function markdownToc(md: string, minLevel = 2, maxLevel = 3): string[] {
  const lines: string[] = [];
  let inFence = false;
  for (const raw of md.split(/\r?\n/)) {
    if (/^\s*```/.test(raw)) {
      inFence = !inFence;
      continue;
    }
    if (inFence) continue;
    const m = raw.match(/^(#{1,6})\s+(.+)$/);
    if (!m) continue;
    const level = m[1].length;
    if (level < minLevel || level > maxLevel) continue;
    const title = m[2].replace(/\s+#+\s*$/, "").trim();
    const anchor = title.toLowerCase().replace(/[^\p{L}\p{N}\s-]/gu, "").trim().replace(/\s+/g, "-");
    lines.push(`${"  ".repeat(level - minLevel)}- [${title}](#${anchor})`);
  }
  return lines;
}

export function markdownLinks(md: string): { text: string; url: string }[] {
  const out: { text: string; url: string }[] = [];
  const re = /\[([^\]]+)\]\(([^)]+)\)/g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(md)) !== null) out.push({ text: m[1], url: m[2] });
  return out;
}

export function wordCount(text: string): { words: number; chars: number; lines: number; readingMinutes: number } {
  const words = (text.match(/[\p{L}\p{N}'’-]+/gu) || []).length;
  const chars = text.length;
  const lines = text.split(/\r?\n/).length;
  return { words, chars, lines, readingMinutes: Math.max(1, Math.round(words / 200)) };
}

// ---------------------------------------------------------------------------
// P1-13 Date & time tools
// ---------------------------------------------------------------------------

export function isoFormat(d: Date, variant: "iso" | "date" | "datetime" | "utc" | "rfc2822"): string {
  switch (variant) {
    case "date": return d.toISOString().slice(0, 10);
    case "datetime": return d.toISOString().slice(0, 19).replace("T", " ");
    case "utc": return d.toUTCString();
    case "rfc2822": return d.toUTCString();
    default: return d.toISOString();
  }
}

export function relativeTime(from: Date, to: Date): string {
  const diff = to.getTime() - from.getTime();
  const abs = Math.abs(diff);
  const units: [number, string][] = [
    [31536000000, "year"], [2592000000, "month"], [604800000, "week"],
    [86400000, "day"], [3600000, "hour"], [60000, "minute"], [1000, "second"],
  ];
  for (const [ms, name] of units) {
    if (abs >= ms) {
      const n = Math.floor(abs / ms);
      return `${n} ${name}${n === 1 ? "" : "s"} ${diff >= 0 ? "from now" : "ago"}`;
    }
  }
  return "just now";
}

export function addBusinessDays(start: Date, days: number): Date {
  const d = new Date(start);
  let added = 0;
  const dir = days >= 0 ? 1 : -1;
  while (added < Math.abs(days)) {
    d.setDate(d.getDate() + dir);
    const day = d.getDay();
    if (day !== 0 && day !== 6) added += 1;
  }
  return d;
}

export function businessDaysBetween(a: Date, b: Date): number {
  const from = new Date(Math.min(a.getTime(), b.getTime()));
  const to = new Date(Math.max(a.getTime(), b.getTime()));
  let count = 0;
  const cur = new Date(from);
  while (cur <= to) {
    const day = cur.getDay();
    if (day !== 0 && day !== 6) count += 1;
    cur.setDate(cur.getDate() + 1);
  }
  return count;
}

export function worldClock(date: Date, zones: string[]): { zone: string; time: string }[] {
  return zones.map((zone) => {
    try {
      return { zone, time: new Intl.DateTimeFormat("en-GB", { timeZone: zone, dateStyle: "medium", timeStyle: "short" }).format(date) };
    } catch {
      return { zone, time: "Invalid time zone" };
    }
  });
}

// ---------------------------------------------------------------------------
// P1-9 Data → SQL INSERT
// ---------------------------------------------------------------------------

const SQL_ESC = (v: string) => v.replace(/'/g, "''");

export function rowsToInsert(table: string, headers: string[], rows: string[][]): string {
  if (!headers.length || !rows.length) return "";
  const cols = headers.map((h) => `"${SQL_ESC(h)}"`).join(", ");
  const values = rows.map((r) => `  (${r.map((v) => `'${SQL_ESC(v)}'`).join(", ")})`).join(",\n");
  return `INSERT INTO "${SQL_ESC(table)}" (${cols}) VALUES\n${values};`;
}

export function jsonToInsert(table: string, json: unknown): string {
  const arr = Array.isArray(json) ? json : [json];
  const objects = arr.filter((x): x is Record<string, unknown> => !!x && typeof x === "object" && !Array.isArray(x));
  if (!objects.length) return "";
  const headers = [...new Set(objects.flatMap((o) => Object.keys(o)))];
  const rows = objects.map((o) => headers.map((h) => {
    const v = o[h];
    return v === null || v === undefined ? "" : typeof v === "object" ? JSON.stringify(v) : String(v);
  }));
  return rowsToInsert(table, headers, rows);
}

// ---------------------------------------------------------------------------
// P1-6 Social copy rules
// ---------------------------------------------------------------------------

export const SOCIAL_LIMITS: Record<string, number> = {
  "X / Twitter": 280,
  "Instagram caption": 2200,
  "LinkedIn post": 3000,
  "Facebook post": 63206,
  "SEO meta description": 160,
  "SMS": 160,
};

export function splitPosts(text: string, limit: number, suffix = ""): string[] {
  const room = Math.max(20, limit - suffix.length);
  const sentences = text.match(/[^.!?]+[.!?]*\s*/g) || [text];
  const out: string[] = [];
  let cur = "";
  for (const s of sentences) {
    if ((cur + s).trim().length > room && cur) {
      out.push(cur.trim() + suffix);
      cur = "";
    }
    cur += s;
    while (cur.length > room) {
      out.push(cur.slice(0, room).trim() + suffix);
      cur = cur.slice(room);
    }
  }
  if (cur.trim()) out.push(cur.trim() + suffix);
  return out;
}

export function dedupeHashtags(text: string): string {
  const seen = new Set<string>();
  return text.replace(/#[\p{L}\p{N}_]+/gu, (tag) => {
    const key = tag.toLowerCase();
    if (seen.has(key)) return "";
    seen.add(key);
    return tag;
  }).replace(/[ \t]{2,}/g, " ").trim();
}

// ---------------------------------------------------------------------------
// P2-3 HTTP reference + P2-5 Git helpers + P2-7 encodings
// ---------------------------------------------------------------------------

export const HTTP_STATUS: Record<number, string> = {
  200: "OK", 201: "Created", 204: "No Content", 301: "Moved Permanently",
  302: "Found", 304: "Not Modified", 400: "Bad Request", 401: "Unauthorized",
  403: "Forbidden", 404: "Not Found", 405: "Method Not Allowed", 409: "Conflict",
  422: "Unprocessable Entity", 429: "Too Many Requests", 500: "Internal Server Error",
  502: "Bad Gateway", 503: "Service Unavailable", 504: "Gateway Timeout",
};

export function gitignoreFor(stack: string): string {
  const base: Record<string, string> = {
    node: "node_modules/\n.env\n.env.local\n*.log\n.DS_Store\ndist/\n.next/\ncoverage/\n",
    python: "__pycache__/\n*.py[cod]\n.venv/\n.env\n*.egg-info/\n.pytest_cache/\n",
    java: "target/\n*.class\n*.jar\n.idea/\n*.iml\n",
    rust: "target/\nCargo.lock\n.env\n",
    go: "bin/\n*.exe\n*.test\n.env\nvendor/\n",
  };
  return base[stack] || base.node;
}

export function toBase32(bytes: Uint8Array): string {
  const alphabet = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";
  let bits = 0;
  let value = 0;
  let out = "";
  for (const b of bytes) {
    value = (value << 8) | b;
    bits += 8;
    while (bits >= 5) {
      out += alphabet[(value >>> (bits - 5)) & 31];
      bits -= 5;
    }
  }
  if (bits > 0) out += alphabet[(value << (5 - bits)) & 31];
  return out;
}
