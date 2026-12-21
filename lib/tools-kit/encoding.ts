/**
 * Byte/text encodings used by the B4 web tools.
 *
 * Pure TypeScript: no DOM, no Buffer, no third-party package. `TextEncoder` /
 * `TextDecoder` are available in node 18+ and every modern browser, which is
 * what makes these functions unit-testable in the vitest node environment.
 *
 * Ascii85 here is **Adobe** Ascii85 (`<~ … ~>`) only — Z85, RFC 1924 and the
 * zero-argument b85 variant are deliberately not supported; the decoder says
 * so instead of guessing.
 */

import { fail, ok, type ToolOutcome } from "./types";

const HEX = "0123456789abcdef";

/** Bytes → lowercase hex. */
export function base16Encode(bytes: Uint8Array): string {
  let out = "";
  for (const byte of bytes) out += HEX[byte >> 4] + HEX[byte & 0x0f];
  return out;
}

/** Hex → bytes. Whitespace and `0x` prefixes are tolerated. */
export function base16Decode(text: string): ToolOutcome<Uint8Array> {
  const cleaned = text
    .trim()
    .replace(/^0x/i, "")
    .replace(/[\s:-]/g, "");
  if (!cleaned) return fail("Paste some hex text first.");
  if (!/^[0-9a-fA-F]+$/.test(cleaned)) {
    return fail("The input contains characters that are not hex digits (0-9, a-f).");
  }
  if (cleaned.length % 2 !== 0) {
    return fail(
      `Hex needs an even number of digits — this input has ${cleaned.length}. Did you drop a leading zero?`
    );
  }
  const out = new Uint8Array(cleaned.length / 2);
  for (let i = 0; i < out.length; i += 1) {
    out[i] = parseInt(cleaned.slice(i * 2, i * 2 + 2), 16);
  }
  return ok(out);
}

/** Adobe Ascii85 with the `z` shortcut and `<~ … ~>` framing. */
export function ascii85Encode(bytes: Uint8Array): string {
  const out: number[] = [];
  out.push("<".charCodeAt(0), "~".charCodeAt(0));

  for (let i = 0; i < bytes.length; i += 4) {
    const count = Math.min(4, bytes.length - i);
    let value = 0;
    for (let j = 0; j < 4; j += 1) {
      value = value * 256 + (j < count ? bytes[i + j] : 0);
    }

    if (count === 4 && value === 0) {
      out.push("z".charCodeAt(0));
      continue;
    }

    const digits: number[] = [];
    for (let j = 0; j < 5; j += 1) {
      digits.push(value % 85);
      value = Math.floor(value / 85);
    }
    // digits were produced least-significant first; emit in reverse, skipping
    // trailing padding characters for a short final group.
    const keep = count === 4 ? 5 : count + 1;
    // digits are stored least-significant first; emit the MOST significant
    // `keep` digits, i.e. indices 4 down to 5 - keep. (The old code emitted
    // digits[keep-1] … digits[0], which broke every partial group.)
    for (let j = 4; j >= 5 - keep; j -= 1) out.push(digits[j] + 33);
  }

  out.push("~".charCodeAt(0), ">".charCodeAt(0));
  return String.fromCharCode(...out);
}

