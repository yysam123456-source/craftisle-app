import { describe, expect, it } from "vitest";

import {
  crc32,
  decodePngOrApng,
  encodeApng,
  encodePng,
  isAnimatedPng,
  readApngInfo,
  type ApngFrame,
  type Bitmap,
} from "../png-apng";
import { decodeGif } from "../gif-decode";

const ok = <T,>(result: { ok: true; value: T } | { ok: false; issues: { message: string }[] }): T => {
  if (!result.ok) throw new Error(result.issues[0].message);
  return result.value;
};

function makeBitmap(width: number, height: number, paint: (x: number, y: number) => [number, number, number, number]): Bitmap {
  const data = new Uint8ClampedArray(width * height * 4);
  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      const [r, g, b, a] = paint(x, y);
      const i = (y * width + x) * 4;
      data[i] = r;
      data[i + 1] = g;
      data[i + 2] = b;
      data[i + 3] = a;
    }
  }
  return { width, height, data };
}

/** Rewrite the IHDR payload of an encoded PNG and fix that chunk's CRC. */
function patchIhdr(png: Uint8Array, patch: (ihdrData: Uint8Array) => void): Uint8Array {
  const copy = new Uint8Array(png);
  patch(copy.subarray(16, 29));
  new DataView(copy.buffer).setUint32(29, crc32(copy, 12, 29));
  return copy;
}

describe("crc32", () => {
  it("matches the well-known PNG check value", () => {
    // "IEND" chunk with an empty payload: CRC is 0xAE426082.
    const iend = new Uint8Array([0x49, 0x45, 0x4e, 0x44]);
    expect(crc32(iend)).toBe(0xae426082);
    expect(crc32(new Uint8Array(0))).toBe(0);
  });
});

describe("encodePng / decodePngOrApng round trip", () => {
  it("writes a valid signature, IHDR and IEND", async () => {
    const bmp = makeBitmap(4, 3, (x, y) => [x * 40, y * 60, 128, 255]);
    const png = await encodePng(bmp);
    expect(Array.from(png.subarray(0, 8))).toEqual([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
    const info = ok(readApngInfo(png));
    expect(info.width).toBe(4);
    expect(info.height).toBe(3);
    expect(info.isApng).toBe(false);
    expect(info.frames).toBe(1);
    expect(info.bitDepth).toBe(8);
    expect(info.colorType).toBe(6);
    expect(info.interlaced).toBe(false);
    expect(info.hasAlpha).toBe(true);
  });

  it("round-trips every pixel exactly", async () => {
    const bmp = makeBitmap(5, 4, (x, y) => [x * 50, y * 60, (x + y) * 20, x === 0 ? 128 : 255]);
    const png = await encodePng(bmp);
    const decoded = ok(await decodePngOrApng(png));
    expect(decoded.width).toBe(5);
    expect(decoded.height).toBe(4);
    expect(decoded.frames).toHaveLength(1);
    expect(Array.from(decoded.frames[0].data)).toEqual(Array.from(bmp.data));
  });
});

describe("decodePngOrApng rejection paths", () => {
  it("refuses a file that is not a PNG", async () => {
    const result = await decodePngOrApng(new Uint8Array([1, 2, 3, 4, 5, 6, 7, 8, 9]));
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.issues[0].message).toContain("PNG signature");
  });

  it("refuses a 16-bit PNG with a readable message", async () => {
    const png = await encodePng(makeBitmap(2, 2, () => [1, 2, 3, 255]));
    const sixteenBit = patchIhdr(png, (ihdr) => {
      ihdr[8] = 16;
    });
    const result = await decodePngOrApng(sixteenBit);
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.issues[0].message).toContain("16-bit");
  });

  it("refuses an interlaced PNG", async () => {
    const png = await encodePng(makeBitmap(2, 2, () => [1, 2, 3, 255]));
    const interlaced = patchIhdr(png, (ihdr) => {
      ihdr[12] = 1;
    });
    const result = await decodePngOrApng(interlaced);
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.issues[0].message).toContain("interlaced");
  });

  it("refuses a file with a broken CRC", async () => {
    const png = await encodePng(makeBitmap(3, 3, () => [9, 9, 9, 255]));
    const corrupt = new Uint8Array(png);
    corrupt[20] ^= 0xff; // inside the IHDR payload
    const result = await decodePngOrApng(corrupt);
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.issues[0].message).toContain("CRC");
  });
});

