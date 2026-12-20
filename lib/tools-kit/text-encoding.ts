/**
 * Text ↔ bytes conversion with an honest capability boundary.
 *
 * 🔴 What browsers actually give us (WHATWG Encoding Standard):
 *   - TextDecoder can DECODE utf-8, utf-16le, utf-16be, gbk, gb18030, big5,
 *     shift_jis, euc-kr, windows-1252 and more.
 *   - TextEncoder can only ENCODE utf-8. There is no encoder for GBK/Big5/
 *     Shift_JIS/EUC-KR, and none for UTF-16 either.
 *
 * So this kit implements UTF-16LE/BE encoding by hand (a few lines of maths)
 * and refuses to encode GBK-family encodings, with a message that explains
 * exactly why. Decoding GBK works, and the UI says "decode only" next to it.
 */

import { fail, ok, type ToolOutcome } from "./types";

export type CharEncoding =
  | "utf-8"
  | "utf-16le"
  | "utf-16be"
  | "gbk"
  | "gb18030"
  | "big5"
  | "shift_jis"
  | "euc-kr"
  | "windows-1252";

export interface EncodingInfo {
  id: CharEncoding;
  label: string;
  canEncode: boolean;
  canDecode: boolean;
}

export const ENCODINGS: EncodingInfo[] = [
  { id: "utf-8", label: "UTF-8", canEncode: true, canDecode: true },
  { id: "utf-16le", label: "UTF-16 LE", canEncode: true, canDecode: true },
  { id: "utf-16be", label: "UTF-16 BE", canEncode: true, canDecode: true },
  { id: "gbk", label: "GBK (decode only)", canEncode: false, canDecode: true },
  { id: "gb18030", label: "GB18030 (decode only)", canEncode: false, canDecode: true },
  { id: "big5", label: "Big5 (decode only)", canEncode: false, canDecode: true },
  { id: "shift_jis", label: "Shift_JIS (decode only)", canEncode: false, canDecode: true },
  { id: "euc-kr", label: "EUC-KR (decode only)", canEncode: false, canDecode: true },
  { id: "windows-1252", label: "Windows-1252 (decode only)", canEncode: false, canDecode: true },
];

/** Human label for an encoding id. */
export function encodingLabel(id: CharEncoding): string {
  return ENCODINGS.find((entry) => entry.id === id)?.label ?? id;
}

/** True when this browser can decode the given encoding. */
export function canDecode(id: CharEncoding): boolean {
  try {
    new TextDecoder(labelForDecoder(id));
    return true;
  } catch {
    return false;
  }
}

/** TextDecoder uses different labels for a couple of entries. */
function labelForDecoder(id: CharEncoding): string {
  if (id === "shift_jis") return "shift-jis";
  return id;
}

/** TextEncoder only does UTF-8, so UTF-16 is written by hand. */
function encodeUtf16(text: string, littleEndian: boolean): Uint8Array {
  const bytes = new Uint8Array(text.length * 2);
  for (let i = 0; i < text.length; i += 1) {
    const code = text.charCodeAt(i);
    const low = code & 0xff;
    const high = (code >> 8) & 0xff;
    if (littleEndian) {
      bytes[i * 2] = low;
      bytes[i * 2 + 1] = high;
    } else {
      bytes[i * 2] = high;
      bytes[i * 2 + 1] = low;
    }
  }
  return bytes;
}

/** Encode text into bytes for the given character encoding. */
export function encodeTextBytes(text: string, encoding: CharEncoding): ToolOutcome<Uint8Array> {
  if (encoding === "utf-8") {
    return ok(new TextEncoder().encode(text));
  }
  if (encoding === "utf-16le") return ok(encodeUtf16(text, true));
  if (encoding === "utf-16be") return ok(encodeUtf16(text, false));
  return fail(
    `Browsers can decode ${encodingLabel(encoding).replace(" (decode only)", "")} but cannot encode to it — the Encoding Standard ships no encoder for that table. Pick UTF-8 or UTF-16 to write bytes, or select ${encodingLabel(
      encoding
    ).replace(" (decode only)", "")} as the input encoding when reading bytes instead.`
  );
}

