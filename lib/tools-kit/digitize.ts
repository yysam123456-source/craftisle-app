/**
 * Plot digitising maths: pixels in, numbers out. The component handles the
 * clicks, this module owns the calibration and the regression.
 */

export interface PixelPoint {
  x: number;
  y: number;
}

export interface DataPoint {
  x: number;
  y: number;
}

/** Two reference pixels on one axis with their known values. */
export interface AxisCalibration {
  p1: number;
  v1: number;
  p2: number;
  v2: number;
}

export interface Scale {
  toValue(pixel: number): number;
  toPixel(value: number): number;
}

/** Linear map between pixel positions and axis values; null if degenerate. */
export function makeScale(calibration: AxisCalibration): Scale | null {
  const { p1, v1, p2, v2 } = calibration;
  const dp = p2 - p1;
  if (!Number.isFinite(dp) || Math.abs(dp) < 1e-9) return null;
  const slope = (v2 - v1) / dp;
  return {
    toValue: (pixel: number) => v1 + (pixel - p1) * slope,
    toPixel: (value: number) => p1 + (value - v1) / slope,
  };
}

/** Same as makeScale, but built from two clicked points and two values. */
export function calibrateAxis(a: PixelPoint, b: PixelPoint, va: number, vb: number, axis: "x" | "y"): Scale | null {
  return makeScale({
    p1: axis === "x" ? a.x : a.y,
    v1: va,
    p2: axis === "x" ? b.x : b.y,
    v2: vb,
  });
}

/** Convert one clicked pixel into data coordinates. */
export function digitize(point: PixelPoint, xScale: Scale, yScale: Scale): DataPoint {
  return { x: xScale.toValue(point.x), y: yScale.toValue(point.y) };
}

export interface Fit {
  slope: number;
  intercept: number;
  r2: number;
}

/** Least-squares line through the digitised points; null when x has no spread. */
export function linearRegression(points: DataPoint[]): Fit | null {
  const n = points.length;
  if (n < 2) return null;
  const sumX = points.reduce((s, p) => s + p.x, 0);
  const sumY = points.reduce((s, p) => s + p.y, 0);
  const meanX = sumX / n;
  const meanY = sumY / n;
  let sxx = 0;
  let sxy = 0;
  let syy = 0;
  for (const p of points) {
    sxx += (p.x - meanX) ** 2;
    sxy += (p.x - meanX) * (p.y - meanY);
    syy += (p.y - meanY) ** 2;
  }
  if (sxx < 1e-12) return null;
  const slope = sxy / sxx;
  const intercept = meanY - slope * meanX;
  const r2 = syy < 1e-12 ? 1 : (sxy * sxy) / (sxx * syy);
  return { slope, intercept, r2 };
}

/** Round to a sensible number of significant digits for a CSV column. */
export function formatNumber(value: number, digits = 4): string {
  if (!Number.isFinite(value)) return "";
  if (value === 0) return "0";
  const magnitude = Math.abs(value);
  if (magnitude >= 1e6 || magnitude < 1e-4) return value.toExponential(3);
  const places = Math.max(0, digits - Math.floor(Math.log10(magnitude)) - 1);
  return value
    .toFixed(Math.min(8, places))
    .replace(/(\.\d*?)0+$/, "$1")
    .replace(/\.$/, "");
}

export function pointsToCsv(points: DataPoint[], headers: [string, string] = ["x", "y"], digits = 4): string {
  const lines = [headers.join(",")];
  for (const p of points) lines.push(`${formatNumber(p.x, digits)},${formatNumber(p.y, digits)}`);
  return lines.join("\n");
}

/** Sort by x, keeping the original order for ties. */
export function sortByX(points: DataPoint[]): DataPoint[] {
  return [...points].sort((a, b) => a.x - b.x);
}
