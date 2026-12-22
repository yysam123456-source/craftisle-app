/**
 * Header and record parsers for the B7 family: Cache-Control, SPF, DMARC and
 * magnet links. All pure functions, no DOM, so the same parsers back the UI
 * and the unit tests.
 *
 * The parsers are deliberately strict where the specifications are strict
 * (SPF mechanism names, DMARC tag names) and forgiving where real mail and
 * real servers are sloppy (whitespace, quoting, mixed case).
 */

import { fail, ok, type ToolOutcome } from "./types";

export type CacheDirective = {
  name: string;
  value?: string;
  effect: string;
};

export type CacheReport = {
  directives: CacheDirective[];
  browser: string;
  shared: string;
  freshness: number | null;
  warnings: string[];
};

const KNOWN_DIRECTIVES: Record<string, string> = {
  "max-age": "Freshness lifetime in seconds",
  "s-maxage": "Shared-cache lifetime, overrides max-age for CDNs",
  "no-store": "Must not be stored at all, by any cache",
  "no-cache": "May be stored, but must be revalidated before every reuse",
  "private": "Only the end user's browser may store it",
  "public": "Shared caches may store it even if the response is authenticated",
  must_revalidate: "Cannot be served stale once it expires",
  "proxy-revalidate": "Shared caches must revalidate once expired",
  immutable: "Content never changes, so reloads skip revalidation",
  "stale-while-revalidate": "May serve stale for N seconds while refreshing",
  "stale-if-error": "May serve stale for N seconds when the origin errors",
  "no-transform": "Intermediaries must not modify the body",
  "only-if-cached": "Client request directive: fail instead of going to the origin",
};

/** Parse a Cache-Control header plus optional companion headers. */
export function analyseCacheHeaders(headers: {
  cacheControl?: string;
  expires?: string;
  etag?: string;
  lastModified?: string;
  age?: string;
}): ToolOutcome<CacheReport> {
  const raw = (headers.cacheControl || "").trim();
  const warnings: string[] = [];
  const directives: CacheDirective[] = [];

  if (!raw && !headers.expires && !headers.etag) {
    return fail("Paste at least a Cache-Control header (or Expires / ETag) to analyse.");
  }

  if (raw) {
    for (const piece of raw.split(",")) {
      const entry = piece.trim();
      if (!entry) continue;
      const eq = entry.indexOf("=");
      const name = (eq >= 0 ? entry.slice(0, eq) : entry).trim().toLowerCase().replace(/-/g, "-");
      const value = eq >= 0 ? entry.slice(eq + 1).trim().replace(/^"|"$/g, "") : undefined;
      const key = name === "must-revalidate" ? "must_revalidate" : name;
      directives.push({
        name,
        value,
        effect: KNOWN_DIRECTIVES[key] || "Unrecognised directive — caches ignore it",
      });
      if (directives[directives.length - 1].effect.startsWith("Unrecognised")) {
        warnings.push(`"${name}" is not a standard directive; most caches will ignore it.`);
      }
      if (value !== undefined && name !== "no-store" && name !== "private" && name !== "public") {
        if (!/^\d+$/.test(value) && !name.startsWith("stale")) {
          warnings.push(`"${name}" expects a number of seconds, got "${value}".`);
        }
      }
    }
  }

  const get = (name: string) => directives.find((directive) => directive.name === name);
  const maxAge = get("max-age")?.value;
  const sMaxAge = get("s-maxage")?.value;
  const freshness = maxAge && /^\d+$/.test(maxAge) ? Number(maxAge) : sMaxAge && /^\d+$/.test(sMaxAge) ? Number(sMaxAge) : null;

  if (get("no-store") && (maxAge || sMaxAge)) {
    warnings.push("no-store and max-age together: no-store wins, the lifetime is decorative.");
  }
  if (get("public") && get("private")) {
    warnings.push("public and private together: caches disagree, pick one.");
  }
  if (get("immutable") && !maxAge && !sMaxAge) {
    warnings.push("immutable without max-age is meaningless — nothing says how long to keep it.");
  }
  if (!raw && headers.expires) {
    const when = Date.parse(headers.expires);
    if (Number.isNaN(when)) warnings.push("Expires is not a parseable HTTP date.");
    else if (freshness === null) {
      directives.push({ name: "expires", value: headers.expires, effect: "Legacy absolute expiry (HTTP/1.0)" });
    }
  }
  if (headers.age && !/^\d+$/.test(headers.age.trim())) warnings.push("Age should be an integer number of seconds.");

  const browser = get("no-store")
    ? "Do not store (no-store)"
    : get("no-cache")
      ? "Store, then revalidate before every reuse (no-cache)"
      : freshness !== null
        ? `Fresh for ${freshness}s, then revalidate`
        : "Heuristic freshness — the browser guesses from Last-Modified";

  const shared = get("no-store") || get("private")
    ? "Do not store on a CDN"
    : sMaxAge && /^\d+$/.test(sMaxAge)
      ? `Fresh on shared caches for ${sMaxAge}s`
      : freshness !== null
        ? `Shares the ${freshness}s lifetime with CDNs`
        : "No explicit shared lifetime";

  return ok({ directives, browser, shared, freshness, warnings });
}

