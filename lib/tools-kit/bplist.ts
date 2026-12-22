/**
 * Binary property list (bplist00) — read and write, JSON as the exchange shape.
 *
 * The format is a flat object table plus an offset table plus a 32-byte trailer,
 * and almost every reader bug comes from treating the objects as a tree: they
 * are referenced by index, and a dict's key and value arrays hold indices, not
 * elements. So this decoder resolves indices lazily by index and the encoder
 * writes the table first and the trailer last.
 */

import { ByteReader, toBytes, toHex, type BinValue } from "./cbor";

const EPOCH_2001 = Date.UTC(2001, 0, 1) / 1000;

export function isBinaryPlist(bytes: Uint8Array): boolean {
  return bytes.length > 8 && new TextDecoder().decode(bytes.subarray(0, 8)) === "bplist00";
}

export function decodeBPlist(hex: string): { value: BinValue; objects: number } {
  const bytes = toBytes(hex);
  if (!isBinaryPlist(bytes)) throw new Error("缺少 bplist00 头，这不是二进制 plist。");
  if (bytes.length < 40) throw new Error("文件太短，无法容纳 trailer。");

  const trailer = bytes.subarray(bytes.length - 32);
  const offsetSize = trailer[6];
  const refSize = trailer[7];
  const numObjects = readUInt64(trailer, 8);
  const topObject = readUInt64(trailer, 16);
  const tableOffset = readUInt64(trailer, 24);
  if (numObjects === 0) throw new Error("trailer 中对象数为 0。");
  if (offsetSize < 1 || offsetSize > 8 || refSize < 1 || refSize > 8) throw new Error("trailer 的偏移/引用宽度不合法。");

  const offsets: number[] = [];
  for (let i = 0; i < numObjects; i += 1) {
    const at = tableOffset + i * offsetSize;
    if (at + offsetSize > bytes.length) throw new Error("偏移表超出文件末尾。");
    offsets.push(readUInt64(bytes, at, offsetSize));
  }

  const readerAt = (index: number): ByteReader => {
    if (index >= offsets.length) throw new Error(`对象引用 ${index} 越界（共 ${offsets.length} 个）。`);
    const start = offsets[index];
    if (start >= bytes.length) throw new Error(`对象 ${index} 的偏移 ${start} 超出文件。`);
    return new ByteReader(bytes.subarray(start));
  };

  const readLength = (lengthInfo: number, reader: ByteReader): number => {
    if (lengthInfo !== 0x0f) return lengthInfo;
    const marker = reader.byte();
    const type = marker >> 4;
    const info = marker & 0x0f;
    if (type !== 0x1) throw new Error("扩展长度必须是一个整数对象。");
    if (info > 3) throw new Error("扩展长度整数过大。");
    return readUInt64(reader.bytes(1 << info), 0);
  };

  const readObject = (index: number): BinValue => {
    const reader = readerAt(index);
    const marker = reader.byte();
    const type = marker >> 4;
    const info = marker & 0x0f;

    switch (type) {
      case 0x0:
        if (info === 0x0) return null;
        if (info === 0x8) return false;
        if (info === 0x9) return true;
        throw new Error(`不支持的空/填充标记 0x${marker.toString(16)}`);
      case 0x1: {
        const size = 1 << info;
        const raw = reader.bytes(size);
        if (size === 8) {
          // 8-byte ints are signed; going through BigInt avoids the precision
          // loss that plain arithmetic hits near 2^64.
          return Number(new DataView(raw.slice().buffer).getBigInt64(0));
        }
        return readUInt64(raw, 0);
      }
      case 0x2: {
        if (info === 2) {
          const view = new DataView(reader.bytes(4).slice().buffer);
          return view.getFloat32(0);
        }
        if (info === 3) {
          const view = new DataView(reader.bytes(8).slice().buffer);
          return view.getFloat64(0);
        }
        throw new Error(`不支持的实数宽度 ${1 << info} 字节`);
      }
      case 0x3: {
        if (info !== 3) throw new Error("不支持的日期宽度。");
        const view = new DataView(reader.bytes(8).slice().buffer);
        const seconds = view.getFloat64(0);
        return new Date((EPOCH_2001 + seconds) * 1000).toISOString();
      }
      case 0x4: {
        const n = readLength(info, reader);
        return { $bytes: toHex(reader.bytes(n)) };
      }
      case 0x5: {
        const n = readLength(info, reader);
        return new TextDecoder("latin1").decode(reader.bytes(n));
      }
      case 0x6: {
        const n = readLength(info, reader);
        const raw = reader.bytes(n * 2);
        let text = "";
        for (let i = 0; i < raw.length; i += 2) text += String.fromCharCode((raw[i] << 8) | raw[i + 1]);
        return text;
      }
      case 0x8: {
        return readUInt64(reader.bytes(info + 1), 0);
      }
      case 0xa:
      case 0xb: {
        const n = readLength(info, reader);
        const refs = reader.bytes(n * refSize);
        const out: BinValue[] = [];
        for (let i = 0; i < n; i += 1) out.push(readObject(readUInt64(refs, i * refSize, refSize)));
        return out;
      }
      case 0xc:
      case 0xd: {
        const n = readLength(info, reader);
        const refs = reader.bytes(n * refSize * 2);
        const out: { [key: string]: BinValue } = {};
        for (let i = 0; i < n; i += 1) {
          const key = readObject(readUInt64(refs, i * refSize, refSize));
          const value = readObject(readUInt64(refs, (n + i) * refSize, refSize));
          out[String(typeof key === "object" && key !== null ? JSON.stringify(key) : key)] = value;
        }
        return out;
      }
      default:
        throw new Error(`不支持的对象类型 0x${type.toString(16)}`);
    }
  };

  return { value: readObject(topObject), objects: numObjects };
}

