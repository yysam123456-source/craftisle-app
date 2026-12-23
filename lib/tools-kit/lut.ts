/**
 * 3D LUT (.cube) support: parse a colour cube, apply it to pixels.
 *
 * .cube is the format DaVinci Resolve, Photoshop and most NLEs read: a size
 * line, optional domain bounds, then size³ RGB triplets in 0..1. Trilinear
 * interpolation between the eight surrounding nodes is what the reference
 * implementations do, and what this does.
 */

export interface CubeLut {
  title: string;
  size: number;
  domainMin: [number, number, number];
  domainMax: [number, number, number];
  /** size³ × 3 floats, red varying fastest. */
  data: Float32Array;
}

export function isCube(text: string): boolean {
  return /^\s*(TITLE|LUT_3D_SIZE|LUT_1D_SIZE|DOMAIN_MIN)/im.test(text) && /LUT_(3D|1D)_SIZE/i.test(text);
}

/** Parse a .cube file. Throws with a readable message on bad data. */
export function parseCube(text: string): CubeLut {
  let title = "Untitled";
  let size = 0;
  const domainMin: [number, number, number] = [0, 0, 0];
  const domainMax: [number, number, number] = [1, 1, 1];
  const values: number[] = [];

  for (const rawLine of text.split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line || line.startsWith("#")) continue;
    const upper = line.toUpperCase();
    if (upper.startsWith("TITLE")) {
      const match = /"([^"]*)"/.exec(line);
      title = match ? match[1] : line.replace(/^TITLE\s*/i, "").trim();
      continue;
    }
    if (upper.startsWith("LUT_1D_SIZE")) {
      throw new Error("This is a 1D LUT. Load a 3D .cube (LUT_3D_SIZE) instead.");
    }
    if (upper.startsWith("LUT_3D_SIZE")) {
      size = Number(line.split(/\s+/)[1]);
      continue;
    }
    if (upper.startsWith("DOMAIN_MIN")) {
      const parts = line.split(/\s+/).slice(1).map(Number);
      domainMin.splice(0, 3, parts[0] ?? 0, parts[1] ?? 0, parts[2] ?? 0);
      continue;
    }
    if (upper.startsWith("DOMAIN_MAX")) {
      const parts = line.split(/\s+/).slice(1).map(Number);
      domainMax.splice(0, 3, parts[0] ?? 1, parts[1] ?? 1, parts[2] ?? 1);
      continue;
    }
    const parts = line.split(/\s+/).map(Number);
    if (parts.length >= 3 && parts.every((value) => Number.isFinite(value))) {
      values.push(parts[0], parts[1], parts[2]);
    }
  }

  if (!Number.isInteger(size) || size < 2 || size > 128) {
    throw new Error("Missing or invalid LUT_3D_SIZE (expected an integer from 2 to 128).");
  }
  const expected = size * size * size * 3;
  if (values.length < expected) {
    throw new Error(`The table has ${values.length / 3} entries; a ${size}³ LUT needs ${expected / 3}.`);
  }
  return { title, size, domainMin, domainMax, data: new Float32Array(values.slice(0, expected)) };
}

/** Index of a node in the flat table. Red varies fastest, as .cube specifies. */
export function nodeIndex(size: number, r: number, g: number, b: number): number {
  return ((b * size + g) * size + r) * 3;
}

function clamp01(value: number): number {
  return value < 0 ? 0 : value > 1 ? 1 : value;
}

/** Trilinear sample of the LUT at an RGB triple in 0..1. */
export function sampleLut(lut: CubeLut, r: number, g: number, b: number): [number, number, number] {
  const size = lut.size;
  const last = size - 1;
  const fr = clamp01(r) * last;
  const fg = clamp01(g) * last;
  const fb = clamp01(b) * last;
  const r0 = Math.floor(fr);
  const g0 = Math.floor(fg);
  const b0 = Math.floor(fb);
  const r1 = Math.min(last, r0 + 1);
  const g1 = Math.min(last, g0 + 1);
  const b1 = Math.min(last, b0 + 1);
  const dr = fr - r0;
  const dg = fg - g0;
  const db = fb - b0;
  const out: [number, number, number] = [0, 0, 0];

  for (let channel = 0; channel < 3; channel += 1) {
    const at = (ri: number, gi: number, bi: number) => lut.data[nodeIndex(size, ri, gi, bi) + channel] ?? 0;
    const c00 = at(r0, g0, b0) * (1 - dr) + at(r1, g0, b0) * dr;
    const c10 = at(r0, g1, b0) * (1 - dr) + at(r1, g1, b0) * dr;
    const c01 = at(r0, g0, b1) * (1 - dr) + at(r1, g0, b1) * dr;
    const c11 = at(r0, g1, b1) * (1 - dr) + at(r1, g1, b1) * dr;
    const c0 = c00 * (1 - dg) + c10 * dg;
    const c1 = c01 * (1 - dg) + c11 * dg;
    out[channel] = c0 * (1 - db) + c1 * db;
  }
  return out;
}

/**
 * Apply the LUT to an RGBA buffer in place (alpha untouched). `strength` mixes
 * the original and the graded colour, 0..1.
 */
export function applyLutToRgba(data: Uint8ClampedArray, lut: CubeLut, strength = 1): void {
  const amount = clamp01(strength);
  for (let i = 0; i < data.length; i += 4) {
    const r = data[i] / 255;
    const g = data[i + 1] / 255;
    const b = data[i + 2] / 255;
    const [nr, ng, nb] = sampleLut(lut, r, g, b);
    data[i] = Math.round((r + (nr - r) * amount) * 255);
    data[i + 1] = Math.round((g + (ng - g) * amount) * 255);
    data[i + 2] = Math.round((b + (nb - b) * amount) * 255);
  }
}

/** Build an identity LUT of a given size — handy for checking a pipeline. */
export function identityCube(size = 2): string {
  const lines = ["TITLE \"Identity\"", `LUT_3D_SIZE ${size}`];
  const step = 1 / (size - 1);
  for (let b = 0; b < size; b += 1) {
    for (let g = 0; g < size; g += 1) {
      for (let r = 0; r < size; r += 1) {
        lines.push(`${(r * step).toFixed(6)} ${(g * step).toFixed(6)} ${(b * step).toFixed(6)}`);
      }
    }
  }
  return lines.join("\n");
}

/** Contrast/saturation style preview used by the UI as a fallback look. */
export function describeCube(lut: CubeLut): string {
  return `${lut.title} · ${lut.size}³ (${lut.size ** 3} nodes) · domain ${lut.domainMin.join("–")} to ${lut.domainMax.join("–")}`;
}
