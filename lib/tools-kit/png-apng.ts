/**
 * PNG / APNG decode + encode, no dependencies.
 *
 * Scope (stated on the pages as well, because it is a real limit):
 *  - Decoding accepts **8-bit, non-interlaced** PNG only, colour types 0/2/3/4/6
 *    (grey, RGB, palette, grey+alpha, RGBA). 16-bit and Adam7-interlaced files
 *    are refused with a readable message instead of being mangled.
 *  - zlib is the browser's own `DecompressionStream("deflate")` /
 *    `CompressionStream("deflate")` — no pako, no inflate implementation here.
 *  - The APNG reader walks chunks only (no decompression) for `readApngInfo`,
 *    so the sticker checker stays instant on a 1 MB file.
 *
 * CRC32 lives here on purpose: importing it from lib/file-toolbox.ts would drag
 * the 491-line ZIP/AES module into every image chunk.
 */

import { fail, ok, type ToolOutcome } from "./types";

const PNG_SIGNATURE = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];

/** CRC-32 (IEEE 802.3) over a byte range. */
export function crc32(bytes: Uint8Array, start = 0, end = bytes.length): number {
  let crc = 0xffffffff;
  for (let i = start; i < end; i += 1) {
    crc ^= bytes[i];
    for (let bit = 0; bit < 8; bit += 1) {
      crc = crc & 1 ? (crc >>> 1) ^ 0xedb88320 : crc >>> 1;
    }
  }
  return (crc ^ 0xffffffff) >>> 0;
}

interface RawChunk {
  type: string;
  data: Uint8Array;
  /** Offset of the chunk's type field inside the file (for error messages). */
  offset: number;
}

/** Walk the chunk list. Throws a readable Error on a broken structure. */
function parseChunks(bytes: Uint8Array): RawChunk[] {
  if (bytes.length < 8 || !PNG_SIGNATURE.every((byte, index) => bytes[index] === byte)) {
    throw new Error("This file does not start with the PNG signature, so it is not a PNG or APNG.");
  }

  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const chunks: RawChunk[] = [];
  let offset = 8;

  while (offset + 8 <= bytes.length) {
    const length = view.getUint32(offset);
    const type = String.fromCharCode(bytes[offset + 4], bytes[offset + 5], bytes[offset + 6], bytes[offset + 7]);
    const dataStart = offset + 8;
    if (dataStart + length + 4 > bytes.length) {
      throw new Error(`The "${type}" chunk runs past the end of the file — the PNG is truncated.`);
    }
    const data = bytes.subarray(dataStart, dataStart + length);
    const stored = view.getUint32(dataStart + length);
    const computed = crc32(bytes, offset + 4, dataStart + length);
    if (stored !== computed) {
      throw new Error(`CRC mismatch in the "${type}" chunk — the file is corrupt.`);
    }
    chunks.push({ type, data, offset });
    offset = dataStart + length + 4;
    if (type === "IEND") break;
  }

  if (chunks.length === 0) throw new Error("The PNG contains no chunks.");
  return chunks;
}

export interface ApngInfo {
  isApng: boolean;
  width: number;
  height: number;
  frames: number;
  /** 0 means loop forever. */
  loops: number;
  delaysMs: number[];
  totalMs: number;
  hasAlpha: boolean;
  colorType: number;
  bitDepth: number;
  interlaced: boolean;
  sizeBytes: number;
}

function readUint32(data: Uint8Array, offset: number): number {
  return (
    ((data[offset] << 24) | (data[offset + 1] << 16) | (data[offset + 2] << 8) | data[offset + 3]) >>> 0
  );
}

function readUint16(data: Uint8Array, offset: number): number {
  return (data[offset] << 8) | data[offset + 1];
}