function readUInt64(bytes: Uint8Array, at: number, width = Math.max(1, Math.min(8, bytes.length - at))): number {
  let value = 0;
  for (let i = 0; i < width; i += 1) {
    if (at + i >= bytes.length) throw new Error("读取整数时越界。");
    value = value * 256 + bytes[at + i];
  }
  return value;
}

/* ---------------------------------------------------------------- encode -- */

interface EncodedObject {
  bytes: Uint8Array;
}

class ByteSink {
  private parts: Uint8Array[] = [];
  length = 0;
  push(bytes: Uint8Array): void {
    this.parts.push(bytes);
    this.length += bytes.length;
  }
  finish(): Uint8Array {
    const out = new Uint8Array(this.length);
    let at = 0;
    for (const part of this.parts) {
      out.set(part, at);
      at += part.length;
    }
    return out;
  }
}

function intBytes(value: number): Uint8Array {
  // Small non-negative ints get one byte; negative and large ones get eight, as
  // Apple's writer does, so the file stays readable by strict parsers.
  if (value >= 0 && value < 0x100) return new Uint8Array([0x10, value]);
  if (value >= 0 && value < 0x10000) return new Uint8Array([0x11, value >> 8, value & 0xff]);
  const out = new Uint8Array(9);
  out[0] = 0x13;
  const buf = new DataView(out.buffer, 1, 8);
  buf.setBigInt64(0, BigInt(Math.trunc(value)));
  return out;
}

function lengthHeader(major: number, count: number): Uint8Array[] {
  if (count < 15) return [new Uint8Array([(major << 4) | count])];
  return [new Uint8Array([(major << 4) | 0x0f]), intBytes(count)];
}

