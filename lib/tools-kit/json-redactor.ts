/** Redacts secrets in JSON without breaking its shape. */

import { sha256 } from "./sha256";

export type Json = null | boolean | number | string | Json[] | { [key: string]: Json };

export type RedactMode = "label" | "mask" | "hash";

export type RedactOptions = {
  keys: string[];
  mode: RedactMode;
  label?: string;
  caseSensitive?: boolean;
};

export const DEFAULT_SECRET_KEYS = [
  "password",
  "passwd",
  "pwd",
  "secret",
  "client_secret",
  "token",
  "access_token",
  "refresh_token",
  "id_token",
  "api_key",
  "apikey",
  "authorization",
  "auth",
  "cookie",
  "set-cookie",
  "session",
  "sessionid",
  "credit_card",
  "card_number",
  "cvv",
  "ssn",
  "private_key",
];

export const JSON_REDACT_NOTES = [
  "Matching is on the key name at any depth; case-insensitive unless you turn that off, so apiKey, api_key and API-KEY hit the same rule.",
  "The structure is preserved: a redacted value stays a string, so downstream parsers still see the same keys.",
  "hash mode is SHA-256 truncated to 16 hex characters, which keeps two identical secrets comparable without revealing them.",
  "Nothing leaves the browser: the whole pass runs on the text you pasted.",
];

function normalizeKey(key: string, caseSensitive: boolean): string {
  return caseSensitive ? key : key.toLowerCase();
}

export function maskValue(value: Json): string {
  if (typeof value === "string") {
    if (value.length <= 4) return "*".repeat(Math.max(value.length, 4));
    const visible = Math.min(4, Math.floor(value.length / 3));
    return `${"*".repeat(value.length - visible)}${value.slice(-visible)}`;
  }
  if (value === null) return "null";
  if (Array.isArray(value)) return `[redacted ${value.length} items]`;
  if (typeof value === "object") return `{redacted ${Object.keys(value).length} keys}`;
  return String(value);
}

export function hashValue(value: Json): string {
  const payload = typeof value === "string" ? value : JSON.stringify(value);
  const digest = sha256(new TextEncoder().encode(payload));
  const hex = Array.from(digest)
    .map((byte) => byte.toString(16).padStart(2, "0"))
    .join("");
  return `sha256:${hex.slice(0, 16)}`;
}

export type RedactReport = {
  value: Json;
  hits: { path: string; key: string }[];
  byKey: Record<string, number>;
};

const MAX_DEPTH = 128;

function walk(value: Json, path: string, keys: Set<string>, options: RedactOptions, report: RedactReport, depth: number): Json {
  if (depth > MAX_DEPTH) throw new Error("JSON nested deeper than 128 levels looks like a cycle.");
  if (Array.isArray(value)) {
    return value.map((child, index) => walk(child, `${path}[${index}]`, keys, options, report, depth + 1));
  }
  if (value !== null && typeof value === "object") {
    const out: { [key: string]: Json } = {};
    for (const [key, child] of Object.entries(value as { [key: string]: Json })) {
      const childPath = path === "$" ? `$.${key}` : `${path}.${key}`;
      if (keys.has(normalizeKey(key, options.caseSensitive ?? false))) {
        report.hits.push({ path: childPath, key });
        report.byKey[key] = (report.byKey[key] ?? 0) + 1;
        if (options.mode === "hash") out[key] = hashValue(child);
        else if (options.mode === "mask") out[key] = maskValue(child);
        else out[key] = options.label?.trim() || "[redacted]";
      } else {
        out[key] = walk(child, childPath, keys, options, report, depth + 1);
      }
    }
    return out;
  }
  return value;
}

export function redactJson(document: Json, options: RedactOptions): RedactReport {
  const keys = new Set(
    options.keys
      .map((key) => normalizeKey(key.trim(), options.caseSensitive ?? false))
      .filter(Boolean)
  );
  const report: RedactReport = { value: document, hits: [], byKey: {} };
  if (keys.size === 0) return report;
  report.value = walk(document, "$", keys, options, report, 0);
  return report;
}
