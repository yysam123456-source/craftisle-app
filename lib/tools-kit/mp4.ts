/**
 * Just enough ISO base media file format to read a box tree and drop metadata.
 *
 * No re-encode and no muxer: the sample data stays byte-for-byte where it was,
 * only the boxes that carry names, tool strings and XMP get removed, and the
 * chunk offsets are adjusted so the file still plays.
 */

export type Box = { type: string; start: number; size: number; header: number };

export type Mp4Info = {
  majorBrand: string;
  compatibleBrands: string[];
  topLevel: string[];
  durationSeconds: number | null;
  created: string | null;
  handlerName: string | null;
  tags: Record<string, string>;
};

export type StripResult = { bytes: Uint8Array; removed: Box[]; info: Mp4Info };

const CONTAINERS = new Set(["moov", "trak", "mdia", "minf", "stbl", "edts", "dinf", "mvex", "moof", "traf", "mfra"]);
const METADATA_BOXES = new Set(["udta", "meta"]);

function view(bytes: Uint8Array): DataView {
  return new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
}

function ascii(bytes: Uint8Array, start: number, length: number): string {
  let out = "";
  for (let index = 0; index < length; index += 1) out += String.fromCharCode(bytes[start + index] ?? 0);
  return out;
}

export function readBoxes(bytes: Uint8Array, start = 0, end = bytes.length): Box[] {
  const dv = view(bytes);
  const boxes: Box[] = [];
  let offset = start;
  while (offset + 8 <= end) {
    let size = dv.getUint32(offset);
    const type = ascii(bytes, offset + 4, 4);
    let header = 8;
    if (size === 1) {
      if (offset + 16 > end) break;
      const high = dv.getUint32(offset + 8);
      const low = dv.getUint32(offset + 12);
      size = high * 4294967296 + low;
      header = 16;
    } else if (size === 0) {
      size = end - offset;
    }
    if (size < header || offset + size > end) break;
    boxes.push({ type, start: offset, size, header });
    offset += size;
  }
  return boxes;
}

function find(boxes: Box[], type: string): Box | undefined {
  return boxes.find((box) => box.type === type);
}

function textPayload(bytes: Uint8Array, box: Box): string {
  // Most udta atoms prefix the UTF-8 text with a 16-bit length.
  const payloadStart = box.start + box.header;
  const payloadEnd = box.start + box.size;
  const dv = view(bytes);
  let start = payloadStart;
  if (payloadEnd - payloadStart > 2) {
    const length = dv.getUint16(payloadStart);
    if (length === payloadEnd - payloadStart - 2) start = payloadStart + 2;
  }
  let out = "";
  for (let index = start; index < payloadEnd; index += 1) {
    const byte = bytes[index] ?? 0;
    if (byte === 0) break;
    out += String.fromCharCode(byte);
  }
  try {
    return decodeURIComponent(escape(out));
  } catch {
    return out;
  }
}

const MAC_EPOCH_OFFSET = 2082844800; // seconds from 1904-01-01 to 1970-01-01

function macDate(seconds: number): string | null {
  if (!seconds) return null;
  const unix = seconds - MAC_EPOCH_OFFSET;
  if (unix <= 0) return null;
  return new Date(unix * 1000).toISOString().slice(0, 19).replace("T", " ");
}

export function mp4Info(bytes: Uint8Array): Mp4Info {
  const top = readBoxes(bytes);
  const ftyp = find(top, "ftyp");
  const info: Mp4Info = { majorBrand: "", compatibleBrands: [], topLevel: top.map((box) => box.type), durationSeconds: null, created: null, handlerName: null, tags: {} };

  if (ftyp) {
    info.majorBrand = ascii(bytes, ftyp.start + 8, 4).trim();
    for (let offset = ftyp.start + 16; offset + 4 <= ftyp.start + ftyp.size; offset += 4) {
      const brand = ascii(bytes, offset, 4).trim();
      if (brand) info.compatibleBrands.push(brand);
    }
  }

  const moov = find(top, "moov");
  if (moov) {
    const children = readBoxes(bytes, moov.start + moov.header, moov.start + moov.size);
    const mvhd = find(children, "mvhd");
    if (mvhd) {
      const dv = view(bytes);
      const version = bytes[mvhd.start + mvhd.header] ?? 0;
      const base = mvhd.start + mvhd.header + 4;
      if (version === 1) {
        info.created = macDate(dv.getUint32(base + 4));
        const timescale = dv.getUint32(base + 16);
        const duration = dv.getUint32(base + 20) * 4294967296 + dv.getUint32(base + 24);
        if (timescale) info.durationSeconds = duration / timescale;
      } else {
        info.created = macDate(dv.getUint32(base + 4));
        const timescale = dv.getUint32(base + 8);
        const duration = dv.getUint32(base + 12);
        if (timescale) info.durationSeconds = duration / timescale;
      }
    }
    const hdlr = find(children, "hdlr");
    if (hdlr) info.handlerName = textPayload(bytes, { ...hdlr, header: hdlr.header + 20, size: hdlr.size - 20 });
    const udta = find(children, "udta");
    if (udta) {
      for (const atom of readBoxes(bytes, udta.start + udta.header, udta.start + udta.size)) {
        const key = atom.type.replace(/^\u00a9/, "(c)");
        if (!/^[\x20-\x7e()a-zA-Z]{2,8}$/.test(key)) continue;
        const value = textPayload(bytes, atom);
        if (value) info.tags[key] = value;
      }
    }
  }
  return info;
}

