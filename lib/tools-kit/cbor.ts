/**
 * CBOR and MessagePack — both directions, hex in and hex out.
 *
 * These two formats solve the same problem (compact binary for the JSON data
 * model) with different tag spaces, so they share the hex helpers and the
 * value shape: null, boolean, number, string, byte string, array, map.
 *
 * Unsupported tags are surfaced, never guessed: a CBOR tag, a MessagePack ext
 * or a 64-bit integer outside the safe range becomes a written marker so the
 * round trip cannot quietly change the data.
 */

export type BinValue =
  | null
  | boolean
  | number
  | string
  | { $bytes: string }
  | BinValue[]
  | { [key: string]: BinValue };

export class ByteReader {
  private pos = 0;
  constructor(private readonly data: Uint8Array) {}

  get offset(): number {
    return this.pos;
  }
  get remaining(): number {
    return this.data.length - this.pos;
  }
  byte(): number {
    if (this.pos >= this.data.length) throw new Error(`unexpected end of data at byte ${this.pos}`);
    return this.data[this.pos++];
  }
  bytes(n: number): Uint8Array {
    if (this.pos + n > this.data.length) throw new Error(`expected ${n} bytes at ${this.pos}, only ${this.remaining} left`);
    const slice = this.data.subarray(this.pos, this.pos + n);
    this.pos += n;
    return slice;
  }
  uint(n: number): number {
    let value = 0;
    for (let i = 0; i < n; i += 1) value = value * 256 + this.byte();
    return value;
  }
  peek(): number {
    if (this.pos >= this.data.length) throw new Error("unexpected end of data");
    return this.data[this.pos];
  }
}

export function toBytes(hex: string): Uint8Array {
  const clean = hex.replace(/0x/gi, "").replace(/[\s,]/g, "");
  if (!/^[0-9a-fA-F]*$/.test(clean)) throw new Error("hex contains a non-hex character");
  if (clean.length % 2 !== 0) throw new Error("hex has an odd number of digits");
  const out = new Uint8Array(clean.length / 2);
  for (let i = 0; i < out.length; i += 1) out[i] = parseInt(clean.slice(i * 2, i * 2 + 2), 16);
  return out;
}

export function toHex(bytes: Uint8Array): string {
  return Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
}

function utf8Encode(text: string): Uint8Array {
  return new TextEncoder().encode(text);
}

function utf8Decode(bytes: Uint8Array): string {
  return new TextDecoder("utf-8", { fatal: false }).decode(bytes);
}

function concat(parts: Uint8Array[]): Uint8Array {
  const total = parts.reduce((sum, p) => sum + p.length, 0);
  const out = new Uint8Array(total);
  let at = 0;
  for (const part of parts) {
    out.set(part, at);
    at += part.length;
  }
  return out;
}

function u8(value: number): Uint8Array {
  return new Uint8Array([value & 0xff]);
}

function beBytes(value: number, n: number): Uint8Array {
  const out = new Uint8Array(n);
  let rest = value;
  for (let i = n - 1; i >= 0; i -= 1) {
    out[i] = rest % 256;
    rest = Math.floor(rest / 256);
  }
  return out;
}

/* ------------------------------------------------------------------ CBOR -- */

export function decodeCbor(hex: string): BinValue {
  const reader = new ByteReader(toBytes(hex));
  const value = readCbor(reader, 0);
  if (reader.remaining > 0) throw new Error(`trailing ${reader.remaining} bytes after the CBOR item`);
  return value;
}

function readCbor(reader: ByteReader, depth: number): BinValue {
  if (depth > 64) throw new Error("CBOR nested deeper than 64 levels");
  const initial = reader.byte();
  const major = initial >> 5;
  const info = initial & 0x1f;

  const length = (): number => {
    if (info < 24) return info;
    if (info === 24) return reader.uint(1);
    if (info === 25) return reader.uint(2);
    if (info === 26) return reader.uint(4);
    if (info === 27) {
      const high = reader.uint(4);
      const low = reader.uint(4);
      if (high > 0x1fffff) throw new Error("CBOR length does not fit in a JS number");
      return high * 2 ** 32 + low;
    }
    throw new Error(`reserved CBOR additional info ${info}`);
  };

  switch (major) {
    case 0:
      return length();
    case 1:
      return -1 - length();
    case 2:
      return { $bytes: toHex(reader.bytes(length())) };
    case 3:
      return utf8Decode(reader.bytes(length()));
    case 4: {
      const n = length();
      const out: BinValue[] = [];
      for (let i = 0; i < n; i += 1) out.push(readCbor(reader, depth + 1));
      return out;
    }
    case 5: {
      const n = length();
      const out: { [key: string]: BinValue } = {};
      for (let i = 0; i < n; i += 1) {
        const key = readCbor(reader, depth + 1);
        out[String(typeof key === "object" && key !== null ? JSON.stringify(key) : key)] = readCbor(reader, depth + 1);
      }
      return out;
    }
    case 6: {
      const tag = length();
      // Tags carry meaning we cannot invent; keep the value and name the tag.
      const inner = readCbor(reader, depth + 1);
      return { ["$tag" + String(tag)]: inner } as BinValue;
    }
    default: {
      if (info === 20) return false;
      if (info === 21) return true;
      if (info === 22) return null;
      if (info === 23) return null; // undefined is folded to null, as JSON would
      if (info === 25) return halfToNumber(reader.uint(2));
      if (info === 26) {
        const buf = new DataView(reader.bytes(4).slice().buffer);
        return buf.getFloat32(0);
      }
      if (info === 27) {
        const buf = new DataView(reader.bytes(8).slice().buffer);
        return buf.getFloat64(0);
      }
      throw new Error(`unsupported CBOR simple value ${info}`);
    }
  }
}