/** Decode Adobe Ascii85. Whitespace is ignored; `<~ … ~>` framing is optional. */
export function ascii85Decode(text: string): ToolOutcome<Uint8Array> {
  let source = text.trim();
  let framed = false;

  if (source.startsWith("<~")) {
    if (!source.endsWith("~>")) {
      return fail("The input starts with `<~` but has no closing `~>`.");
    }
    framed = true;
    source = source.slice(2, -2);
  }

  // Whitespace is insignificant in Adobe Ascii85.
  const chars = source.replace(/\s+/g, "");
  if (!chars) {
    return framed
      ? ok(new Uint8Array(0))
      : fail("Paste some Ascii85 text first.");
  }

  const out: number[] = [];
  let group: number[] = [];

  const flush = (): void => {
    if (group.length === 0) return;
    const count = group.length;
    let value = 0;
    for (const digit of group) value = value * 85 + digit;
    // A partial group of k chars encodes k-1 bytes. Pad the missing LOW digits
    // with 84 ('u', the largest digit), not zero — that is what Python's
    // base64.a85decode does and what makes the leading byte round-trip.
    let padded = value;
    for (let i = count; i < 5; i += 1) padded = padded * 85 + 84;
    for (let j = 0; j < count - 1; j += 1) {
      out.push(Math.floor(padded / Math.pow(256, 3 - j)) % 256);
    }
    group = [];
  };

  for (let i = 0; i < chars.length; i += 1) {
    const ch = chars[i];
    if (ch === "z") {
      if (group.length !== 0) return fail(`"z" appeared inside a group at position ${i + 1}.`);
      out.push(0, 0, 0, 0);
      continue;
    }
    const code = ch.charCodeAt(0);
    if (code < 33 || code > 117) {
      return fail(
        `Character "${ch}" at position ${i + 1} is not valid Adobe Ascii85 (allowed codes 33-117). Z85 and RFC 1924 are not supported here.`
      );
    }
    group.push(code - 33);
    if (group.length === 5) flush();
  }
  if (group.length === 1) {
    return fail("The final group has only one character — Ascii85 needs at least two.");
  }
  if (group.length > 1) flush();

  return ok(new Uint8Array(out));
}

/** `Basic base64(username:password)`. */
export function basicAuthHeader(username: string, password: string): string {
  const bytes = new TextEncoder().encode(`${username}:${password}`);
  let binary = "";
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return `Basic ${btoa(binary)}`;
}

/** Decode a Basic auth header (or a raw base64 string) into its two parts. */
export function parseBasicAuth(
  header: string
): ToolOutcome<{ username: string; password: string; base64: string; note?: string }> {
  const raw = (header || "").trim();
  if (!raw) return fail("Paste an Authorization header or a base64 string.");

  let encoded = raw;
  if (/^Basic\s+/i.test(encoded)) encoded = encoded.replace(/^Basic\s+/i, "");
  else if (/:/.test(encoded)) {
    return fail("This does not look like a Basic header. Use `Basic <base64>` or just the base64 value.");
  }

  let bytes: Uint8Array;
  try {
    const binary = atob(encoded);
    bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i += 1) bytes[i] = binary.charCodeAt(i);
  } catch {
    return fail("That is not valid base64 — check for missing padding or stray characters.");
  }

  const colon = bytes.indexOf(0x3a);
  if (colon < 0) {
    return fail("The decoded value has no colon, so it cannot be split into username and password.");
  }

  let note: string | undefined;
  let username = "";
  let password = "";
  try {
    const strict = new TextDecoder("utf-8", { fatal: true });
    username = strict.decode(bytes.subarray(0, colon));
    password = strict.decode(bytes.subarray(colon + 1));
  } catch {
    // Non-UTF-8 credentials are common in old systems. Show the lossy text and
    // say so instead of silently replacing bytes.
    const lossy = new TextDecoder("utf-8", { fatal: false });
    username = lossy.decode(bytes.subarray(0, colon));
    password = lossy.decode(bytes.subarray(colon + 1));
    note =
      "These credentials are not valid UTF-8. The text above is a lossy preview; switch to raw bytes if you need the exact values.";
  }

  return ok({ username, password, base64: encoded, note });
}

/** UTF-8 text → space-separated 8-bit groups. */
export function textToBinary(text: string): string {
  return Array.from(new TextEncoder().encode(text))
    .map((byte) => byte.toString(2).padStart(8, "0"))
    .join(" ");
}

/** 8-bit groups → UTF-8 text. */
export function binaryToText(bits: string): ToolOutcome<string> {
  const groups = bits.replace(/[,;]/g, " ").split(/\s+/).filter(Boolean);
  if (groups.length === 0) return fail("Paste some binary digits first.");
  const bytes = new Uint8Array(groups.length);
  groups.forEach((group, index) => {
    if (!/^[01]{8}$/.test(group)) return;
    bytes[index] = parseInt(group, 2);
  });
  const bad = groups.findIndex((group) => !/^[01]{8}$/.test(group));
  if (bad >= 0) {
    return fail(`Group ${bad + 1} ("${groups[bad]}") is not a binary byte — each group needs exactly eight 0/1 digits.`);
  }
  return ok(new TextDecoder("utf-8", { fatal: false }).decode(bytes));
}
