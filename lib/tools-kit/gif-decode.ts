/**
 * GIF decoder — LZW, interlace, local palettes and all four disposal methods,
 * composited into full-canvas RGBA frames.
 *
 * Written by hand because the repo had a GIF *encoder* (lib/gif-encoder.ts) but
 * no decoder, and adding a dependency for this would break the "zero new npm
 * packages" rule. The LZW implementation is the classic variable-width decoder
 * with clear/EOI handling and a 12-bit code ceiling.
 *
 * The file-level limits (300 frames / 40 MB) are enforced by the caller; this
 * module only reports what it finds.
 */

import { fail, ok, type ToolOutcome } from "./types";
import type { DecodedFrame } from "./png-apng";

export interface DecodedGif {
  width: number;
  height: number;
  /** 0 means loop forever. */
  loops: number;
  frames: DecodedFrame[];
  totalMs: number;
}

interface GifFrame {
  x: number;
  y: number;
  w: number;
  h: number;
  delayMs: number;
  disposal: number;
  transparentIndex: number | null;
  interlaced: boolean;
  palette: Uint8Array;
  indices: Uint8Array;
}

/** Read sub-blocks into one byte array. */
function readSubBlocks(bytes: Uint8Array, start: number): { data: Uint8Array; next: number } {
  const parts: Uint8Array[] = [];
  let offset = start;
  while (offset < bytes.length) {
    const size = bytes[offset];
    offset += 1;
    if (size === 0) break;
    parts.push(bytes.subarray(offset, offset + size));
    offset += size;
  }
  const total = parts.reduce((sum, part) => sum + part.length, 0);
  const data = new Uint8Array(total);
  let cursor = 0;
  for (const part of parts) {
    data.set(part, cursor);
    cursor += part.length;
  }
  return { data, next: offset };
}

/** LZW decode of one image block. */
function lzwDecode(minCodeSize: number, data: Uint8Array, expected: number): Uint8Array {
  const clearCode = 1 << minCodeSize;
  const eoiCode = clearCode + 1;

  const out = new Uint8Array(expected);
  let outPos = 0;

  let codeSize = minCodeSize + 1;
  let nextCode = eoiCode + 1;
  let dictionary: number[][] = [];

  const reset = () => {
    dictionary = [];
    for (let i = 0; i < clearCode; i += 1) dictionary.push([i]);
    dictionary.push([]); // clear
    dictionary.push([]); // EOI
    codeSize = minCodeSize + 1;
    nextCode = eoiCode + 1;
  };
  reset();

  let bitPos = 0;
  let previous: number[] | null = null;

  const readCode = (): number | null => {
    if (bitPos + codeSize > data.length * 8) return null;
    let code = 0;
    for (let i = 0; i < codeSize; i += 1) {
      const byteIndex = (bitPos + i) >> 3;
      const bitIndex = (bitPos + i) & 7;
      if (data[byteIndex] & (1 << bitIndex)) code |= 1 << i;
    }
    bitPos += codeSize;
    return code;
  };

  for (;;) {
    const code = readCode();
    if (code === null || code === eoiCode) break;

    if (code === clearCode) {
      reset();
      previous = null;
      continue;
    }

    let entry: number[];
    if (code < dictionary.length && dictionary[code].length > 0) {
      entry = dictionary[code];
    } else if (code === nextCode && previous) {
      entry = [...previous, previous[0]];
    } else if (previous) {
      // Corrupt stream: stop rather than loop forever.
      break;
    } else {
      break;
    }

    for (const value of entry) {
      if (outPos < expected) out[outPos] = value;
      outPos += 1;
    }

    if (previous && nextCode < 4096) {
      dictionary[nextCode] = [...previous, entry[0]];
      nextCode += 1;
      if (nextCode === 1 << codeSize && codeSize < 12) codeSize += 1;
    }
    previous = entry;
  }

  return out;
}

/** Put interlaced scanlines back in order (4 passes: rows 0, 8, 16, 24 …). */
function deinterlace(indices: Uint8Array, width: number, height: number): Uint8Array {
  const out = new Uint8Array(indices.length);
  const passes: [number, number][] = [
    [0, 8],
    [4, 8],
    [2, 4],
    [1, 2],
  ];
  let sourceRow = 0;
  for (const [start, step] of passes) {
    for (let y = start; y < height; y += step) {
      out.set(indices.subarray(sourceRow * width, sourceRow * width + width), y * width);
      sourceRow += 1;
    }
  }
  return out;
}