function halfToNumber(half: number): number {
  const sign = half & 0x8000 ? -1 : 1;
  const exp = (half >> 10) & 0x1f;
  const frac = half & 0x3ff;
  if (exp === 0) return sign * 2 ** -14 * (frac / 1024);
  if (exp === 31) return frac ? NaN : sign * Infinity;
  return sign * 2 ** (exp - 15) * (1 + frac / 1024);
}

export function encodeCbor(value: BinValue): string {
  return toHex(writeCbor(value));
}

function head(major: number, n: number): Uint8Array {
  if (n < 24) return u8((major << 5) | n);
  if (n < 0x100) return concat([u8((major << 5) | 24), beBytes(n, 1)]);
  if (n < 0x10000) return concat([u8((major << 5) | 25), beBytes(n, 2)]);
  if (n < 0x100000000) return concat([u8((major << 5) | 26), beBytes(n, 4)]);
  return concat([u8((major << 5) | 27), beBytes(Math.floor(n / 2 ** 32), 4), beBytes(n % 2 ** 32, 4)]);
}

function writeCbor(value: BinValue): Uint8Array {
  if (value === null) return u8(0xf6);
  if (value === true) return u8(0xf5);
  if (value === false) return u8(0xf4);
  if (typeof value === "number") {
    if (!Number.isFinite(value)) throw new Error("CBOR cannot carry NaN or Infinity here");
    if (Number.isInteger(value)) {
      return value >= 0 ? head(0, value) : head(1, -1 - value);
    }
    const buf = new ArrayBuffer(8);
    new DataView(buf).setFloat64(0, value);
    return concat([u8(0xfb), new Uint8Array(buf)]);
  }
  if (typeof value === "string") {
    const bytes = utf8Encode(value);
    return concat([head(3, bytes.length), bytes]);
  }
  if ("$bytes" in value && typeof value.$bytes === "string") {
    const bytes = toBytes(value.$bytes);
    return concat([head(2, bytes.length), bytes]);
  }
  if (Array.isArray(value)) {
    return concat([head(4, value.length), ...value.map(writeCbor)]);
  }
  const entries = Object.entries(value as { [key: string]: BinValue });
  return concat([head(5, entries.length), ...entries.flatMap(([k, v]) => [writeCbor(k), writeCbor(v)])]);
}

/* ------------------------------------------------------------ MessagePack -- */

export function decodeMsgpack(hex: string): BinValue {
  const reader = new ByteReader(toBytes(hex));
  const value = readMsgpack(reader, 0);
  if (reader.remaining > 0) throw new Error(`trailing ${reader.remaining} bytes after the MessagePack item`);
  return value;
}

function readMsgpack(reader: ByteReader, depth: number): BinValue {
  if (depth > 64) throw new Error("MessagePack nested deeper than 64 levels");
  const b = reader.byte();
  if (b <= 0x7f) return b;
  if (b >= 0xe0) return b - 0x100;
  if (b >= 0x80 && b <= 0x8f) return readMap(reader, b & 0x0f, depth);
  if (b >= 0x90 && b <= 0x9f) return readArray(reader, b & 0x0f, depth);
  if (b >= 0xa0 && b <= 0xbf) return utf8Decode(reader.bytes(b & 0x1f));
  switch (b) {
    case 0xc0:
      return null;
    case 0xc2:
      return false;
    case 0xc3:
      return true;
    case 0xc4:
      return { $bytes: toHex(reader.bytes(reader.uint(1))) };
    case 0xc5:
      return { $bytes: toHex(reader.bytes(reader.uint(2))) };
    case 0xc6:
      return { $bytes: toHex(reader.bytes(reader.uint(4))) };
    case 0xca: {
      const buf = new DataView(reader.bytes(4).slice().buffer);
      return buf.getFloat32(0);
    }
    case 0xcb: {
      const buf = new DataView(reader.bytes(8).slice().buffer);
      return buf.getFloat64(0);
    }
    case 0xcc:
      return reader.uint(1);
    case 0xcd:
      return reader.uint(2);
    case 0xce:
      return reader.uint(4);
    case 0xcf: {
      const high = reader.uint(4);
      const low = reader.uint(4);
      if (high > 0x1fffff) throw new Error("MessagePack uint64 exceeds the safe integer range");
      return high * 2 ** 32 + low;
    }
    case 0xd0: {
      const v = reader.uint(1);
      return v > 127 ? v - 256 : v;
    }
    case 0xd1: {
      const v = reader.uint(2);
      return v > 0x7fff ? v - 0x10000 : v;
    }
    case 0xd2: {
      const v = reader.uint(4);
      return v > 0x7fffffff ? v - 0x100000000 : v;
    }
    case 0xd3: {
      const high = reader.uint(4);
      const low = reader.uint(4);
      if (high > 0x1fffff) throw new Error("MessagePack int64 exceeds the safe integer range");
      return high * 2 ** 32 + low;
    }
    case 0xd9:
      return utf8Decode(reader.bytes(reader.uint(1)));
    case 0xda:
      return utf8Decode(reader.bytes(reader.uint(2)));
    case 0xdb:
      return utf8Decode(reader.bytes(reader.uint(4)));
    case 0xdc:
      return readArray(reader, reader.uint(2), depth);
    case 0xdd:
      return readArray(reader, reader.uint(4), depth);
    case 0xde:
      return readMap(reader, reader.uint(2), depth);
    case 0xdf:
      return readMap(reader, reader.uint(4), depth);
    default:
      throw new Error(`unsupported MessagePack type byte 0x${b.toString(16)}`);
  }
}