/** Decode bytes into text with the browser's decoder. */
export function decodeBytesText(bytes: Uint8Array, encoding: CharEncoding): ToolOutcome<string> {
  try {
    const decoder = new TextDecoder(labelForDecoder(encoding), { fatal: false });
    return ok(decoder.decode(bytes));
  } catch {
    return fail(`This browser cannot decode ${encodingLabel(encoding)}.`);
  }
}

/** Bytes → lowercase hex string. */
export function bytesToHex(bytes: Uint8Array): string {
  return Array.from(bytes)
    .map((byte) => byte.toString(16).padStart(2, "0"))
    .join("");
}

/** Hex string → bytes (whitespace, colons and 0x prefixes are ignored). */
export function hexToBytes(hex: string): ToolOutcome<Uint8Array> {
  const cleaned = hex.replace(/0x/gi, "").replace(/[\s:,-]/g, "");
  if (cleaned.length === 0) return fail("The hex input is empty.");
  if (!/^[0-9a-fA-F]+$/.test(cleaned)) {
    return fail("The hex input contains characters that are not 0-9 or a-f.");
  }
  if (cleaned.length % 2 !== 0) {
    return fail(`Hex needs an even number of digits — this input has ${cleaned.length}.`);
  }
  const bytes = new Uint8Array(cleaned.length / 2);
  for (let i = 0; i < bytes.length; i += 1) {
    bytes[i] = parseInt(cleaned.slice(i * 2, i * 2 + 2), 16);
  }
  return ok(bytes);
}

/** Bytes → base64 (chunked so large payloads do not blow the call stack). */
export function bytesToBase64(bytes: Uint8Array): string {
  let binary = "";
  const chunk = 0x8000;
  for (let i = 0; i < bytes.length; i += chunk) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunk));
  }
  return btoa(binary);
}

/** Base64 → bytes. */
export function base64ToBytes(base64: string): ToolOutcome<Uint8Array> {
  const cleaned = base64.replace(/\s+/g, "");
  if (!cleaned) return fail("The base64 input is empty.");
  try {
    const binary = atob(cleaned);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i += 1) bytes[i] = binary.charCodeAt(i);
    return ok(bytes);
  } catch {
    return fail("That is not valid base64. Check for missing padding or stray characters.");
  }
}

export type TransferFormat = "text" | "hex" | "base64";

export interface ConvertRequest {
  /** How the input textarea content should be read. */
  inputFormat: TransferFormat;
  /** How the result should be written. */
  outputFormat: TransferFormat;
  /** Character encoding used when converting between text and bytes. */
  encoding: CharEncoding;
}

export interface ConvertOutcome {
  output: string;
  byteLength: number;
  summary: string;
}

/**
 * The single entry point used by the tool component.
 *
 * Reading direction depends on the formats:
 *   text  → hex/base64 : encode text to bytes with `encoding`, then dump
 *   hex/base64 → text  : parse bytes, then decode with `encoding`
 *   text  → text       : decode-and-re-encode round trip (useful to normalise)
 *   hex   → base64     : pure re-encoding, `encoding` is not involved
 */