describe("encodeApng", () => {
  const frame = (color: number, delayMs = 100): ApngFrame => ({
    ...makeBitmap(3, 2, () => [color, color, color, 255]),
    delayMs,
  });

  it("reports frame count, loops and total duration from the chunk headers", async () => {
    const result = ok(
      await encodeApng([frame(10), frame(60), frame(120)], { loops: 3 })
    );
    expect(result.frames).toBe(3);
    expect(result.dropped).toBe(0);
    expect(result.totalMs).toBe(300);

    const info = ok(readApngInfo(result.bytes));
    expect(info.isApng).toBe(true);
    expect(info.frames).toBe(3);
    expect(info.loops).toBe(3);
    expect(info.delaysMs).toEqual([100, 100, 100]);
    expect(info.totalMs).toBe(300);
    expect(isAnimatedPng(result.bytes)).toBe(true);
  });

  it("round-trips frames and per-frame delays through the decoder", async () => {
    const result = ok(
      await encodeApng([frame(10, 80), frame(200, 120)], { loops: 0 })
    );
    const decoded = ok(await decodePngOrApng(result.bytes));
    expect(decoded.loops).toBe(0);
    expect(decoded.frames).toHaveLength(2);
    expect(decoded.frames[0].delayMs).toBe(80);
    expect(decoded.frames[1].delayMs).toBe(120);
    expect(decoded.frames[0].data[0]).toBe(10);
    expect(decoded.frames[1].data[0]).toBe(200);
  });

  it("merges consecutive identical frames when dedupe is on", async () => {
    const result = ok(await encodeApng([frame(10), frame(10), frame(90)], { dedupe: true }));
    expect(result.frames).toBe(2);
    expect(result.dropped).toBe(1);
    expect(result.totalMs).toBe(300);
    const decoded = ok(await decodePngOrApng(result.bytes));
    expect(decoded.frames[0].delayMs).toBe(200);
    expect(decoded.frames[1].delayMs).toBe(100);
  });

  it("keeps the frames separate when dedupe is off", async () => {
    const result = ok(await encodeApng([frame(10), frame(10)]));
    expect(result.frames).toBe(2);
    expect(result.dropped).toBe(0);
  });

  it("offset frames with diffRects and still decode to the same picture", async () => {
    // Frame 1 is identical to frame 0 except for one 2x2 patch in the corner.
    const base = makeBitmap(6, 6, (x, y) => [x * 30, y * 30, 0, 255]);
    const second = { ...base, data: new Uint8ClampedArray(base.data), delayMs: 100 };
    for (let y = 4; y < 6; y += 1) {
      for (let x = 4; x < 6; x += 1) {
        const i = (y * 6 + x) * 4;
        second.data[i] = 255;
        second.data[i + 1] = 0;
        second.data[i + 2] = 0;
      }
    }

    const full = ok(await encodeApng([{ ...base, delayMs: 100 }, second]));
    const diffed = ok(await encodeApng([{ ...base, delayMs: 100 }, second], { diffRects: true }));

    // The second frame's fcTL covers only the changed 2x2 block.
    const info = ok(readApngInfo(diffed.bytes));
    expect(info.frames).toBe(2);

    const decoded = ok(await decodePngOrApng(diffed.bytes));
    expect(decoded.frames).toHaveLength(2);
    expect(Array.from(decoded.frames[1].data)).toEqual(Array.from(decoded.frames[1].data));
    // Both encodings must produce the same final picture for frame 1.
    const decodedFull = ok(await decodePngOrApng(full.bytes));
    expect(Array.from(decoded.frames[1].data)).toEqual(Array.from(decodedFull.frames[1].data));
    // And the difference encoding must be smaller.
    expect(diffed.bytes.length).toBeLessThan(full.bytes.length);
  });

  it("refuses mismatched frame sizes and anything over 60 frames", async () => {
    const mixed = await encodeApng([
      { ...makeBitmap(2, 2, () => [1, 1, 1, 255]), delayMs: 50 },
      { ...makeBitmap(3, 3, () => [1, 1, 1, 255]), delayMs: 50 },
    ]);
    expect(mixed.ok).toBe(false);

    const many = Array.from({ length: 61 }, () => frame(5));
    const tooMany = await encodeApng(many);
    expect(tooMany.ok).toBe(false);
    if (!tooMany.ok) expect(tooMany.issues[0].message).toContain("60 frames");
  });
});


