/**
 * Pure pixel operators. No DOM, no canvas: every function takes a `Bitmap`
 * (`{width, height, data: Uint8ClampedArray}` in RGBA order) and returns one,
 * which is what makes them unit-testable in a node environment.
 *
 * Honesty notes that the pages repeat:
 *  - `sharpen` is a 3x3 convolution, not an AI upscaler and not a deconvolution.
 *  - `colorBlindMatrix` is Machado (2009) approximation, not a diagnosis.
 *  - `replaceColor` is a global replace, not a connected-region wand.
 *  - Only `fillRect` (a solid fill) is safe for redaction — blur and pixelate
 *    can be partially reversed.
 */

import { fail, ok, type ToolOutcome } from "./types";
import { solveLinearSystem } from "./math-linear";
import type { Bitmap } from "./png-apng";

export type { Bitmap } from "./png-apng";

export interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface Rgb {
  r: number;
  g: number;
  b: number;
}

function clamp01(value: number): number {
  return value < 0 ? 0 : value > 1 ? 1 : value;
}

function clampByte(value: number): number {
  return value < 0 ? 0 : value > 255 ? 255 : Math.round(value);
}

/** Copy a bitmap so the caller's buffer is never mutated. */
export function cloneBitmap(bmp: Bitmap): Bitmap {
  return { width: bmp.width, height: bmp.height, data: new Uint8ClampedArray(bmp.data) };
}

// ---------------------------------------------------------------------------
// Sharpen
// ---------------------------------------------------------------------------

/**
 * Unsharp 3x3 convolution: centre 1 + 4k, neighbours -k (k = amount / 100).
 * Edges clamp to the border pixel. amount = 0 returns an exact copy.
 */
export function sharpen(bmp: Bitmap, amount: number): Bitmap {
  const k = Math.max(0, Math.min(2.5, amount / 100));
  const out = cloneBitmap(bmp);
  if (k === 0) return out;

  const { width, height, data } = bmp;
  const centre = 1 + 4 * k;

  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      const i = (y * width + x) * 4;
      for (let c = 0; c < 3; c += 1) {
        const at = (px: number, py: number) => {
          const cx = px < 0 ? 0 : px >= width ? width - 1 : px;
          const cy = py < 0 ? 0 : py >= height ? height - 1 : py;
          return data[(cy * width + cx) * 4 + c];
        };
        const value =
          centre * at(x, y) -
          k * (at(x - 1, y) + at(x + 1, y) + at(x, y - 1) + at(x, y + 1));
        out.data[i + c] = clampByte(value);
      }
    }
  }
  return out;
}

// ---------------------------------------------------------------------------
// Colour matrices (colour blindness simulation)
// ---------------------------------------------------------------------------

export type ColorBlindType = "protan" | "deutan" | "tritan";

/** Machado, Oliveira & Fernandes (2009) matrices at severity 1.0. */
export const COLOR_BLIND_MATRICES: Record<ColorBlindType, number[][]> = {
  protan: [
    [0.152286, 1.052583, -0.204868],
    [0.114503, 0.786281, 0.099216],
    [-0.003882, -0.048116, 1.051998],
  ],
  deutan: [
    [0.367322, 0.860646, -0.227968],
    [0.280085, 0.672501, 0.047413],
    [-0.01182, 0.04294, 0.968881],
  ],
  tritan: [
    [1.255528, -0.076749, -0.178779],
    [-0.078411, 0.930809, 0.147602],
    [0.004733, 0.691367, 0.3039],
  ],
};

/**
 * Interpolate between the identity and the full matrix: M(s) = I + s(M - I).
 * Severity 0 therefore gives an exact identity, which the tests assert.
 */
export function colorBlindMatrix(type: ColorBlindType, severity: number): number[][] {
  const s = clamp01(severity);
  const m = COLOR_BLIND_MATRICES[type];

  // The two endpoints are returned verbatim rather than interpolated, so
  // severity 1 reproduces the published matrix to the last digit and severity 0
  // is an exact identity (interpolating at s = 1 gives 0.3673219999999999).
  if (s === 1) return m.map((row) => [...row]);
  if (s === 0) {
    return [
      [1, 0, 0],
      [0, 1, 0],
      [0, 0, 1],
    ];
  }

  return m.map((row, i) => row.map((value, j) => (i === j ? 1 + s * (value - 1) : s * value)));
}