export function convertText(input: string, request: ConvertRequest): ToolOutcome<ConvertOutcome> {
  const source = input ?? "";
  if (!source.trim()) return fail("Paste or type some text first.");

  const { inputFormat, outputFormat, encoding } = request;

  // Step 1: input → bytes (or keep as text when we only re-wrap text).
  let bytes: Uint8Array | null = null;

  if (inputFormat === "hex") {
    const parsed = hexToBytes(source);
    if (!parsed.ok) return parsed;
    bytes = parsed.value;
  } else if (inputFormat === "base64") {
    const parsed = base64ToBytes(source);
    if (!parsed.ok) return parsed;
    bytes = parsed.value;
  } else if (outputFormat !== "text") {
    // text → hex/base64: we need an encoder for the chosen character encoding.
    const encoded = encodeTextBytes(source, encoding);
    if (!encoded.ok) return encoded;
    bytes = encoded.value;
  }

  // Step 2: bytes → output.
  if (outputFormat === "hex") {
    if (!bytes) return fail("Could not produce bytes for the hex output.");
    return ok({
      output: bytesToHex(bytes),
      byteLength: bytes.length,
      summary: `${bytes.length} byte(s) written as hex (${encodingLabel(encoding)} input).`,
    });
  }
  if (outputFormat === "base64") {
    if (!bytes) return fail("Could not produce bytes for the base64 output.");
    return ok({
      output: bytesToBase64(bytes),
      byteLength: bytes.length,
      summary: `${bytes.length} byte(s) written as base64 (${encodingLabel(encoding)} input).`,
    });
  }

  // output === "text"
  if (bytes) {
    const decoded = decodeBytesText(bytes, encoding);
    if (!decoded.ok) return decoded;
    return ok({
      output: decoded.value,
      byteLength: bytes.length,
      summary: `${bytes.length} byte(s) decoded as ${encodingLabel(encoding)}.`,
    });
  }

  // text → text round trip: encode then decode with the same encoding to show
  // exactly what a decoder would see (catches characters that cannot round trip).
  const encoded = encodeTextBytes(source, encoding);
  if (!encoded.ok) return encoded;
  const decoded = decodeBytesText(encoded.value, encoding);
  if (!decoded.ok) return decoded;
  return ok({
    output: decoded.value,
    byteLength: encoded.value.length,
    summary: `Round trip through ${encodingLabel(encoding)}: ${encoded.value.length} byte(s).`,
  });
}

/**
 * Best-effort mojibake recovery: re-encode the visible text as raw bytes and
 * try the most common decodings, returning the first few that actually differ
 * from the input. This is a heuristic — it cannot know the original bytes.
 */
export function repairMojibake(input: string): ToolOutcome<string[]> {
  const source = input ?? "";
  if (!source.trim()) return fail("Paste the garbled text first.");

  /** Treat every code unit as one byte (what a latin1 mis-decode leaves behind). */
  const latin1Bytes = (text: string): Uint8Array => {
    const out = new Uint8Array(text.length);
    for (let i = 0; i < text.length; i += 1) {
      out[i] = text.charCodeAt(i) & 0xff;
    }
    return out;
  };

  const candidates: { label: string; text: string }[] = [];
  const push = (label: string, bytes: Uint8Array, encoding: CharEncoding) => {
    const decoded = decodeBytesText(bytes, encoding);
    if (!decoded.ok) return;
    const value = decoded.value;
    if (!value || value === source) return;
    if (candidates.some((existing) => existing.text === value)) return;
    candidates.push({ label, text: value });
  };

  // UTF-8 read as latin1 is by far the most common case.
  push("UTF-8 bytes read as Latin-1 → UTF-8", latin1Bytes(source), "utf-8");
  // GBK bytes read as UTF-8 → try GBK and GB18030.
  const utf8 = new TextEncoder().encode(source);
  push("GBK bytes → GBK", utf8, "gbk");
  push("GBK bytes → GB18030", utf8, "gb18030");
  push("Big5 bytes → Big5", utf8, "big5");
  push("Shift_JIS bytes → Shift_JIS", utf8, "shift_jis");
  push("Latin-1 bytes → GBK", latin1Bytes(source), "gbk");

  if (candidates.length === 0) {
    return fail(
      "No alternative decoding produced different text. The input may already be correct, or the original bytes were lost."
    );
  }

  return ok(candidates.slice(0, 3).map((candidate) => `${candidate.label}: ${candidate.text}`));
}