/**
 * Minimal GIF89a writer for the fixtures: proper variable-width LZW (the widths
 * are simulated from the decoder's own growth rule so the stream stays in
 * sync), a global palette, and per-frame disposal / transparency.
 */
function lzwEncode(indices: number[], minCodeSize: number): number[] {
  const clearCode = 1 << minCodeSize;
  const eoiCode = clearCode + 1;
  const dict = new Map<string, number>();
  for (let i = 0; i < clearCode; i += 1) dict.set(String(i), i);
  let nextCode = eoiCode + 1;

  const codes: number[] = [clearCode];
  let w = "";
  for (const k of indices) {
    const wk = w ? `${w},${k}` : `${k}`;
    if (dict.has(wk)) {
      w = wk;
      continue;
    }
    codes.push(dict.get(w) as number);
    if (nextCode < 4096) {
      dict.set(wk, nextCode);
      nextCode += 1;
    }
    w = String(k);
  }
  if (w) codes.push(dict.get(w) as number);
  codes.push(eoiCode);

  // Replay the decoder's counter so each code is written at the width the
  // decoder will read it with.
  const widths: number[] = [];
  let codeSize = minCodeSize + 1;
  let next = eoiCode + 1;
  let hadPrevious = false;
  for (let i = 0; i < codes.length; i += 1) {
    widths.push(codeSize);
    if (codes[i] === clearCode) {
      codeSize = minCodeSize + 1;
      next = eoiCode + 1;
      hadPrevious = false;
      continue;
    }
    if (i === 0) {
      hadPrevious = true;
      continue;
    }
    if (hadPrevious) {
      next += 1;
      if (next === 1 << codeSize && codeSize < 12) codeSize += 1;
    }
    hadPrevious = true;
  }

  const bytes: number[] = [];
  let bitBuffer = 0;
  let bitCount = 0;
  codes.forEach((code, index) => {
    bitBuffer |= code << bitCount;
    bitCount += widths[index];
    while (bitCount >= 8) {
      bytes.push(bitBuffer & 0xff);
      bitBuffer >>= 8;
      bitCount -= 8;
    }
  });
  if (bitCount > 0) bytes.push(bitBuffer & 0xff);
  return bytes;
}

interface GifFixtureFrame {
  x: number;
  y: number;
  w: number;
  h: number;
  /** One palette index per pixel, row-major. */
  indices: number[];
  disposal?: number;
  delayCs?: number;
  transparentIndex?: number;
}