/** Chunk-level summary: fast, no decompression. */
export function readApngInfo(bytes: Uint8Array): ToolOutcome<ApngInfo> {
  let chunks: RawChunk[];
  try {
    chunks = parseChunks(bytes);
  } catch (error) {
    return fail(error instanceof Error ? error.message : "This file could not be read as a PNG.");
  }

  const ihdr = chunks.find((chunk) => chunk.type === "IHDR");
  if (!ihdr || ihdr.data.length < 13) return fail("The PNG has no IHDR chunk, so its size is unknown.");

  const width = readUint32(ihdr.data, 0);
  const height = readUint32(ihdr.data, 4);
  const bitDepth = ihdr.data[8];
  const colorType = ihdr.data[9];
  const interlaced = ihdr.data[12] === 1;
  const hasAlpha = colorType === 4 || colorType === 6 || chunks.some((chunk) => chunk.type === "tRNS");

  const actl = chunks.find((chunk) => chunk.type === "acTL");
  const delaysMs: number[] = [];
  for (const chunk of chunks) {
    if (chunk.type !== "fcTL") continue;
    if (chunk.data.length < 26) continue;
    const num = readUint16(chunk.data, 20);
    const den = readUint16(chunk.data, 22);
    delaysMs.push(den === 0 ? 0 : Math.round((1000 * num) / den));
  }

  const frames = actl && actl.data.length >= 8 ? readUint32(actl.data, 0) : 1;
  const loops = actl && actl.data.length >= 8 ? readUint32(actl.data, 4) : 0;
  const totalMs = delaysMs.reduce((sum, value) => sum + value, 0);

  return ok({
    isApng: Boolean(actl),
    width,
    height,
    frames,
    loops,
    delaysMs,
    totalMs,
    hasAlpha,
    colorType,
    bitDepth,
    interlaced,
    sizeBytes: bytes.length,
  });
}

// ---------------------------------------------------------------------------
// Decoding
// ---------------------------------------------------------------------------

export interface Bitmap {
  width: number;
  height: number;
  /** RGBA, 4 bytes per pixel, row-major. */
  data: Uint8ClampedArray;
}

export interface DecodedFrame extends Bitmap {
  delayMs: number;
  /** Offset of this frame inside the full canvas. */
  x: number;
  y: number;
}

export interface DecodedAnimation {
  width: number;
  height: number;
  loops: number;
  frames: DecodedFrame[];
}

async function inflate(bytes: Uint8Array): Promise<Uint8Array> {
  if (typeof DecompressionStream === "undefined") {
    throw new Error(
      "This browser has no DecompressionStream, so compressed image data cannot be read. Chrome 80+, Safari 16.4+ and Firefox 113+ all support it."
    );
  }
  const stream = new DecompressionStream("deflate");
  const writer = stream.writable.getWriter();
  writer.write(bytes);
  writer.close();
  const buffer = await new Response(stream.readable).arrayBuffer();
  return new Uint8Array(buffer);
}

async function deflate(bytes: Uint8Array): Promise<Uint8Array> {
  if (typeof CompressionStream === "undefined") {
    throw new Error(
      "This browser has no CompressionStream, so the image cannot be written. Chrome 80+, Safari 16.4+ and Firefox 113+ all support it."
    );
  }
  const stream = new CompressionStream("deflate");
  const writer = stream.writable.getWriter();
  writer.write(bytes);
  writer.close();
  const buffer = await new Response(stream.readable).arrayBuffer();
  return new Uint8Array(buffer);
}

function paeth(a: number, b: number, c: number): number {
  const p = a + b - c;
  const pa = Math.abs(p - a);
  const pb = Math.abs(p - b);
  const pc = Math.abs(p - c);
  if (pa <= pb && pa <= pc) return a;
  if (pb <= pc) return b;
  return c;
}

/** Reverse the five PNG scanline filters. */
function unfilter(raw: Uint8Array, width: number, height: number, channels: number): Uint8Array {
  const stride = width * channels;
  const out = new Uint8Array(stride * height);
  let pos = 0;

  for (let y = 0; y < height; y += 1) {
    const filter = raw[pos];
    pos += 1;
    const rowStart = y * stride;
    const prevStart = (y - 1) * stride;

    for (let x = 0; x < stride; x += 1) {
      const value = raw[pos + x];
      const left = x >= channels ? out[rowStart + x - channels] : 0;
      const up = y > 0 ? out[prevStart + x] : 0;
      const upLeft = y > 0 && x >= channels ? out[prevStart + x - channels] : 0;

      let restored: number;
      switch (filter) {
        case 0:
          restored = value;
          break;
        case 1:
          restored = value + left;
          break;
        case 2:
          restored = value + up;
          break;
        case 3:
          restored = value + ((left + up) >> 1);
          break;
        case 4:
          restored = value + paeth(left, up, upLeft);
          break;
        default:
          throw new Error(`Unknown scanline filter type ${filter}.`);
      }
      out[rowStart + x] = restored & 0xff;
    }
    pos += stride;
  }
  return out;
}

