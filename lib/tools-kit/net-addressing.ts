/**
 * Networking primitives for the B7 family: IPv4 CIDR arithmetic, IPv6 text
 * parsing/formatting (BigInt backed) and MAC ↔ EUI-64 conversion.
 *
 * Everything here is plain TypeScript with no DOM and no React, so the same
 * functions run in the browser, in unit tests and in node-side audits.
 *
 * All failures — bad octets, impossible prefixes, malformed IPv6, odd MAC
 * lengths — travel back as `ToolOutcome` issues with a readable sentence.
 */

import { fail, ok, type ToolOutcome } from "./types";

export type Ipv4Range = { start: number; end: number };

const OCTET = /^(?:25[0-5]|2[0-4]\d|1\d\d|[1-9]?\d)$/;

/** Parse a dotted-quad into an unsigned 32-bit integer. */
export function parseIPv4(text: string): ToolOutcome<number> {
  const parts = text.trim().split(".");
  if (parts.length !== 4) return fail(`"${text}" is not an IPv4 address: it needs four octets.`, text);
  let value = 0;
  for (const part of parts) {
    if (!OCTET.test(part)) return fail(`"${text}" has an invalid octet "${part}" (0–255).`, text);
    value = value * 256 + Number(part);
  }
  return ok(value);
}

/** Render an unsigned 32-bit integer as dotted quad. */
export function formatIPv4(value: number): string {
  const v = value >>> 0;
  return [(v >>> 24) & 255, (v >>> 16) & 255, (v >>> 8) & 255, v & 255].join(".");
}

export type Cidr = { start: number; end: number; prefix: number };

/** Parse `a.b.c.d/n` (or a bare address, treated as /32). */
export function parseCidr(text: string): ToolOutcome<Cidr> {
  const raw = text.trim();
  if (!raw) return fail("Empty line.", text);
  const [addr, prefixText, extra] = raw.split("/");
  if (extra !== undefined) return fail(`"${raw}" has more than one "/".`, raw);
  const ip = parseIPv4(addr);
  if (!ip.ok) return ip;
  let prefix = 32;
  if (prefixText !== undefined) {
    if (!/^\d{1,2}$/.test(prefixText)) return fail(`"${raw}" has an invalid prefix length.`, raw);
    prefix = Number(prefixText);
    if (prefix > 32) return fail(`"${raw}": prefix must be 0–32.`, raw);
  }
  const size = 2 ** (32 - prefix);
  const start = Math.floor(ip.value / size) * size;
  return ok({ start, end: start + size - 1, prefix });
}

/** Split any integer range into the minimal list of aligned CIDR blocks. */
export function rangeToCidrs(start: number, end: number): Cidr[] {
  const out: Cidr[] = [];
  let current = start;
  while (current <= end) {
    // Grow the block one size at a time: aligned and still inside `end`.
    let prefix = 32;
    while (prefix > 0) {
      const bigger = 2 ** (33 - prefix);
      if (current % bigger !== 0 || current + bigger - 1 > end) break;
      prefix -= 1;
    }
    const size = 2 ** (32 - prefix);
    out.push({ start: current, end: current + size - 1, prefix });
    current += size;
  }
  return out;
}

/** Collapse overlapping/adjacent ranges into the fewest possible blocks. */
export function normaliseRanges(ranges: Ipv4Range[]): Ipv4Range[] {
  if (ranges.length === 0) return [];
  const sorted = [...ranges].sort((a, b) => a.start - b.start || a.end - b.end);
  const out: Ipv4Range[] = [{ ...sorted[0] }];
  for (const range of sorted.slice(1)) {
    const last = out[out.length - 1];
    if (range.start <= last.end + 1) {
      last.end = Math.max(last.end, range.end);
    } else {
      out.push({ ...range });
    }
  }
  return out;
}

/** Subtract `blocks` from `base`, returning the remaining ranges. */
export function subtractRanges(base: Ipv4Range[], blocks: Ipv4Range[]): Ipv4Range[] {
  const holes = normaliseRanges(blocks);
  let current = normaliseRanges(base);
  for (const hole of holes) {
    const next: Ipv4Range[] = [];
    for (const piece of current) {
      if (hole.end < piece.start || hole.start > piece.end) {
        next.push(piece);
        continue;
      }
      if (hole.start > piece.start) next.push({ start: piece.start, end: hole.start - 1 });
      if (hole.end < piece.end) next.push({ start: hole.end + 1, end: piece.end });
    }
    current = next;
  }
  return current;
}

export type CidrPlan = {
  include: Cidr[];
  exclude: Cidr[];
  remaining: Ipv4Range[];
  addressCount: number;
};

/**
 * Merge an include list and (optionally) carve an exclude list out of it.
 * Every line may be a CIDR block or a bare address; blank lines are ignored.
 */