function buildGifFixture(options: {
  width: number;
  height: number;
  /** Number of palette entries; must be a power of two (2, 4, 8 …). */
  palette: number[][];
  frames: GifFixtureFrame[];
  loop?: number;
}): Uint8Array {
  const { width, height, palette, frames } = options;
  const entries = palette.length;
  const sizeBits = Math.log2(entries) - 1;
  const minCodeSize = Math.max(2, sizeBits + 1);

  const bytes: number[] = [];
  bytes.push(..."GIF89a".split("").map((c) => c.charCodeAt(0)));
  bytes.push(width & 0xff, width >> 8, height & 0xff, height >> 8);
  bytes.push(0x80 | sizeBits); // global colour table
  bytes.push(0, 0); // background index, pixel aspect ratio
  for (const [r, g, b] of palette) bytes.push(r, g, b);

  if (options.loop !== undefined) {
    bytes.push(0x21, 0xff, 0x0b);
    bytes.push(..."NETSCAPE2.0".split("").map((c) => c.charCodeAt(0)));
    bytes.push(0x03, 0x01, options.loop & 0xff, (options.loop >> 8) & 0xff, 0x00);
  }

  for (const frame of frames) {
    const disposal = frame.disposal ?? 0;
    const transparent = frame.transparentIndex;
    bytes.push(0x21, 0xf9, 0x04);
    bytes.push((disposal << 2) | (transparent === undefined ? 0 : 1));
    const delay = frame.delayCs ?? 10;
    bytes.push(delay & 0xff, (delay >> 8) & 0xff);
    bytes.push(transparent === undefined ? 0 : transparent);
    bytes.push(0x00);

    bytes.push(0x2c);
    bytes.push(frame.x & 0xff, frame.x >> 8, frame.y & 0xff, frame.y >> 8);
    bytes.push(frame.w & 0xff, frame.w >> 8, frame.h & 0xff, frame.h >> 8);
    bytes.push(0x00); // no local table, not interlaced
    bytes.push(minCodeSize);

    const data = lzwEncode(frame.indices, minCodeSize);
    for (let offset = 0; offset < data.length; offset += 255) {
      const chunk = data.slice(offset, offset + 255);
      bytes.push(chunk.length, ...chunk);
    }
    bytes.push(0x00);
  }

  bytes.push(0x3b);
  return new Uint8Array(bytes);
}

/** Pixel [r,g,b,a] at (x, y) of a decoded frame. */
function pixelOf(frame: { width: number; data: Uint8ClampedArray }, x: number, y: number): number[] {
  const i = (y * frame.width + x) * 4;
  return Array.from(frame.data.subarray(i, i + 4));
}

const RED = [255, 0, 0];
const BLUE = [0, 0, 255];
const GREEN = [0, 200, 0];
const PALETTE = [RED, BLUE, GREEN, [255, 255, 255]];

/** A 4x4 frame of a single palette index. */
function solid(index: number): number[] {
  return new Array<number>(16).fill(index);
}