/** Apply a 3x3 colour matrix to every pixel, keeping alpha. */
export function applyMatrix(bmp: Bitmap, matrix: number[][]): Bitmap {
  const out = cloneBitmap(bmp);
  const { data } = bmp;
  for (let i = 0; i < data.length; i += 4) {
    const r = data[i];
    const g = data[i + 1];
    const b = data[i + 2];
    out.data[i] = clampByte(matrix[0][0] * r + matrix[0][1] * g + matrix[0][2] * b);
    out.data[i + 1] = clampByte(matrix[1][0] * r + matrix[1][1] * g + matrix[1][2] * b);
    out.data[i + 2] = clampByte(matrix[2][0] * r + matrix[2][1] * g + matrix[2][2] * b);
  }
  return out;
}

// ---------------------------------------------------------------------------
// Colour replacement
// ---------------------------------------------------------------------------

export interface ReplaceOptions {
  from: Rgb;
  /** null turns matching pixels transparent. */
  to: Rgb | null;
  /** Euclidean RGB distance, 0-255. */
  tolerance: number;
  /** Pixels at or below this alpha are left alone. Default 0. */
  alphaFloor?: number;
}

/** Replace every pixel within `tolerance` of `from` (global, not a wand). */
export function replaceColor(bmp: Bitmap, options: ReplaceOptions): Bitmap {
  const out = cloneBitmap(bmp);
  const { from, to, tolerance } = options;
  const floor = options.alphaFloor ?? 0;
  const limit = tolerance * tolerance;

  for (let i = 0; i < bmp.data.length; i += 4) {
    if (bmp.data[i + 3] <= floor) continue;
    const dr = bmp.data[i] - from.r;
    const dg = bmp.data[i + 1] - from.g;
    const db = bmp.data[i + 2] - from.b;
    if (dr * dr + dg * dg + db * db > limit) continue;
    if (to === null) {
      out.data[i + 3] = 0;
    } else {
      out.data[i] = to.r;
      out.data[i + 1] = to.g;
      out.data[i + 2] = to.b;
    }
  }
  return out;
}

// ---------------------------------------------------------------------------
// Rectangle tools
// ---------------------------------------------------------------------------

/** Clamp a rect to the bitmap and return integer bounds. */
export function normalizeRect(bmp: Bitmap, rect: Rect): Rect {
  const x = Math.max(0, Math.min(bmp.width, Math.round(rect.x)));
  const y = Math.max(0, Math.min(bmp.height, Math.round(rect.y)));
  const w = Math.max(0, Math.min(bmp.width - x, Math.round(rect.w)));
  const h = Math.max(0, Math.min(bmp.height - y, Math.round(rect.h)));
  return { x, y, w, h };
}

/** Solid fill — the only redaction method that cannot be reversed. */
export function fillRect(bmp: Bitmap, rect: Rect, color: Rgb | null): Bitmap {
  const out = cloneBitmap(bmp);
  const r = normalizeRect(bmp, rect);
  for (let y = r.y; y < r.y + r.h; y += 1) {
    for (let x = r.x; x < r.x + r.w; x += 1) {
      const i = (y * bmp.width + x) * 4;
      if (color === null) {
        out.data[i + 3] = 0;
      } else {
        out.data[i] = color.r;
        out.data[i + 1] = color.g;
        out.data[i + 2] = color.b;
        out.data[i + 3] = 255;
      }
    }
  }
  return out;
}