// ---------------------------------------------------------------------------
// SPF
// ---------------------------------------------------------------------------

export type SpfMechanism = {
  raw: string;
  qualifier: "+" | "-" | "~" | "?";
  kind: string;
  argument?: string;
  countsTowardLimit: boolean;
};

export type SpfReport = {
  mechanisms: SpfMechanism[];
  lookupCount: number;
  warnings: string[];
};

const SPF_KINDS = new Set(["all", "include", "ip4", "ip6", "a", "mx", "ptr", "exists"]);
const LOOKUP_KINDS = new Set(["include", "a", "mx", "ptr", "exists", "redirect"]);

/** Parse and sanity-check an SPF record (RFC 7208 vocabulary). */
export function analyseSpf(record: string): ToolOutcome<SpfReport> {
  const text = record.trim().replace(/^"|"$/g, "").replace(/"\s*"/g, "");
  if (!text) return fail("Paste an SPF record, for example v=spf1 include:_spf.example.com -all");
  const tokens = text.split(/\s+/);
  const version = tokens.shift() || "";
  if (version.toLowerCase() !== "v=spf1") {
    return fail(`An SPF record must start with v=spf1, not "${version}".`);
  }

  const mechanisms: SpfMechanism[] = [];
  const warnings: string[] = [];
  let lookupCount = 0;

  for (const token of tokens) {
    if (!token) continue;
    if (/^[a-z][a-z0-9_-]*=/i.test(token)) {
      const [key] = token.split("=");
      if (!["redirect", "exp"].includes(key.toLowerCase())) {
        warnings.push(`"${token}" is a modifier this parser does not recognise.`);
      }
      if (key.toLowerCase() === "redirect") lookupCount += 1;
      continue;
    }
    const match = token.match(/^([+\-~?])?([a-z0-9]+)(.*)$/i);
    if (!match) {
      warnings.push(`"${token}" is not a valid mechanism.`);
      continue;
    }
    const qualifier = (match[1] || "+") as SpfMechanism["qualifier"];
    const kind = match[2].toLowerCase();
    const tail = match[3] || "";
    if (!SPF_KINDS.has(kind)) {
      warnings.push(`"${kind}" is not an SPF mechanism.`);
      continue;
    }
    const argument = tail.replace(/^[:\/]/, "") || (tail.startsWith("/") ? tail.slice(1) : undefined);
    const counts = LOOKUP_KINDS.has(kind);
    if (counts) lookupCount += 1;
    if (kind === "ip4" && argument) {
      const [address, prefix] = argument.split("/");
      const octetsValid =
        /^\d{1,3}(\.\d{1,3}){3}$/.test(address) && address.split(".").every((octet) => Number(octet) <= 255);
      const prefixValid = prefix === undefined || (/^\d{1,2}$/.test(prefix) && Number(prefix) <= 32);
      if (!octetsValid || !prefixValid) warnings.push(`ip4 "${argument}" is not an address or CIDR block.`);
    }
    if (kind === "ip6" && argument && !argument.includes(":")) {
      warnings.push(`ip6 "${argument}" does not look like an IPv6 address.`);
    }
    if (kind === "ptr") warnings.push("ptr is deprecated in RFC 7208 and many receivers ignore it.");
    mechanisms.push({ raw: token, qualifier, kind, argument, countsTowardLimit: counts });
  }

  if (mechanisms.length === 0) return fail("The record has no mechanisms after v=spf1.");
  const last = mechanisms[mechanisms.length - 1];
  if (last.kind !== "all") warnings.push("Records should end with an all mechanism so the default is explicit.");
  if (lookupCount > 10) warnings.push(`This record implies ${lookupCount} DNS lookups; RFC 7208 caps evaluation at 10 (permerror above that).`);
  if (mechanisms.some((mechanism) => mechanism.kind === "all" && mechanism !== last)) {
    warnings.push("An all mechanism appears before the end, so everything after it is unreachable.");
  }

  return ok({ mechanisms, lookupCount, warnings });
}

// ---------------------------------------------------------------------------
// DMARC
// ---------------------------------------------------------------------------

export type DmarcValues = {
  policy: "none" | "quarantine" | "reject";
  subdomainPolicy: "" | "none" | "quarantine" | "reject";
  rua: string;
  ruf: string;
  pct: string;
  adkim: "" | "r" | "s";
  aspf: "" | "r" | "s";
  fo: string;
  ri: string;
};