/** Expand unfiltered samples into RGBA. */
function toRgba(
  samples: Uint8Array,
  width: number,
  height: number,
  colorType: number,
  palette: Uint8Array | null,
  transparency: Uint8Array | null
): Uint8ClampedArray {
  const out = new Uint8ClampedArray(width * height * 4);
  const pixels = width * height;

  for (let i = 0; i < pixels; i += 1) {
    const o = i * 4;
    if (colorType === 0) {
      const grey = samples[i];
      out[o] = out[o + 1] = out[o + 2] = grey;
      out[o + 3] = 255;
    } else if (colorType === 2) {
      out[o] = samples[i * 3];
      out[o + 1] = samples[i * 3 + 1];
      out[o + 2] = samples[i * 3 + 2];
      out[o + 3] = 255;
    } else if (colorType === 3) {
      const index = samples[i];
      const p = index * 3;
      out[o] = palette && p + 2 < palette.length ? palette[p] : 0;
      out[o + 1] = palette && p + 2 < palette.length ? palette[p + 1] : 0;
      out[o + 2] = palette && p + 2 < palette.length ? palette[p + 2] : 0;
      out[o + 3] = transparency && index < transparency.length ? transparency[index] : 255;
    } else if (colorType === 4) {
      const grey = samples[i * 2];
      out[o] = out[o + 1] = out[o + 2] = grey;
      out[o + 3] = samples[i * 2 + 1];
    } else {
      out[o] = samples[i * 4];
      out[o + 1] = samples[i * 4 + 1];
      out[o + 2] = samples[i * 4 + 2];
      out[o + 3] = samples[i * 4 + 3];
    }
  }
  return out;
}

const CHANNELS: Record<number, number> = { 0: 1, 2: 3, 3: 1, 4: 2, 6: 4 };

/**
 * Decode a PNG or APNG into full-canvas RGBA frames.
 *
 * APNG frames are composited exactly like a browser would: `dispose_op`
 * 0 = keep, 1 = clear the frame rect to transparent, 2 = restore the previous
 * canvas; `blend_op` 0 = replace, 1 = source-over.
 */