export function encodeBPlist(value: BinValue): string {
  const objects: Uint8Array[] = [];
  const indexOf = new Map<string, number>();
  const refSize = 2; // two bytes covers every file this tool writes

  const add = (v: BinValue, key: string): number => {
    const existing = indexOf.get(key);
    if (existing !== undefined) return existing;
    const index = objects.length;
    objects.push(new Uint8Array(0)); // reserve the slot before recursing
    indexOf.set(key, index);
    objects[index] = encodeObject(v, add, refSize);
    return index;
  };

  const top = add(value, "top");

  const sink = new ByteSink();
  sink.push(new TextEncoder().encode("bplist00"));
  const offsets: number[] = [];
  for (const object of objects) {
    offsets.push(sink.length);
    sink.push(object);
  }
  const tableOffset = sink.length;
  const offsetSize = offsets[offsets.length - 1] > 0xffff ? 4 : 2;
  for (const offset of offsets) {
    const bytes = new Uint8Array(offsetSize);
    for (let i = offsetSize - 1, rest = offset; i >= 0; i -= 1) {
      bytes[i] = rest & 0xff;
      rest = Math.floor(rest / 256);
    }
    sink.push(bytes);
  }

  const trailer = new Uint8Array(32);
  trailer[6] = offsetSize;
  trailer[7] = refSize;
  writeUInt64(trailer, 8, objects.length);
  writeUInt64(trailer, 16, top);
  writeUInt64(trailer, 24, tableOffset);
  sink.push(trailer);

  return toHex(sink.finish());
}

function encodeObject(value: BinValue, add: (v: BinValue, key: string) => number, refSize: number): Uint8Array {
  const parts: Uint8Array[] = [];
  if (value === null) return new Uint8Array([0x00]);
  if (value === true) return new Uint8Array([0x09]);
  if (value === false) return new Uint8Array([0x08]);
  if (typeof value === "number") {
    if (Number.isInteger(value)) return intBytes(value);
    const out = new Uint8Array(9);
    out[0] = 0x23;
    new DataView(out.buffer, 1, 8).setFloat64(0, value);
    return out;
  }
  if (typeof value === "string") {
    const ascii = /^[\x00-\x7f]*$/.test(value);
    const payload = ascii
      ? Uint8Array.from(value, (c) => c.charCodeAt(0))
      : (() => {
          const out = new Uint8Array(value.length * 2);
          for (let i = 0; i < value.length; i += 1) {
            const code = value.charCodeAt(i);
            out[i * 2] = code >> 8;
            out[i * 2 + 1] = code & 0xff;
          }
          return out;
        })();
    parts.push(...lengthHeader(ascii ? 0x5 : 0x6, value.length), payload);
    return concatBytes(parts);
  }
  if ("$bytes" in value && typeof value.$bytes === "string") {
    const bytes = toBytes(value.$bytes);
    parts.push(...lengthHeader(0x4, bytes.length), bytes);
    return concatBytes(parts);
  }
  if (Array.isArray(value)) {
    const refs = value.map((item, i) => add(item, `a${i}:${JSON.stringify(item)}`));
    parts.push(...lengthHeader(0xa, value.length));
    for (const ref of refs) parts.push(refBytes(ref, refSize));
    return concatBytes(parts);
  }
  const entries = Object.entries(value as { [key: string]: BinValue });
  const keyRefs = entries.map(([k], i) => add(k, `k${i}:${k}`));
  const valueRefs = entries.map(([, v], i) => add(v, `v${i}:${JSON.stringify(v)}`));
  parts.push(...lengthHeader(0xd, entries.length));
  for (const ref of [...keyRefs, ...valueRefs]) parts.push(refBytes(ref, refSize));
  return concatBytes(parts);
}

function refBytes(ref: number, refSize: number): Uint8Array {
  const out = new Uint8Array(refSize);
  for (let i = refSize - 1, rest = ref; i >= 0; i -= 1) {
    out[i] = rest & 0xff;
    rest = Math.floor(rest / 256);
  }
  return out;
}

function writeUInt64(target: Uint8Array, at: number, value: number): void {
  for (let i = 7; i >= 0; i -= 1) {
    target[at + i] = value % 256;
    value = Math.floor(value / 256);
  }
}

function concatBytes(parts: Uint8Array[]): Uint8Array {
  const total = parts.reduce((sum, p) => sum + p.length, 0);
  const out = new Uint8Array(total);
  let at = 0;
  for (const part of parts) {
    out.set(part, at);
    at += part.length;
  }
  return out;
}

export type { EncodedObject };