/** Build a DMARC record from tag values, leaving optional tags out when blank. */
export function buildDmarc(values: DmarcValues): ToolOutcome<string> {
  const tags: string[] = ["v=DMARC1", `p=${values.policy}`];
  if (values.subdomainPolicy) tags.push(`sp=${values.subdomainPolicy}`);
  if (values.rua.trim()) {
    if (!/^mailto:[^\s,]+(@[^\s,]+)?(,\s*mailto:[^\s,]+(@[^\s,]+)?)*$/i.test(values.rua.trim())) {
      return fail("rua must be one or more mailto: addresses separated by commas.", "rua");
    }
    tags.push(`rua=${values.rua.trim()}`);
  }
  if (values.ruf.trim()) tags.push(`ruf=${values.ruf.trim()}`);
  if (values.pct.trim()) {
    if (!/^\d{1,3}$/.test(values.pct.trim()) || Number(values.pct) > 100) {
      return fail("pct must be a whole number from 0 to 100.", "pct");
    }
    tags.push(`pct=${values.pct.trim()}`);
  }
  if (values.adkim) tags.push(`adkim=${values.adkim}`);
  if (values.aspf) tags.push(`aspf=${values.aspf}`);
  if (values.fo.trim()) tags.push(`fo=${values.fo.trim()}`);
  if (values.ri.trim()) tags.push(`ri=${values.ri.trim()}`);
  return ok(tags.join("; "));
}

/** Parse an existing DMARC record into tags, for review before publishing. */
export function parseDmarc(record: string): ToolOutcome<Record<string, string>> {
  const text = record.trim().replace(/^"|"$/g, "");
  if (!text) return fail("Paste a DMARC record.");
  const tags: Record<string, string> = {};
  for (const piece of text.split(";")) {
    const entry = piece.trim();
    if (!entry) continue;
    const eq = entry.indexOf("=");
    if (eq < 0) return fail(`"${entry}" is not a tag=value pair.`);
    tags[entry.slice(0, eq).trim().toLowerCase()] = entry.slice(eq + 1).trim();
  }
  if ((tags.v || "").toUpperCase() !== "DMARC1") return fail('A DMARC record must start with v=DMARC1.');
  if (!["none", "quarantine", "reject"].includes(tags.p)) {
    return fail(`p must be none, quarantine or reject — got "${tags.p ?? ""}".`);
  }
  return ok(tags);
}

// ---------------------------------------------------------------------------
// magnet links
// ---------------------------------------------------------------------------

export type MagnetReport = {
  xt: string[];
  dn?: string;
  trackers: string[];
  webSeeds: string[];
  exactLength?: string;
  infoHash?: { kind: string; hex: string; base32?: string };
};

const BASE32 = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";

/** Decode a 32-character base32 info hash (BitTorrent's legacy form) to hex. */
export function base32ToHex(input: string): ToolOutcome<string> {
  if (!/^[A-Z2-7]{32}$/i.test(input)) return fail("A BitTorrent base32 info hash is 32 characters of A–Z and 2–7.");
  let bits = "";
  for (const char of input.toUpperCase()) {
    const index = BASE32.indexOf(char);
    if (index < 0) return fail(`"${char}" is not a base32 digit.`);
    bits += index.toString(2).padStart(5, "0");
  }
  let hex = "";
  for (let i = 0; i + 4 <= bits.length; i += 4) {
    hex += parseInt(bits.slice(i, i + 4), 2).toString(16);
  }
  return ok(hex);
}

/** Parse a magnet URI into its components. */
export function parseMagnet(uri: string): ToolOutcome<MagnetReport> {
  const text = uri.trim();
  if (!text.toLowerCase().startsWith("magnet:?")) return fail('A magnet link starts with "magnet:?".');
  const query = text.slice("magnet:?".length);
  const report: MagnetReport = { xt: [], trackers: [], webSeeds: [] };

  for (const pair of query.split("&")) {
    if (!pair) continue;
    const eq = pair.indexOf("=");
    const key = decodeURIComponent(eq >= 0 ? pair.slice(0, eq) : pair).toLowerCase();
    const value = eq >= 0 ? decodeURIComponent(pair.slice(eq + 1).replace(/\+/g, " ")) : "";
    if (key === "xt") report.xt.push(value);
    else if (key === "dn") report.dn = value;
    else if (key === "tr") report.trackers.push(value);
    else if (key === "ws") report.webSeeds.push(value);
    else if (key === "xl") report.exactLength = value;
  }

  const btih = report.xt.find((xt) => xt.toLowerCase().startsWith("urn:btih:"));
  if (btih) {
    const hash = btih.slice("urn:btih:".length);
    if (/^[0-9a-f]{40}$/i.test(hash)) {
      report.infoHash = { kind: "btih (hex)", hex: hash.toLowerCase() };
    } else if (/^[A-Z2-7]{32}$/i.test(hash)) {
      const hex = base32ToHex(hash);
      if (hex.ok) report.infoHash = { kind: "btih (base32)", hex: hex.value, base32: hash.toUpperCase() };
    } else {
      return fail(`The btih hash "${hash}" is neither 40 hex characters nor 32 base32 characters.`);
    }
  }
  if (report.xt.length === 0) return fail("A magnet link needs at least one xt urn, normally urn:btih:…");

  return ok(report);
}