export async function decodePngOrApng(bytes: Uint8Array): Promise<ToolOutcome<DecodedAnimation>> {
  let chunks: RawChunk[];
  try {
    chunks = parseChunks(bytes);
  } catch (error) {
    return fail(error instanceof Error ? error.message : "This file could not be read as a PNG.");
  }

  const ihdr = chunks.find((chunk) => chunk.type === "IHDR");
  if (!ihdr || ihdr.data.length < 13) return fail("The PNG has no IHDR chunk.");

  const width = readUint32(ihdr.data, 0);
  const height = readUint32(ihdr.data, 4);
  const bitDepth = ihdr.data[8];
  const colorType = ihdr.data[9];
  const interlaced = ihdr.data[12] === 1;

  if (bitDepth !== 8) {
    return fail(
      `This PNG is ${bitDepth}-bit. Only 8-bit PNG and APNG files are supported here — 16-bit files would need a different decoder.`
    );
  }
  if (interlaced) {
    return fail(
      "This PNG is Adam7-interlaced. Interlaced files are not supported here; re-save it without interlacing and try again."
    );
  }
  const channels = CHANNELS[colorType];
  if (!channels) {
    return fail(`Colour type ${colorType} is not a valid PNG colour type.`);
  }

  const paletteChunk = chunks.find((chunk) => chunk.type === "PLTE");
  const palette = paletteChunk ? paletteChunk.data : null;
  const trnsChunk = chunks.find((chunk) => chunk.type === "tRNS");
  const transparency = trnsChunk ? trnsChunk.data : null;

  const actl = chunks.find((chunk) => chunk.type === "acTL");
  const loops = actl && actl.data.length >= 8 ? readUint32(actl.data, 4) : 0;

  // Split the chunk stream into APNG frames: a leading fcTL + IDAT is frame 0,
  // every later fcTL + fdAT run is another frame.
  interface RawFrame {
    x: number;
    y: number;
    w: number;
    h: number;
    delayMs: number;
    dispose: number;
    blend: number;
    data: Uint8Array[];
  }

  const rawFrames: RawFrame[] = [];
  let current: RawFrame | null = null;

  const newFrame = (fctl: RawChunk | null): RawFrame => {
    if (!fctl || fctl.data.length < 26) {
      return { x: 0, y: 0, w: width, h: height, delayMs: 0, dispose: 0, blend: 0, data: [] };
    }
    const num = readUint16(fctl.data, 20);
    const den = readUint16(fctl.data, 22);
    return {
      x: readUint32(fctl.data, 4),
      y: readUint32(fctl.data, 8),
      w: readUint32(fctl.data, 12),
      h: readUint32(fctl.data, 16),
      delayMs: den === 0 ? 0 : Math.round((1000 * num) / den),
      dispose: fctl.data[24],
      blend: fctl.data[25],
      data: [],
    };
  };

  for (const chunk of chunks) {
    if (chunk.type === "fcTL") {
      if (current) rawFrames.push(current);
      current = newFrame(chunk);
      continue;
    }
    if (chunk.type === "IDAT") {
      if (!current) current = newFrame(null);
      current.data.push(chunk.data);
      continue;
    }
    if (chunk.type === "fdAT") {
      if (!current) current = newFrame(null);
      // The first 4 bytes of fdAT are the sequence number.
      current.data.push(chunk.data.subarray(4));
    }
  }
  if (current) rawFrames.push(current);
  if (rawFrames.length === 0) return fail("The PNG has no image data (IDAT) chunk.");

  const frames: DecodedFrame[] = [];
  let canvas = new Uint8ClampedArray(width * height * 4);
  let previous = new Uint8ClampedArray(width * height * 4);

  for (let index = 0; index < rawFrames.length; index += 1) {
    const frame = rawFrames[index];
    const totalBytes = frame.data.reduce((sum, part) => sum + part.length, 0);
    const joined = new Uint8Array(totalBytes);
    let cursor = 0;
    for (const part of frame.data) {
      joined.set(part, cursor);
      cursor += part.length;
    }

    let inflated: Uint8Array;
    try {
      inflated = await inflate(joined);
    } catch (error) {
      return fail(error instanceof Error ? error.message : "The compressed image data could not be inflated.");
    }

    const expected = frame.h * (frame.w * channels + 1);
    if (inflated.length < expected) {
      return fail(
        `Frame ${index + 1} is truncated: expected ${expected} bytes of scanlines, found ${inflated.length}.`
      );
    }

    let samples: Uint8Array;
    try {
      samples = unfilter(inflated, frame.w, frame.h, channels);
    } catch (error) {
      return fail(error instanceof Error ? error.message : "The scanline filter could not be undone.");
    }

    const rgba = toRgba(samples, frame.w, frame.h, colorType, palette, transparency);

    if (frame.dispose === 2) previous = new Uint8ClampedArray(canvas);

    // Composite the frame rectangle onto the full canvas.
    for (let y = 0; y < frame.h; y += 1) {
      const cy = frame.y + y;
      if (cy < 0 || cy >= height) continue;
      for (let x = 0; x < frame.w; x += 1) {
        const cx = frame.x + x;
        if (cx < 0 || cx >= width) continue;
        const s = (y * frame.w + x) * 4;
        const d = (cy * width + cx) * 4;
        const sa = rgba[s + 3] / 255;
        if (frame.blend === 1 && sa < 1) {
          const da = canvas[d + 3] / 255;
          const outA = sa + da * (1 - sa);
          if (outA === 0) {
            canvas[d] = canvas[d + 1] = canvas[d + 2] = canvas[d + 3] = 0;
          } else {
            canvas[d] = Math.round((rgba[s] * sa + canvas[d] * da * (1 - sa)) / outA);
            canvas[d + 1] = Math.round((rgba[s + 1] * sa + canvas[d + 1] * da * (1 - sa)) / outA);
            canvas[d + 2] = Math.round((rgba[s + 2] * sa + canvas[d + 2] * da * (1 - sa)) / outA);
            canvas[d + 3] = Math.round(outA * 255);
          }
        } else {
          canvas[d] = rgba[s];
          canvas[d + 1] = rgba[s + 1];
          canvas[d + 2] = rgba[s + 2];
          canvas[d + 3] = rgba[s + 3];
        }
      }
    }

    frames.push({
      width,
      height,
      data: new Uint8ClampedArray(canvas),
      delayMs: frame.delayMs,
      x: frame.x,
      y: frame.y,
    });

    if (frame.dispose === 1) {
      // Clear the frame rectangle to transparent.
      for (let y = 0; y < frame.h; y += 1) {
        const cy = frame.y + y;
        if (cy < 0 || cy >= height) continue;
        for (let x = 0; x < frame.w; x += 1) {
          const cx = frame.x + x;
          if (cx < 0 || cx >= width) continue;
          const d = (cy * width + cx) * 4;
          canvas[d] = canvas[d + 1] = canvas[d + 2] = canvas[d + 3] = 0;
        }
      }
    } else if (frame.dispose === 2) {
      canvas = new Uint8ClampedArray(previous);
    }
  }

  return ok({ width, height, loops, frames });
}