/** Replace each block with its average colour. */
export function pixelateRect(bmp: Bitmap, rect: Rect, block = 12): Bitmap {
  const out = cloneBitmap(bmp);
  const r = normalizeRect(bmp, rect);
  const size = Math.max(1, Math.round(block));

  for (let by = r.y; by < r.y + r.h; by += size) {
    for (let bx = r.x; bx < r.x + r.w; bx += size) {
      const maxY = Math.min(r.y + r.h, by + size);
      const maxX = Math.min(r.x + r.w, bx + size);
      let rs = 0;
      let gs = 0;
      let bs = 0;
      let as = 0;
      let count = 0;
      for (let y = by; y < maxY; y += 1) {
        for (let x = bx; x < maxX; x += 1) {
          const i = (y * bmp.width + x) * 4;
          rs += bmp.data[i];
          gs += bmp.data[i + 1];
          bs += bmp.data[i + 2];
          as += bmp.data[i + 3];
          count += 1;
        }
      }
      if (count === 0) continue;
      for (let y = by; y < maxY; y += 1) {
        for (let x = bx; x < maxX; x += 1) {
          const i = (y * bmp.width + x) * 4;
          out.data[i] = clampByte(rs / count);
          out.data[i + 1] = clampByte(gs / count);
          out.data[i + 2] = clampByte(bs / count);
          out.data[i + 3] = clampByte(as / count);
        }
      }
    }
  }
  return out;
}

/** Two-pass box blur inside the rect (a cheap approximation of a gaussian). */
export function blurRect(bmp: Bitmap, rect: Rect, radius = 8): Bitmap {
  const r = normalizeRect(bmp, rect);
  const size = Math.max(1, Math.round(radius));
  let working = cloneBitmap(bmp);

  for (let pass = 0; pass < 2; pass += 1) {
    const next = cloneBitmap(working);
    const horizontal = pass === 0;
    for (let y = r.y; y < r.y + r.h; y += 1) {
      for (let x = r.x; x < r.x + r.w; x += 1) {
        let rs = 0;
        let gs = 0;
        let bs = 0;
        let as = 0;
        let count = 0;
        for (let k = -size; k <= size; k += 1) {
          const px = horizontal ? x + k : x;
          const py = horizontal ? y : y + k;
          if (px < r.x || px >= r.x + r.w || py < r.y || py >= r.y + r.h) continue;
          const i = (py * working.width + px) * 4;
          rs += working.data[i];
          gs += working.data[i + 1];
          bs += working.data[i + 2];
          as += working.data[i + 3];
          count += 1;
        }
        if (count === 0) continue;
        const i = (y * working.width + x) * 4;
        next.data[i] = clampByte(rs / count);
        next.data[i + 1] = clampByte(gs / count);
        next.data[i + 2] = clampByte(bs / count);
        next.data[i + 3] = clampByte(as / count);
      }
    }
    working = next;
  }
  return working;
}

// ---------------------------------------------------------------------------
// Circle mask
// ---------------------------------------------------------------------------

/** Zero the alpha of every pixel outside the circle (anti-aliased edge). */
export function circleMask(bmp: Bitmap, cx: number, cy: number, radius: number): Bitmap {
  const out = cloneBitmap(bmp);
  for (let y = 0; y < bmp.height; y += 1) {
    for (let x = 0; x < bmp.width; x += 1) {
      const distance = Math.hypot(x + 0.5 - cx, y + 0.5 - cy);
      const coverage = Math.max(0, Math.min(1, radius + 0.5 - distance));
      const i = (y * bmp.width + x) * 4;
      out.data[i + 3] = clampByte(bmp.data[i + 3] * coverage);
    }
  }
  return out;
}

// ---------------------------------------------------------------------------
// Perspective
// ---------------------------------------------------------------------------

export interface Point {
  x: number;
  y: number;
}

/**
 * Warp a quadrilateral to a rectangle.
 *
 * `corners` are the source positions of the output's top-left, top-right,
 * bottom-right and bottom-left. The homography is solved in the direction
 * OUTPUT → SOURCE so every output pixel is reverse-sampled with bilinear
 * interpolation — sampling forwards would leave holes.
 */
