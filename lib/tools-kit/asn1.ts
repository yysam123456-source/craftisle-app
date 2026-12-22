/**
 * Minimal DER writer. Just enough ASN.1 to build a PKCS#10 request in the
 * browser: definite-length primitives, SEQUENCE/SET, and explicit context tags.
 * The reader side lives in der.ts; this file never parses.
 */

export function concat(...parts: Uint8Array[]): Uint8Array {
  const total = parts.reduce((sum, part) => sum + part.length, 0);
  const out = new Uint8Array(total);
  let offset = 0;
  for (const part of parts) {
    out.set(part, offset);
    offset += part.length;
  }
  return out;
}

export function encodeLength(length: number): Uint8Array {
  if (length < 0x80) return new Uint8Array([length]);
  const bytes: number[] = [];
  let remaining = length;
  while (remaining > 0) {
    bytes.unshift(remaining & 0xff);
    remaining >>= 8;
  }
  return new Uint8Array([0x80 | bytes.length, ...bytes]);
}

export function tlv(tag: number, content: Uint8Array): Uint8Array {
  return concat(new Uint8Array([tag]), encodeLength(content.length), content);
}

export const sequence = (...children: Uint8Array[]): Uint8Array => tlv(0x30, concat(...children));

export const setOf = (...children: Uint8Array[]): Uint8Array => tlv(0x31, concat(...children));

/** Positive INTEGER from a small number or raw magnitude bytes. */
export function integer(value: number | Uint8Array): Uint8Array {
  if (typeof value === "number") {
    if (value === 0) return tlv(0x02, new Uint8Array([0]));
    const bytes: number[] = [];
    let remaining = value;
    while (remaining > 0) {
      bytes.unshift(remaining & 0xff);
      remaining >>= 8;
    }
    return tlv(0x02, new Uint8Array(bytes));
  }
  // Strip leading zeroes, then add one back if the top bit would read as negative.
  let start = 0;
  while (start < value.length - 1 && value[start] === 0) start += 1;
  const body = value.slice(start);
  return tlv(0x02, body[0] & 0x80 ? concat(new Uint8Array([0]), body) : body);
}

export function oid(dotted: string): Uint8Array {
  const parts = dotted.split(".").map((part) => Number.parseInt(part, 10));
  if (parts.length < 2 || parts.some((part) => !Number.isFinite(part) || part < 0)) {
    throw new Error(`Invalid OID: ${dotted}`);
  }
  const bytes: number[] = [40 * parts[0] + parts[1]];
  for (const part of parts.slice(2)) {
    const chunk: number[] = [part & 0x7f];
    let remaining = part >>> 7;
    while (remaining > 0) {
      chunk.unshift((remaining & 0x7f) | 0x80);
      remaining >>>= 7;
    }
    bytes.push(...chunk);
  }
  return tlv(0x06, new Uint8Array(bytes));
}

const text = (tag: number) => (value: string): Uint8Array => tlv(tag, new TextEncoder().encode(value));

export const utf8String = text(0x0c);
export const printableString = text(0x13);
export const ia5String = text(0x16);

export const nullValue = (): Uint8Array => new Uint8Array([0x05, 0x00]);

export const octetString = (bytes: Uint8Array): Uint8Array => tlv(0x04, bytes);

export const bitString = (bytes: Uint8Array, unusedBits = 0): Uint8Array =>
  tlv(0x03, concat(new Uint8Array([unusedBits]), bytes));

/** Context-specific tag: explicit (constructed) by default, primitive otherwise. */
export const contextTag = (number: number, content: Uint8Array, constructed = true): Uint8Array =>
  tlv((constructed ? 0xa0 : 0x80) + number, content);

export function base64(bytes: Uint8Array): string {
  let binary = "";
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary);
}

const wrap = (body: string, width = 64): string =>
  body
    .replace(/\s+/g, "")
    .match(new RegExp(`.{1,${width}}`, "g"))!
    .join("\n");

export const pem = (label: string, der: Uint8Array): string =>
  `-----BEGIN ${label}-----\n${wrap(base64(der))}\n-----END ${label}-----\n`;