// ---------------------------------------------------------------------------
// Encoding
// ---------------------------------------------------------------------------

function chunk(type: string, data: Uint8Array): Uint8Array {
  const out = new Uint8Array(12 + data.length);
  const view = new DataView(out.buffer);
  view.setUint32(0, data.length);
  for (let i = 0; i < 4; i += 1) out[4 + i] = type.charCodeAt(i);
  out.set(data, 8);
  view.setUint32(8 + data.length, crc32(out, 4, 8 + data.length));
  return out;
}

function concatBytes(parts: Uint8Array[]): Uint8Array {
  const total = parts.reduce((sum, part) => sum + part.length, 0);
  const out = new Uint8Array(total);
  let offset = 0;
  for (const part of parts) {
    out.set(part, offset);
    offset += part.length;
  }
  return out;
}

/** 8-bit RGBA scanlines with filter type 0 (None) — what every decoder accepts. */
function toScanlines(bmp: Bitmap): Uint8Array {
  const stride = bmp.width * 4;
  const out = new Uint8Array((stride + 1) * bmp.height);
  for (let y = 0; y < bmp.height; y += 1) {
    out[y * (stride + 1)] = 0;
    out.set(bmp.data.subarray(y * stride, y * stride + stride), y * (stride + 1) + 1);
  }
  return out;
}

function ihdr(width: number, height: number): Uint8Array {
  const out = new Uint8Array(13);
  const view = new DataView(out.buffer);
  view.setUint32(0, width);
  view.setUint32(4, height);
  out[8] = 8; // bit depth
  out[9] = 6; // RGBA
  out[10] = 0;
  out[11] = 0;
  out[12] = 0;
  return out;
}

/** Encode a single 8-bit RGBA image as PNG. */
export async function encodePng(bitmap: Bitmap): Promise<Uint8Array> {
  const compressed = await deflate(toScanlines(bitmap));
  return concatBytes([
    new Uint8Array(PNG_SIGNATURE),
    chunk("IHDR", ihdr(bitmap.width, bitmap.height)),
    chunk("IDAT", compressed),
    chunk("IEND", new Uint8Array(0)),
  ]);
}

export interface ApngFrame extends Bitmap {
  delayMs: number;
}

export interface EncodeApngOptions {
  /** 0 = loop forever (the PNG default too). */
  loops?: number;
  /** Merge consecutive identical frames by summing their delays. */
  dedupe?: boolean;
  /**
   * Encode only the rectangle that changed since the previous frame. Frames 1+
   * then carry an fcTL offset/size and blend=source, so everything outside the
   * rectangle keeps the previous picture. Lossless, and the main reason
   * apng-compressor usually wins on screen recordings.
   */
  diffRects?: boolean;
}

export interface EncodeApngResult {
  bytes: Uint8Array;
  frames: number;
  /** Frames removed by the dedupe pass. */
  dropped: number;
  totalMs: number;
}

/** Bounding box of the pixels that differ between two same-size frames. */
function changedRegion(
  previous: Bitmap,
  next: Bitmap
): { x: number; y: number; w: number; h: number } {
  let minX = next.width;
  let minY = next.height;
  let maxX = -1;
  let maxY = -1;
  for (let y = 0; y < next.height; y += 1) {
    for (let x = 0; x < next.width; x += 1) {
      const i = (y * next.width + x) * 4;
      if (
        previous.data[i] !== next.data[i] ||
        previous.data[i + 1] !== next.data[i + 1] ||
        previous.data[i + 2] !== next.data[i + 2] ||
        previous.data[i + 3] !== next.data[i + 3]
      ) {
        if (x < minX) minX = x;
        if (x > maxX) maxX = x;
        if (y < minY) minY = y;
        if (y > maxY) maxY = y;
      }
    }
  }
  if (maxX < 0) return { x: 0, y: 0, w: 0, h: 0 };
  return { x: minX, y: minY, w: maxX - minX + 1, h: maxY - minY + 1 };
}

