/** Optics and pixel measurements: depth of field, image histograms, protractor angles. */

export type DofInput = {
  /** Focal length in millimetres. */
  focal: number;
  /** f-number, e.g. 2.8. */
  aperture: number;
  /** Focus distance in metres. */
  distance: number;
  /** Circle of confusion in millimetres; 0.03 for full frame. */
  coc?: number;
};

export type DofResult = {
  hyperfocal: number;
  near: number;
  far: number;
  total: number;
  /** True when the far limit runs past infinity. */
  toInfinity: boolean;
  magnification: number;
};

/** Depth of field in metres from the thin-lens formulas, with the circle of confusion given in millimetres. */
export function depthOfField({ focal, aperture, distance, coc = 0.03 }: DofInput): DofResult | null {
  if (focal <= 0 || aperture <= 0 || distance <= 0 || coc <= 0) return null;
  const millimetres = distance * 1000;
  const hyperfocalMm = (focal * focal) / (aperture * coc) + focal;
  const nearMm = (millimetres * (hyperfocalMm - focal)) / (hyperfocalMm + millimetres - 2 * focal);
  const farDenominator = hyperfocalMm - millimetres;
  const toInfinity = farDenominator <= 0;
  const farMm = toInfinity ? Number.POSITIVE_INFINITY : (millimetres * (hyperfocalMm - focal)) / farDenominator;
  const near = nearMm / 1000;
  const far = farMm / 1000;
  return {
    hyperfocal: hyperfocalMm / 1000,
    near,
    far,
    total: toInfinity ? Number.POSITIVE_INFINITY : far - near,
    toInfinity,
    magnification: focal / (millimetres - focal),
  };
}

export type Histogram = {
  red: number[];
  green: number[];
  blue: number[];
  luma: number[];
  pixels: number;
  meanLuma: number;
  clippedHighlights: number;
  clippedShadows: number;
};

/** 256-bin channel histograms from RGBA pixel data, with the share of blown and crushed pixels. */
export function histogramFromRgba(data: Uint8ClampedArray | number[], bins = 256): Histogram {
  const red = new Array<number>(bins).fill(0);
  const green = new Array<number>(bins).fill(0);
  const blue = new Array<number>(bins).fill(0);
  const luma = new Array<number>(bins).fill(0);
  const scale = bins / 256;
  let pixels = 0;
  let sumLuma = 0;
  let high = 0;
  let low = 0;
  const step = Math.max(1, Math.floor(bins / 256));
  void step;
  for (let index = 0; index + 3 < data.length; index += 4) {
    const r = data[index];
    const g = data[index + 1];
    const b = data[index + 2];
    const y = Math.round(0.2126 * r + 0.7152 * g + 0.0722 * b);
    red[Math.min(bins - 1, Math.floor(r * scale))] += 1;
    green[Math.min(bins - 1, Math.floor(g * scale))] += 1;
    blue[Math.min(bins - 1, Math.floor(b * scale))] += 1;
    luma[Math.min(bins - 1, Math.floor(y * scale))] += 1;
    pixels += 1;
    sumLuma += y;
    if (r >= 250 && g >= 250 && b >= 250) high += 1;
    if (r <= 4 && g <= 4 && b <= 4) low += 1;
  }
  return {
    red,
    green,
    blue,
    luma,
    pixels,
    meanLuma: pixels ? sumLuma / pixels : 0,
    clippedHighlights: pixels ? high / pixels : 0,
    clippedShadows: pixels ? low / pixels : 0,
  };
}

/** Histogram values as 0–100 percentages, which is what an SVG bar chart wants. */
export function histogramPercent(values: number[]): number[] {
  const peak = Math.max(1, ...values);
  return values.map((value) => (value / peak) * 100);
}

export type Point = { x: number; y: number };

/** Interior angle at the first point, in degrees, between the two arms. */
export function angleAtVertex(a: Point, b: Point, c: Point): number {
  const v1 = { x: b.x - a.x, y: b.y - a.y };
  const v2 = { x: c.x - a.x, y: c.y - a.y };
  const len1 = Math.hypot(v1.x, v1.y);
  const len2 = Math.hypot(v2.x, v2.y);
  if (len1 === 0 || len2 === 0) return 0;
  const cosine = Math.min(1, Math.max(-1, (v1.x * v2.x + v1.y * v2.y) / (len1 * len2)));
  return (Math.acos(cosine) * 180) / Math.PI;
}

/** Classify an angle the way a craft or drafting reference would. */
export function angleKind(degrees: number): string {
  if (degrees < 1) return "重合";
  if (degrees < 90) return "锐角";
  if (Math.abs(degrees - 90) < 0.5) return "直角";
  if (degrees < 180) return "钝角";
  return "平角";
}