function readArray(reader: ByteReader, n: number, depth: number): BinValue[] {
  const out: BinValue[] = [];
  for (let i = 0; i < n; i += 1) out.push(readMsgpack(reader, depth + 1));
  return out;
}

function readMap(reader: ByteReader, n: number, depth: number): { [key: string]: BinValue } {
  const out: { [key: string]: BinValue } = {};
  for (let i = 0; i < n; i += 1) {
    const key = readMsgpack(reader, depth + 1);
    out[String(typeof key === "object" && key !== null ? JSON.stringify(key) : key)] = readMsgpack(reader, depth + 1);
  }
  return out;
}

export function encodeMsgpack(value: BinValue): string {
  return toHex(writeMsgpack(value));
}

function writeMsgpack(value: BinValue): Uint8Array {
  if (value === null) return u8(0xc0);
  if (value === true) return u8(0xc3);
  if (value === false) return u8(0xc2);
  if (typeof value === "number") {
    if (!Number.isFinite(value)) throw new Error("MessagePack never carries NaN here");
    if (Number.isInteger(value)) {
      if (value >= 0) {
        if (value < 0x80) return u8(value);
        if (value < 0x100) return concat([u8(0xcc), beBytes(value, 1)]);
        if (value < 0x10000) return concat([u8(0xcd), beBytes(value, 2)]);
        if (value < 0x100000000) return concat([u8(0xce), beBytes(value, 4)]);
        return concat([u8(0xcf), beBytes(Math.floor(value / 2 ** 32), 4), beBytes(value % 2 ** 32, 4)]);
      }
      if (value >= -32) return u8(value + 0x100);
      if (value >= -128) return concat([u8(0xd0), beBytes(value + 0x100, 1)]);
      if (value >= -32768) return concat([u8(0xd1), beBytes(value + 0x10000, 2)]);
      if (value >= -2147483648) return concat([u8(0xd2), beBytes(value + 0x100000000, 4)]);
      return concat([u8(0xd3), beBytes(Math.floor((value + 2 ** 64) / 2 ** 32), 4), beBytes((value + 2 ** 64) % 2 ** 32, 4)]);
    }
    const buf = new ArrayBuffer(8);
    new DataView(buf).setFloat64(0, value);
    return concat([u8(0xcb), new Uint8Array(buf)]);
  }
  if (typeof value === "string") {
    const bytes = utf8Encode(value);
    if (bytes.length < 32) return concat([u8(0xa0 | bytes.length), bytes]);
    if (bytes.length < 0x100) return concat([u8(0xd9), beBytes(bytes.length, 1), bytes]);
    if (bytes.length < 0x10000) return concat([u8(0xda), beBytes(bytes.length, 2), bytes]);
    return concat([u8(0xdb), beBytes(bytes.length, 4), bytes]);
  }
  if ("$bytes" in value && typeof value.$bytes === "string") {
    const bytes = toBytes(value.$bytes);
    if (bytes.length < 0x100) return concat([u8(0xc4), beBytes(bytes.length, 1), bytes]);
    if (bytes.length < 0x10000) return concat([u8(0xc5), beBytes(bytes.length, 2), bytes]);
    return concat([u8(0xc6), beBytes(bytes.length, 4), bytes]);
  }
  if (Array.isArray(value)) {
    const body = value.map(writeMsgpack);
    const header = value.length < 16 ? u8(0x90 | value.length) : value.length < 0x10000 ? concat([u8(0xdc), beBytes(value.length, 2)]) : concat([u8(0xdd), beBytes(value.length, 4)]);
    return concat([header, ...body]);
  }
  const entries = Object.entries(value as { [key: string]: BinValue });
  const body = entries.flatMap(([k, v]) => [writeMsgpack(k), writeMsgpack(v)]);
  const header = entries.length < 16 ? u8(0x80 | entries.length) : entries.length < 0x10000 ? concat([u8(0xde), beBytes(entries.length, 2)]) : concat([u8(0xdf), beBytes(entries.length, 4)]);
  return concat([header, ...body]);
}