export function planCidrs(
  includeText: string,
  excludeText: string
): ToolOutcome<CidrPlan> {
  const parseLines = (text: string, label: string): ToolOutcome<Cidr[]> => {
    const lines = text
      .split(/\r?\n/)
      .map((line) => line.trim())
      .filter((line) => line.length > 0 && !line.startsWith("#"));
    if (lines.length === 0) return fail(`The ${label} list is empty.`, label);
    const blocks: Cidr[] = [];
    for (const line of lines) {
      const parsed = parseCidr(line);
      if (!parsed.ok) return parsed;
      blocks.push(parsed.value);
    }
    return ok(blocks);
  };

  const included = parseLines(includeText, "include");
  if (!included.ok) return included;

  const mergedRanges = normaliseRanges(included.value);
  const merged = mergedRanges.flatMap((range) => rangeToCidrs(range.start, range.end));

  let excluded: Cidr[] = [];
  if (excludeText.trim()) {
    const parsed = parseLines(excludeText, "exclude");
    if (!parsed.ok) return parsed;
    excluded = normaliseRanges(parsed.value).flatMap((range) => rangeToCidrs(range.start, range.end));
  }

  const remaining = subtractRanges(mergedRanges, excluded);
  const addressCount = remaining.reduce((sum, range) => sum + (range.end - range.start + 1), 0);
  return ok({ include: merged, exclude: excluded, remaining, addressCount });
}

/** Render a CIDR block as `a.b.c.d/n`. */
export function formatCidr(block: Cidr): string {
  return `${formatIPv4(block.start)}/${block.prefix}`;
}

// ---------------------------------------------------------------------------
// IPv6
// ---------------------------------------------------------------------------

/** Parse IPv6 text (supports `::` compression and a trailing dotted quad). */
export function parseIPv6(text: string): ToolOutcome<bigint> {
  let raw = text.trim().toLowerCase();
  if (!raw) return fail("Empty IPv6 address.", text);
  // Strip a zone id such as fe80::1%en0 — it does not change the address.
  const percent = raw.indexOf("%");
  if (percent >= 0) raw = raw.slice(0, percent);

  let tail = "";
  if (raw.includes(".")) {
    const lastColon = raw.lastIndexOf(":");
    if (lastColon < 0) return fail(`"${text}" is not an IPv6 address.`, text);
    const v4 = parseIPv4(raw.slice(lastColon + 1));
    if (!v4.ok) return fail(`"${text}" ends in an invalid IPv4 part.`, text);
    const v = v4.value;
    tail = `${((v >>> 16) & 0xffff).toString(16)}:${(v & 0xffff).toString(16)}`;
    raw = raw.slice(0, lastColon + 1) + tail;
  }

  const parts = raw.split("::");
  if (parts.length > 2) return fail(`"${text}" contains more than one "::".`, text);
  const head = parts[0] ? parts[0].split(":") : [];
  const rest = parts.length === 2 && parts[1] ? parts[1].split(":") : [];
  const groups = [...head, ...rest];
  if (groups.some((group) => !/^[0-9a-f]{1,4}$/.test(group))) {
    return fail(`"${text}" contains a group that is not 1–4 hex digits.`, text);
  }
  if (parts.length === 1 && groups.length !== 8) {
    return fail(`"${text}" needs eight groups or one "::".`, text);
  }
  if (parts.length === 2 && groups.length > 7) {
    return fail(`"${text}" has too many groups around "::".`, text);
  }
  const missing = 8 - groups.length;
  const expanded = parts.length === 2 ? [...head, ...Array(missing).fill("0"), ...rest] : groups;
  if (expanded.length !== 8) return fail(`"${text}" does not expand to eight groups.`, text);

  let value = 0n;
  for (const group of expanded) {
    value = (value << 16n) + BigInt(parseInt(group, 16));
  }
  return ok(value);
}

/** Group an IPv6 value into eight hextets. */
export function ipv6Groups(value: bigint): string[] {
  const out: string[] = [];
  for (let i = 7; i >= 0; i -= 1) {
    const group = (value >> BigInt(i * 16)) & 0xffffn;
    out.push(group.toString(16));
  }
  return out;
}

/** RFC 5952 canonical text form: lowercase, no leading zeros, longest run compressed. */
export function formatIPv6(value: bigint): string {
  const groups = ipv6Groups(value);
  let bestStart = -1;
  let bestLen = 0;
  let runStart = -1;
  for (let i = 0; i <= 8; i += 1) {
    if (i < 8 && groups[i] === "0") {
      if (runStart < 0) runStart = i;
    } else if (runStart >= 0) {
      const len = i - runStart;
      if (len > bestLen) {
        bestLen = len;
        bestStart = runStart;
      }
      runStart = -1;
    }
  }
  if (bestLen < 2) return groups.join(":");
  const before = groups.slice(0, bestStart).join(":");
  const after = groups.slice(bestStart + bestLen).join(":");
  return `${before}::${after}`;
}