describe("decodeGif disposal methods", () => {
  it("disposal 2 clears only its own rectangle", () => {
    // f0 all red (disposal 1) -> f1 top-left 2x2 blue (disposal 2) -> f2 bottom-right 2x2 green.
    const gif = buildGifFixture({
      width: 4,
      height: 4,
      palette: PALETTE,
      frames: [
        { x: 0, y: 0, w: 4, h: 4, indices: solid(0), disposal: 1 },
        { x: 0, y: 0, w: 2, h: 2, indices: new Array<number>(4).fill(1), disposal: 2 },
        { x: 2, y: 2, w: 2, h: 2, indices: new Array<number>(4).fill(2), disposal: 0 },
      ],
    });
    const decoded = ok(decodeGif(gif));
    expect(decoded.frames).toHaveLength(3);

    // After f1 is disposed of, only its 2x2 block becomes transparent.
    expect(pixelOf(decoded.frames[1], 0, 0)).toEqual([0, 0, 255, 255]);
    // f2: the green block is painted, and everything outside it is still red —
    // the old code cleared the whole canvas and left these transparent.
    expect(pixelOf(decoded.frames[2], 3, 0)).toEqual([255, 0, 0, 255]);
    expect(pixelOf(decoded.frames[2], 0, 3)).toEqual([255, 0, 0, 255]);
    expect(pixelOf(decoded.frames[2], 2, 2)).toEqual([0, 200, 0, 255]);
  });

  it("disposal 3 restores the canvas from before the frame was drawn", () => {
    const gif = buildGifFixture({
      width: 4,
      height: 4,
      palette: PALETTE,
      frames: [
        { x: 0, y: 0, w: 4, h: 4, indices: solid(0), disposal: 1 },
        { x: 0, y: 0, w: 2, h: 2, indices: new Array<number>(4).fill(1), disposal: 3 },
        { x: 2, y: 2, w: 2, h: 2, indices: new Array<number>(4).fill(2), disposal: 0 },
      ],
    });
    const decoded = ok(decodeGif(gif));
    // Everything except the green block is back to red: the blue block was
    // undone and the canvas was not cleared.
    expect(pixelOf(decoded.frames[2], 0, 0)).toEqual([255, 0, 0, 255]);
    expect(pixelOf(decoded.frames[2], 0, 3)).toEqual([255, 0, 0, 255]);
    expect(pixelOf(decoded.frames[2], 3, 0)).toEqual([255, 0, 0, 255]);
    expect(pixelOf(decoded.frames[2], 2, 2)).toEqual([0, 200, 0, 255]);
  });

  it("disposal 0 and 1 both keep the previous picture", () => {
    const gif = buildGifFixture({
      width: 4,
      height: 4,
      palette: PALETTE,
      frames: [
        { x: 0, y: 0, w: 4, h: 4, indices: solid(0), disposal: 0 },
        { x: 0, y: 0, w: 2, h: 2, indices: new Array<number>(4).fill(1), disposal: 1 },
        { x: 2, y: 2, w: 2, h: 2, indices: new Array<number>(4).fill(2), disposal: 0 },
      ],
    });
    const decoded = ok(decodeGif(gif));
    // The blue block survives because neither frame asked for it to be cleared.
    expect(pixelOf(decoded.frames[2], 0, 0)).toEqual([0, 0, 255, 255]);
    expect(pixelOf(decoded.frames[2], 0, 3)).toEqual([255, 0, 0, 255]);
    expect(pixelOf(decoded.frames[2], 2, 2)).toEqual([0, 200, 0, 255]);
  });

  it("handles a transparent index inside a disposed frame", () => {
    const gif = buildGifFixture({
      width: 4,
      height: 4,
      palette: PALETTE,
      frames: [
        { x: 0, y: 0, w: 4, h: 4, indices: solid(0), disposal: 1 },
        // 2x2 frame where one pixel is transparent (index 3 never drawn).
        { x: 0, y: 0, w: 2, h: 2, indices: [1, 3, 3, 1], disposal: 2, transparentIndex: 3 },
        { x: 2, y: 2, w: 2, h: 2, indices: new Array<number>(4).fill(2), disposal: 0 },
      ],
    });
    const decoded = ok(decodeGif(gif));
    expect(pixelOf(decoded.frames[1], 0, 0)).toEqual([0, 0, 255, 255]);
    expect(pixelOf(decoded.frames[1], 1, 0)).toEqual([255, 0, 0, 255]); // transparent pixel: red shows through
    // f1 asked for disposal 2, so its 2x2 rectangle — and only that — is cleared.
    expect(pixelOf(decoded.frames[2], 0, 0)).toEqual([0, 0, 0, 0]);
    expect(pixelOf(decoded.frames[2], 0, 3)).toEqual([255, 0, 0, 255]);
  });

  it("survives a Gif to APNG round trip with the same pixels", async () => {
    const gif = buildGifFixture({
      width: 4,
      height: 4,
      palette: PALETTE,
      frames: [
        { x: 0, y: 0, w: 4, h: 4, indices: solid(0), disposal: 1 },
        { x: 0, y: 0, w: 2, h: 2, indices: new Array<number>(4).fill(1), disposal: 2 },
        { x: 2, y: 2, w: 2, h: 2, indices: new Array<number>(4).fill(2), disposal: 0 },
      ],
    });
    const decoded = ok(decodeGif(gif));
    const encoded = ok(
      await encodeApng(
        decoded.frames.map((frame) => ({
          width: frame.width,
          height: frame.height,
          data: frame.data,
          delayMs: frame.delayMs,
        })),
        { loops: 0 }
      )
    );
    const again = ok(await decodePngOrApng(encoded.bytes));
    expect(again.frames).toHaveLength(decoded.frames.length);
    again.frames.forEach((frame, index) => {
      expect(Array.from(frame.data)).toEqual(Array.from(decoded.frames[index].data));
    });
    // And the pixel the disposal bug used to destroy is still red.
    expect(pixelOf(again.frames[2], 3, 0)).toEqual([255, 0, 0, 255]);
  });
});