export function perspectiveWarp(
  bmp: Bitmap,
  corners: Point[],
  outWidth: number,
  outHeight: number
): ToolOutcome<Bitmap> {
  if (corners.length !== 4) return fail("Exactly four corners are required.");
  if (outWidth < 1 || outHeight < 1) return fail("The output size must be at least 1 x 1 pixel.");

  const width = Math.round(outWidth);
  const height = Math.round(outHeight);
  const dest: Point[] = [
    { x: 0, y: 0 },
    { x: width, y: 0 },
    { x: width, y: height },
    { x: 0, y: height },
  ];

  // Unknowns: a, b, c, d, e, f, g, h for  x = (au+bv+c)/(gu+hv+1).
  const rows: number[][] = [];
  for (let i = 0; i < 4; i += 1) {
    const { x: u, y: v } = dest[i];
    const { x, y } = corners[i];
    rows.push([u, v, 1, 0, 0, 0, -u * x, -v * x, x]);
    rows.push([0, 0, 0, u, v, 1, -u * y, -v * y, y]);
  }

  const solved = solveLinearSystem(rows);
  if (!solved.ok) return fail(solved.issues[0].message);
  if (solved.value.status !== "unique" || !solved.value.solution) {
    return fail("These four corners do not describe a usable quadrilateral — try moving them apart.");
  }
  const [a, b, c, d, e, f, g, h] = solved.value.solution;

  const out: Bitmap = { width, height, data: new Uint8ClampedArray(width * height * 4) };
  const { data, width: sw, height: sh } = bmp;

  const sample = (x: number, y: number, channel: number): number => {
    const cx = Math.max(0, Math.min(sw - 1, x));
    const cy = Math.max(0, Math.min(sh - 1, y));
    return data[(cy * sw + cx) * 4 + channel];
  };

  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      const denominator = g * x + h * y + 1;
      const sx = denominator === 0 ? 0 : (a * x + b * y + c) / denominator;
      const sy = denominator === 0 ? 0 : (d * x + e * y + f) / denominator;
      const x0 = Math.floor(sx);
      const y0 = Math.floor(sy);
      const fx = sx - x0;
      const fy = sy - y0;
      const o = (y * width + x) * 4;

      if (sx < -1 || sy < -1 || sx > sw || sy > sh) {
        out.data[o + 3] = 0;
        continue;
      }

      for (let channel = 0; channel < 4; channel += 1) {
        const p00 = sample(x0, y0, channel);
        const p10 = sample(x0 + 1, y0, channel);
        const p01 = sample(x0, y0 + 1, channel);
        const p11 = sample(x0 + 1, y0 + 1, channel);
        const top = p00 + (p10 - p00) * fx;
        const bottom = p01 + (p11 - p01) * fx;
        out.data[o + channel] = clampByte(top + (bottom - top) * fy);
      }
    }
  }

  return ok(out);
}

// ---------------------------------------------------------------------------
// Perceptual hash
// ---------------------------------------------------------------------------

function luminance(data: Uint8ClampedArray, index: number): number {
  return 0.299 * data[index] + 0.587 * data[index + 1] + 0.114 * data[index + 2];
}

/** Area-averaged greyscale downsample to `w` x `h`. */
export function downsampleGray(bmp: Bitmap, w: number, h: number): Float64Array {
  const out = new Float64Array(w * h);
  const { width, height, data } = bmp;
  for (let y = 0; y < h; y += 1) {
    for (let x = 0; x < w; x += 1) {
      const x0 = Math.floor((x * width) / w);
      const x1 = Math.max(x0 + 1, Math.floor(((x + 1) * width) / w));
      const y0 = Math.floor((y * height) / h);
      const y1 = Math.max(y0 + 1, Math.floor(((y + 1) * height) / h));
      let sum = 0;
      let count = 0;
      for (let yy = y0; yy < y1 && yy < height; yy += 1) {
        for (let xx = x0; xx < x1 && xx < width; xx += 1) {
          sum += luminance(data, (yy * width + xx) * 4);
          count += 1;
        }
      }
      out[y * w + x] = count === 0 ? 0 : sum / count;
    }
  }
  return out;
}

/** 64-bit difference hash as 16 hex characters (9x8 greyscale, horizontal compare). */
export function dHash(bmp: Bitmap): string {
  const gray = downsampleGray(bmp, 9, 8);
  let bits = "";
  for (let y = 0; y < 8; y += 1) {
    for (let x = 0; x < 8; x += 1) {
      bits += gray[y * 9 + x] > gray[y * 9 + x + 1] ? "1" : "0";
    }
  }
  let hex = "";
  for (let i = 0; i < 64; i += 4) hex += parseInt(bits.slice(i, i + 4), 2).toString(16);
  return hex;
}