/** Expand an IPv6 address into 32 nibbles, which is what EUI-64 work needs. */
export function ipv6ToNibbles(value: bigint): string {
  let hex = value.toString(16).padStart(32, "0");
  return hex;
}

// ---------------------------------------------------------------------------
// MAC ↔ EUI-64
// ---------------------------------------------------------------------------

const HEX6 = /^[0-9a-f]{12}$/;

/** Parse `aa:bb:cc:dd:ee:ff` (also `-`, `.` and bare forms) into six bytes. */
export function parseMac(text: string): ToolOutcome<string> {
  const hex = text.trim().toLowerCase().replace(/[^0-9a-f]/g, "");
  if (hex.length !== 12 || !HEX6.test(hex)) {
    return fail(`"${text}" is not a MAC address: it needs 12 hex digits.`, text);
  }
  return ok(hex);
}

/** Render a 12-digit hex string as `aa:bb:…`. */
export function formatMac(hex: string): string {
  return hex.match(/.{2}/g)!.join(":");
}

/**
 * Build the 64-bit interface identifier (RFC 4291 Appendix A).
 * The universal/local bit is inverted and ff:fe is inserted in the middle.
 */
export function macToEui64(macHex: string): string {
  const first = parseInt(macHex.slice(0, 2), 16) ^ 0x02;
  return `${first.toString(16).padStart(2, "0")}${macHex.slice(2, 6)}fffe${macHex.slice(6)}`;
}

/** Recover the MAC from an EUI-64 interface identifier, or "" when absent. */
export function eui64ToMac(eui64: string): string {
  if (eui64.length !== 16 || eui64.slice(6, 10) !== "fffe") return "";
  const first = parseInt(eui64.slice(0, 2), 16) ^ 0x02;
  return `${first.toString(16).padStart(2, "0")}${eui64.slice(2, 6)}${eui64.slice(10)}`;
}

/** Link-local address for a MAC: fe80::/64 plus the EUI-64 identifier. */
export function macToLinkLocal(macHex: string): bigint {
  const eui = BigInt(`0x${macToEui64(macHex)}`);
  const prefix = 0xfe80n << 112n;
  return prefix | eui;
}

/** Global address for a given /64 prefix string plus a MAC. */
export function macToPrefix64(prefixText: string, macHex: string): ToolOutcome<bigint> {
  const parsed = parseIPv6(prefixText);
  if (!parsed.ok) return parsed;
  const prefix = (parsed.value >> 64n) << 64n;
  return ok(prefix | BigInt(`0x${macToEui64(macHex)}`));
}

/** Extract the MAC from any IPv6 address that embeds an EUI-64 identifier. */
export function ipv6ToMac(value: bigint): ToolOutcome<{ mac: string; eui64: string; kind: string }> {
  const eui64 = (value & 0xffffffffffffffffn).toString(16).padStart(16, "0");
  const mac = eui64ToMac(eui64);
  if (!mac) {
    return fail(
      "This address does not embed an EUI-64 identifier (no ff:fe in the middle), so no MAC can be recovered."
    );
  }
  const top = value >> 112n;
  const kind =
    top === 0xfe80n ? "link-local" : (value >> 120n) === 0xfdn || (value >> 120n) === 0xfcn ? "unique local" : "global unicast";
  return ok({ mac, eui64, kind });
}

/** Random ULA prefix (fd00::/8, RFC 4193): fd + 40 random bits. */
export function randomUlaPrefix(random: () => number = Math.random): string {
  const bytes = 5;
  const parts: string[] = [];
  for (let i = 0; i < bytes; i += 1) {
    parts.push(Math.floor(random() * 256).toString(16).padStart(2, "0"));
  }
  const hex = `fd${parts.join("")}`;
  return `${hex.slice(0, 4)}:${hex.slice(4, 8)}:${hex.slice(8, 12)}::/48`;
}

/** Build a /64 from a /48 ULA prefix plus a subnet id. */
export function ulaSubnet(prefix48: string, subnet: number): ToolOutcome<string> {
  const parsed = parseIPv6(prefix48.replace(/\/48$/, ""));
  if (!parsed.ok) return parsed;
  if (subnet < 0 || subnet > 0xffff) return fail("Subnet id must be 0–65535.");
  // The /48 covers the top three hextets; the subnet id sits in the fourth (bits 64–79).
  const base = ((parsed.value >> 64n) << 64n) | (BigInt(subnet) << 48n << 16n);
  return ok(`${formatIPv6(base)}/64`);
}