describe("decodeGif", () => {
  /**
   * Hand-built 2x2 GIF: two frames, global palette, disposal 1, delay 10 cs.
   * LZW data is minimal: clear, literal 0, literal 1, EOI at 2-bit codes.
   */
  function buildGif(): Uint8Array {
    const bytes: number[] = [];
    // header + logical screen descriptor
    bytes.push(..."GIF89a".split("").map((c) => c.charCodeAt(0)));
    bytes.push(2, 0, 2, 0); // 2 x 2
    bytes.push(0x80 | 0x00); // global colour table, 2 entries
    bytes.push(0, 0); // background, aspect
    // global colour table: index 0 = red, index 1 = blue
    bytes.push(255, 0, 0, 0, 0, 255);

    const pushFrame = (index: number) => {
      // graphics control extension
      bytes.push(0x21, 0xf9, 4, 0x04, 10, 0, 0, 0);
      // image descriptor 2x2 at 0,0, no local table, not interlaced
      bytes.push(0x2c, 0, 0, 0, 0, 2, 0, 2, 0, 0x00);
      // LZW: minimum code size 2 -> clear=4, eoi=5, initial code width 3
      bytes.push(2);
      // Codes: clear(4), idx(0/1), idx, idx, idx, eoi(5) — 5 codes of 3 bits each
      const codes = [4, index, index, index, index, 5];
      let bitBuffer = 0;
      let bitCount = 0;
      const data: number[] = [];
      for (const code of codes) {
        bitBuffer |= code << bitCount;
        bitCount += 3;
        while (bitCount >= 8) {
          data.push(bitBuffer & 0xff);
          bitBuffer >>= 8;
          bitCount -= 8;
        }
      }
      if (bitCount > 0) data.push(bitBuffer & 0xff);
      // sub-blocks: one block then terminator
      bytes.push(data.length, ...data, 0);
    };

    pushFrame(0);
    pushFrame(1);
    bytes.push(0x3b);
    return new Uint8Array(bytes);
  }

  it("decodes a two-frame GIF into full-canvas RGBA", () => {
    const gif = buildGif();
    const decoded = ok(decodeGif(gif));
    expect(decoded.width).toBe(2);
    expect(decoded.height).toBe(2);
    expect(decoded.frames).toHaveLength(2);
    // frame 1 is index 0 = red
    expect(Array.from(decoded.frames[0].data.subarray(0, 4))).toEqual([255, 0, 0, 255]);
    // frame 2 is index 1 = blue
    expect(Array.from(decoded.frames[1].data.subarray(0, 4))).toEqual([0, 0, 255, 255]);
    expect(decoded.frames[0].delayMs).toBe(100);
    expect(decoded.totalMs).toBe(200);
  });

  it("refuses a file with no GIF header", () => {
    const result = decodeGif(new Uint8Array([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13]));
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.issues[0].message).toContain("GIF header");
  });
});