/** Copy a box tree, dropping udta/meta/uuid-XMP at any depth and fixing the parent sizes. */
function rebuild(bytes: Uint8Array, start: number, end: number, removed: Box[]): Uint8Array {
  const boxes = readBoxes(bytes, start, end);
  const pieces: Uint8Array[] = [];
  for (const box of boxes) {
    const payloadStart = box.start + box.header;
    const payloadEnd = box.start + box.size;
    const isXmp = box.type === "uuid" && ascii(bytes, payloadStart, 20).includes("xap");
    if (METADATA_BOXES.has(box.type) && box.type !== "meta") {
      removed.push(box);
      continue;
    }
    if (box.type === "meta") {
      // `meta` is only metadata when it holds ilst/keys; a `meta` elsewhere would be unusual.
      const inner = readBoxes(bytes, payloadStart + 4, payloadEnd);
      if (inner.some((child) => child.type === "ilst" || child.type === "keys" || child.type === "hdlr")) {
        removed.push(box);
        continue;
      }
    }
    if (isXmp) {
      removed.push(box);
      continue;
    }
    if (CONTAINERS.has(box.type)) {
      const inner = rebuild(bytes, payloadStart, payloadEnd, removed);
      const size = box.header + inner.length;
      const buffer = new Uint8Array(size);
      const dv = new DataView(buffer.buffer);
      if (box.header === 16) {
        dv.setUint32(0, 1);
        dv.setUint32(4, typeToInt(box.type));
        dv.setUint32(8, Math.floor(size / 4294967296));
        dv.setUint32(12, size >>> 0);
      } else {
        dv.setUint32(0, size);
        dv.setUint32(4, typeToInt(box.type));
      }
      buffer.set(inner, box.header);
      pieces.push(buffer);
      continue;
    }
    pieces.push(bytes.subarray(box.start, box.start + box.size));
  }
  const total = pieces.reduce((sum, piece) => sum + piece.length, 0);
  const output = new Uint8Array(total);
  let offset = 0;
  for (const piece of pieces) {
    output.set(piece, offset);
    offset += piece.length;
  }
  return output;
}

function typeToInt(type: string): number {
  let value = 0;
  for (let index = 0; index < 4; index += 1) value = value * 256 + (type.charCodeAt(index) || 0);
  return value >>> 0;
}

function removedBefore(removed: Box[], offset: number): number {
  let total = 0;
  for (const box of removed) if (box.start + box.size <= offset) total += box.size;
  return total;
}

function patchChunkOffsets(bytes: Uint8Array, removed: Box[]): void {
  const dv = view(bytes);
  const walk = (start: number, end: number): void => {
    for (const box of readBoxes(bytes, start, end)) {
      if (box.type === "stco" || box.type === "co64") {
        const count = dv.getUint32(box.start + box.header + 4);
        for (let index = 0; index < count; index += 1) {
          if (box.type === "stco") {
            const at = box.start + box.header + 8 + index * 4;
            if (at + 4 > box.start + box.size) break;
            const value = dv.getUint32(at);
            dv.setUint32(at, Math.max(0, value - removedBefore(removed, value)));
          } else {
            const at = box.start + box.header + 8 + index * 8;
            if (at + 8 > box.start + box.size) break;
            const high = dv.getUint32(at);
            const low = dv.getUint32(at + 4);
            const value = high * 4294967296 + low;
            const next = Math.max(0, value - removedBefore(removed, value));
            dv.setUint32(at, Math.floor(next / 4294967296));
            dv.setUint32(at + 4, next >>> 0);
          }
        }
      } else if (CONTAINERS.has(box.type)) {
        walk(box.start + box.header, box.start + box.size);
      }
    }
  };
  walk(0, bytes.length);
}

export function stripMp4Metadata(bytes: Uint8Array): StripResult {
  if (bytes.length < 12) throw new Error("文件太小，不是 MP4。");
  if (ascii(bytes, 4, 4) !== "ftyp") throw new Error("这不是 MP4/MOV 文件（缺少 ftyp 头）。WebM 与 MKV 不在本工具范围。");
  const removed: Box[] = [];
  const output = rebuild(bytes, 0, bytes.length, removed);
  patchChunkOffsets(output, removed);
  return { bytes: output, removed, info: mp4Info(bytes) };
}