/** Hamming distance between two equal-length hex hashes. */
export function hamming(a: string, b: string): number {
  if (a.length !== b.length) return Number.POSITIVE_INFINITY;
  let distance = 0;
  for (let i = 0; i < a.length; i += 1) {
    let x = parseInt(a[i], 16) ^ parseInt(b[i], 16);
    while (x) {
      distance += x & 1;
      x >>= 1;
    }
  }
  return distance;
}

// ---------------------------------------------------------------------------
// Screenshot stitching
// ---------------------------------------------------------------------------

function rowHash(bmp: Bitmap, y: number): number {
  let hash = 0x811c9dc5;
  for (let x = 0; x < bmp.width; x += 4) {
    const i = (y * bmp.width + x) * 4;
    hash ^= bmp.data[i];
    hash = Math.imul(hash, 0x01000193);
    hash ^= bmp.data[i + 1];
    hash = Math.imul(hash, 0x01000193);
    hash ^= bmp.data[i + 2];
    hash = Math.imul(hash, 0x01000193);
  }
  return hash >>> 0;
}

/**
 * Guess how many rows the bottom image repeats from the end of the top one.
 * Returns 0 when nothing convincing is found. Requires equal widths.
 */
export function findVerticalOverlap(
  top: Bitmap,
  bottom: Bitmap,
  maxRows: number,
  tolerance = 0.02
): ToolOutcome<number> {
  if (top.width !== bottom.width) {
    return fail("Both screenshots must have the same width to stitch them.");
  }
  const limit = Math.max(1, Math.min(Math.round(maxRows), Math.min(top.height, bottom.height)));

  let best = 0;
  for (let k = limit; k >= 8; k -= 1) {
    let equal = 0;
    for (let row = 0; row < k; row += 1) {
      const topRow = top.height - k + row;
      if (rowHash(top, topRow) === rowHash(bottom, row)) equal += 1;
    }
    if (equal / k >= 1 - tolerance) {
      best = k;
      break;
    }
  }
  return ok(best);
}

// ---------------------------------------------------------------------------
// ASCII art
// ---------------------------------------------------------------------------

export const ASCII_RAMPS = {
  "10": " .:-=+*#%@",
  "70":
    " .'`^\",:;Il!i><~+_-?][}{1)(|\\/tfjrxnuvczXYUJCLQ0OZmwqpdbkhao*#MW&8%B@$",
  blocks: " ░▒▓█",
} as const;

export type AsciiRamp = keyof typeof ASCII_RAMPS;

export interface AsciiOptions {
  /** Output width in characters (height follows the aspect ratio x 0.5). */
  width: number;
  ramp?: AsciiRamp;
  invert?: boolean;
  /** Ramp index used for fully transparent pixels. Default " ". */
  background?: string;
}

/** Luminance-mapped ASCII art. Colour ANSI output is not supported. */
export function asciiFromBitmap(bmp: Bitmap, options: AsciiOptions): string {
  const ramp = ASCII_RAMPS[options.ramp ?? "10"];
  const width = Math.max(8, Math.min(400, Math.round(options.width)));
  const ratio = bmp.height / bmp.width;
  const height = Math.max(1, Math.round(width * ratio * 0.5));
  const gray = downsampleGray(bmp, width, height);

  const lines: string[] = [];
  for (let y = 0; y < height; y += 1) {
    let line = "";
    for (let x = 0; x < width; x += 1) {
      let value = gray[y * width + x] / 255;
      if (options.invert) value = 1 - value;
      const index = Math.max(0, Math.min(ramp.length - 1, Math.round(value * (ramp.length - 1))));
      line += ramp[index];
    }
    // Trailing spaces are kept on purpose: the output width then always equals
    // the width the user asked for, which is what makes the block line up.
    lines.push(line);
  }
  return lines.join("\n");
}

/** Small helper used by the quote maker to pick readable ink for a background. */
export function isDarkColor(color: Rgb): boolean {
  const luminanceValue = (0.299 * color.r + 0.587 * color.g + 0.114 * color.b) / 255;
  return luminanceValue < 0.55;
}