/** Copy a sub-rectangle out of a bitmap. */
function cropBitmap(bmp: Bitmap, x: number, y: number, w: number, h: number): Bitmap {
  const data = new Uint8ClampedArray(w * h * 4);
  for (let row = 0; row < h; row += 1) {
    const sourceStart = ((y + row) * bmp.width + x) * 4;
    data.set(bmp.data.subarray(sourceStart, sourceStart + w * 4), row * w * 4);
  }
  return { width: w, height: h, data };
}

function framesEqual(a: Bitmap, b: Bitmap): boolean {
  if (a.width !== b.width || a.height !== b.height) return false;
  if (a.data.length !== b.data.length) return false;
  for (let i = 0; i < a.data.length; i += 1) {
    if (a.data[i] !== b.data[i]) return false;
  }
  return true;
}

/** Encode a frame list as APNG (8-bit RGBA, full-canvas frames). */
export async function encodeApng(
  frames: ApngFrame[],
  options: EncodeApngOptions = {}
): Promise<ToolOutcome<EncodeApngResult>> {
  if (frames.length === 0) return fail("There are no frames to encode.");
  if (frames.length > 60) return fail("APNG output is limited to 60 frames here. Split the animation into parts.");

  const width = frames[0].width;
  const height = frames[0].height;
  if (frames.some((frame) => frame.width !== width || frame.height !== height)) {
    return fail("Every frame must have the same size. Resize the frames to a common size first.");
  }

  let working = frames.map((frame) => ({ ...frame, delayMs: Math.max(0, Math.round(frame.delayMs)) }));
  let dropped = 0;

  if (options.dedupe) {
    const merged: ApngFrame[] = [];
    for (const frame of working) {
      const last = merged[merged.length - 1];
      if (last && framesEqual(last, frame)) {
        last.delayMs += frame.delayMs;
        dropped += 1;
      } else {
        merged.push({ ...frame });
      }
    }
    working = merged;
  }

  const parts: Uint8Array[] = [new Uint8Array(PNG_SIGNATURE), chunk("IHDR", ihdr(width, height))];

  const actl = new Uint8Array(8);
  new DataView(actl.buffer).setUint32(0, working.length);
  new DataView(actl.buffer).setUint32(4, options.loops ?? 0);
  parts.push(chunk("acTL", actl));

  let sequence = 0;
  for (let index = 0; index < working.length; index += 1) {
    const frame = working[index];
    const previous = index > 0 ? working[index - 1] : null;
    const region =
      options.diffRects && previous ? changedRegion(previous, frame) : { x: 0, y: 0, w: width, h: height };

    if (region.w === 0 || region.h === 0) {
      // Nothing changed (only possible when dedupe is off): a 1x1 copy keeps the
      // delay while adding almost no bytes.
      region.x = 0;
      region.y = 0;
      region.w = 1;
      region.h = 1;
    }

    const fctl = new Uint8Array(26);
    const view = new DataView(fctl.buffer);
    view.setUint32(0, sequence);
    sequence += 1;
    view.setUint32(4, region.x);
    view.setUint32(8, region.y);
    view.setUint32(12, region.w);
    view.setUint32(16, region.h);
    // delay as 1/1000 s so that 33 ms stays 33 ms
    view.setUint16(20, Math.max(0, Math.min(65535, frame.delayMs)));
    view.setUint16(22, 1000);
    fctl[24] = 0; // dispose: none
    fctl[25] = 0; // blend: source
    parts.push(chunk("fcTL", fctl));

    const patch =
      region.w === width && region.h === height && region.x === 0 && region.y === 0
        ? frame
        : cropBitmap(frame, region.x, region.y, region.w, region.h);
    const compressed = await deflate(toScanlines(patch));
    if (index === 0) {
      parts.push(chunk("IDAT", compressed));
    } else {
      const fdat = new Uint8Array(4 + compressed.length);
      new DataView(fdat.buffer).setUint32(0, sequence);
      sequence += 1;
      fdat.set(compressed, 4);
      parts.push(chunk("fdAT", fdat));
    }
  }

  parts.push(chunk("IEND", new Uint8Array(0)));
  const bytes = concatBytes(parts);

  return ok({
    bytes,
    frames: working.length,
    dropped,
    totalMs: working.reduce((sum, frame) => sum + frame.delayMs, 0),
  });
}

/** Convenience: is this byte array an APNG (has acTL) rather than a plain PNG? */
export function isAnimatedPng(bytes: Uint8Array): boolean {
  try {
    return parseChunks(bytes).some((chunk) => chunk.type === "acTL");
  } catch {
    return false;
  }
}