/** Decode a GIF into full-canvas RGBA frames. */
export function decodeGif(bytes: Uint8Array): ToolOutcome<DecodedGif> {
  const header = String.fromCharCode(bytes[0], bytes[1], bytes[2], bytes[3], bytes[4], bytes[5]);
  if (header !== "GIF87a" && header !== "GIF89a") {
    return fail("This file does not start with a GIF header, so it is not a GIF.");
  }
  if (bytes.length < 13) return fail("The GIF is too short to contain a logical screen descriptor.");

  const width = bytes[6] | (bytes[7] << 8);
  const height = bytes[8] | (bytes[9] << 8);
  const packed = bytes[10];
  const globalTableFlag = Boolean(packed & 0x80);
  const globalTableSize = 3 * (1 << ((packed & 0x07) + 1));

  let offset = 13;
  let globalTable: Uint8Array | null = null;
  if (globalTableFlag) {
    globalTable = bytes.subarray(offset, offset + globalTableSize);
    offset += globalTableSize;
  }

  let loops = 0;
  const frames: GifFrame[] = [];
  let pendingDelayMs = 0;
  let pendingDisposal = 0;
  let pendingTransparent: number | null = null;

  while (offset < bytes.length) {
    const introducer = bytes[offset];
    offset += 1;

    if (introducer === 0x3b) break; // trailer

    if (introducer === 0x21) {
      const label = bytes[offset];
      offset += 1;
      if (label === 0xf9) {
        // Graphics control extension.
        const blockSize = bytes[offset];
        const data = bytes.subarray(offset + 1, offset + 1 + blockSize);
        const flags = data[0];
        pendingDelayMs = (data[1] | (data[2] << 8)) * 10;
        pendingDisposal = (flags >> 2) & 0x07;
        pendingTransparent = flags & 0x01 ? data[3] : null;
        offset += 1 + blockSize;
        // skip the block terminator
        if (bytes[offset] === 0) offset += 1;
        continue;
      }
      if (label === 0xff) {
        const blockSize = bytes[offset];
        const name = String.fromCharCode(
          bytes[offset + 1],
          bytes[offset + 2],
          bytes[offset + 3],
          bytes[offset + 4],
          bytes[offset + 5],
          bytes[offset + 6],
          bytes[offset + 7],
          bytes[offset + 8]
        );
        offset += 1 + blockSize;
        const blocks = readSubBlocks(bytes, offset);
        if (name === "NETSCAPE2.0" && blocks.data.length >= 3) {
          loops = blocks.data[1] | (blocks.data[2] << 8);
        }
        offset = blocks.next;
        continue;
      }
      // Any other extension: skip its sub-blocks.
      offset = readSubBlocks(bytes, offset).next;
      continue;
    }

    if (introducer === 0x2c) {
      const x = bytes[offset] | (bytes[offset + 1] << 8);
      const y = bytes[offset + 2] | (bytes[offset + 3] << 8);
      const w = bytes[offset + 4] | (bytes[offset + 5] << 8);
      const h = bytes[offset + 6] | (bytes[offset + 7] << 8);
      const imagePacked = bytes[offset + 8];
      offset += 9;

      const localTableFlag = Boolean(imagePacked & 0x80);
      const interlaced = Boolean(imagePacked & 0x40);
      const localTableSize = 3 * (1 << ((imagePacked & 0x07) + 1));

      let palette: Uint8Array;
      if (localTableFlag) {
        palette = bytes.subarray(offset, offset + localTableSize);
        offset += localTableSize;
      } else if (globalTable) {
        palette = globalTable;
      } else {
        return fail("This GIF has neither a global nor a local colour table.");
      }

      const minCodeSize = bytes[offset];
      offset += 1;
      const blocks = readSubBlocks(bytes, offset);
      offset = blocks.next;

      let indices = lzwDecode(minCodeSize, blocks.data, w * h);
      if (interlaced) indices = deinterlace(indices, w, h);

      frames.push({
        x,
        y,
        w,
        h,
        delayMs: pendingDelayMs,
        disposal: pendingDisposal,
        transparentIndex: pendingTransparent,
        interlaced,
        palette,
        indices,
      });
      pendingDelayMs = 0;
      pendingDisposal = 0;
      pendingTransparent = null;
      continue;
    }

    // Unknown byte: stop rather than wander through garbage.
    break;
  }

  if (frames.length === 0) return fail("No image blocks were found in this GIF.");

  // Composite frames onto the logical screen.
  let canvas = new Uint8ClampedArray(width * height * 4);
  let previous = new Uint8ClampedArray(width * height * 4);
  const decoded: DecodedFrame[] = [];

  for (const frame of frames) {
    // Both "restore to background" (2) and "restore to previous" (3) need a
    // snapshot taken BEFORE this frame is drawn — 3 used to get an empty one.
    if (frame.disposal === 2 || frame.disposal === 3) previous = new Uint8ClampedArray(canvas);

    for (let y = 0; y < frame.h; y += 1) {
      const cy = frame.y + y;
      if (cy < 0 || cy >= height) continue;
      for (let x = 0; x < frame.w; x += 1) {
        const cx = frame.x + x;
        if (cx < 0 || cx >= width) continue;
        const index = frame.indices[y * frame.w + x];
        if (frame.transparentIndex !== null && index === frame.transparentIndex) continue;
        const p = index * 3;
        const d = (cy * width + cx) * 4;
        canvas[d] = frame.palette[p] ?? 0;
        canvas[d + 1] = frame.palette[p + 1] ?? 0;
        canvas[d + 2] = frame.palette[p + 2] ?? 0;
        canvas[d + 3] = 255;
      }
    }

    decoded.push({
      width,
      height,
      data: new Uint8ClampedArray(canvas),
      delayMs: frame.delayMs,
      x: frame.x,
      y: frame.y,
    });

    if (frame.disposal === 2) {
      // Clear only this frame's rectangle, not the whole screen — the rest of
      // the canvas belongs to earlier frames and must survive. (Same rule as
      // APNG dispose_op 1 in png-apng.ts.)
      for (let y = 0; y < frame.h; y += 1) {
        const cy = frame.y + y;
        if (cy < 0 || cy >= height) continue;
        for (let x = 0; x < frame.w; x += 1) {
          const cx = frame.x + x;
          if (cx < 0 || cx >= width) continue;
          const d = (cy * width + cx) * 4;
          canvas[d] = 0;
          canvas[d + 1] = 0;
          canvas[d + 2] = 0;
          canvas[d + 3] = 0;
        }
      }
    } else if (frame.disposal === 3) {
      canvas = new Uint8ClampedArray(previous);
    }
  }

  return ok({
    width,
    height,
    loops,
    frames: decoded,
    totalMs: decoded.reduce((sum, frame) => sum + frame.delayMs, 0),
  });
}
