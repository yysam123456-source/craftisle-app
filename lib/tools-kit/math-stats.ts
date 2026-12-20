/**
 * Descriptive statistics and the few probability routines the B2 maths tools
 * need. No statistics library: everything here is arithmetic on plain arrays.
 *
 * Conventions that the page copy repeats (so users can check us against Excel):
 *  - Quantiles use linear interpolation on the sorted data, i.e. R type 7 —
 *    the same rule as Excel `QUARTILE.INC` and NumPy's default.
 *  - The normal CDF uses the Abramowitz & Stegun 7.1.26 erf approximation,
 *    which is accurate to about 1.5e-7. That is plenty for a p-value readout
 *    and it is stated in the FAQ rather than hidden.
 *  - Variance is the SAMPLE variance (n-1) unless you pass sample = false.
 */

import { fail, ok, type ToolOutcome } from "./types";

/** Parse a list of numbers (comma, whitespace or newline separated). */
export function parseNumbers(text: string): ToolOutcome<number[]> {
  const tokens = (text || "")
    .split(/[\s,;]+/)
    .map((token) => token.trim())
    .filter(Boolean);

  if (tokens.length === 0) {
    return fail("Enter at least one number.");
  }

  const out: number[] = [];
  for (const token of tokens) {
    const value = Number(token);
    if (!Number.isFinite(value)) {
      return fail(`"${token}" is not a number. Separate values with commas, spaces or new lines.`);
    }
    out.push(value);
  }
  return ok(out);
}

export function mean(xs: number[]): number {
  if (xs.length === 0) return Number.NaN;
  return xs.reduce((sum, value) => sum + value, 0) / xs.length;
}

/** Median of an already sorted array. */
export function median(sorted: number[]): number {
  return quantile(sorted, 0.5);
}

/** Quantile with linear interpolation (R type 7 / Excel QUARTILE.INC). */
export function quantile(sorted: number[], p: number): number {
  if (sorted.length === 0) return Number.NaN;
  if (sorted.length === 1) return sorted[0];
  const h = (sorted.length - 1) * Math.min(1, Math.max(0, p));
  const lo = Math.floor(h);
  const hi = Math.ceil(h);
  return sorted[lo] + (sorted[hi] - sorted[lo]) * (h - lo);
}

/** Variance. `sample` (default true) divides by n-1. */
export function variance(xs: number[], sample = true): number {
  if (xs.length === 0) return Number.NaN;
  if (sample && xs.length < 2) return Number.NaN;
  const m = mean(xs);
  const sum = xs.reduce((acc, value) => acc + (value - m) ** 2, 0);
  return sum / (sample ? xs.length - 1 : xs.length);
}

/** Standard deviation. `sample` (default true) divides by n-1. */
export function stdev(xs: number[], sample = true): number {
  const v = variance(xs, sample);
  return Number.isNaN(v) ? Number.NaN : Math.sqrt(v);
}

export interface BoxSummary {
  n: number;
  mean: number;
  sd: number;
  sampleSd: number;
  min: number;
  q1: number;
  median: number;
  q3: number;
  max: number;
  iqr: number;
  /** Tukey fences at 1.5 x IQR. */
  lowerFence: number;
  upperFence: number;
  /** Whisker ends: the furthest data points still inside the fences. */
  whiskerLow: number;
  whiskerHigh: number;
  outliers: number[];
  sorted: number[];
}

/** Five-number summary plus Tukey fences and outliers. */
export function summarize(xs: number[]): BoxSummary {
  const sorted = [...xs].sort((a, b) => a - b);
  const n = sorted.length;
  if (n === 0) {
    return {
      n: 0,
      mean: Number.NaN,
      sd: Number.NaN,
      sampleSd: Number.NaN,
      min: Number.NaN,
      q1: Number.NaN,
      median: Number.NaN,
      q3: Number.NaN,
      max: Number.NaN,
      iqr: Number.NaN,
      lowerFence: Number.NaN,
      upperFence: Number.NaN,
      whiskerLow: Number.NaN,
      whiskerHigh: Number.NaN,
      outliers: [],
      sorted: [],
    };
  }

  const q1 = quantile(sorted, 0.25);
  const q3 = quantile(sorted, 0.75);
  const iqr = q3 - q1;
  const lowerFence = q1 - 1.5 * iqr;
  const upperFence = q3 + 1.5 * iqr;

  const inside = sorted.filter((value) => value >= lowerFence && value <= upperFence);
  const outliers = sorted.filter((value) => value < lowerFence || value > upperFence);

  return {
    n,
    mean: mean(sorted),
    sd: stdev(sorted, false),
    sampleSd: stdev(sorted, true),
    min: sorted[0],
    q1,
    median: quantile(sorted, 0.5),
    q3,
    max: sorted[n - 1],
    iqr,
    lowerFence,
    upperFence,
    whiskerLow: inside.length > 0 ? inside[0] : q1,
    whiskerHigh: inside.length > 0 ? inside[inside.length - 1] : q3,
    outliers,
    sorted,
  };
}

export interface HistogramBin {
  lo: number;
  hi: number;
  count: number;
}

export interface HistogramBins {
  bins: HistogramBin[];
  min: number;
  max: number;
  binWidth: number;
  n: number;
}

/** Sturges' rule: ceil(log2(n) + 1). */
export function sturgesBins(n: number): number {
  if (n <= 1) return 1;
  return Math.max(1, Math.ceil(Math.log2(n) + 1));
}

/**
 * Group values into bins. Intervals are half-open [lo, hi) except the last
 * one, which includes max — otherwise the largest value would be dropped.
 */
export function histogramBins(xs: number[], binCount?: number): HistogramBins {
  const sorted = [...xs].sort((a, b) => a - b);
  const n = sorted.length;
  if (n === 0) {
    return { bins: [], min: 0, max: 0, binWidth: 0, n: 0 };
  }

  const min = sorted[0];
  const max = sorted[n - 1];
  const count = Math.max(1, Math.floor(binCount ?? sturgesBins(n)));

  if (min === max) {
    return {
      bins: [{ lo: min, hi: max, count: n }],
      min,
      max,
      binWidth: 0,
      n,
    };
  }

  const binWidth = (max - min) / count;
  const bins: HistogramBin[] = [];
  for (let i = 0; i < count; i += 1) {
    bins.push({ lo: min + i * binWidth, hi: min + (i + 1) * binWidth, count: 0 });
  }

  for (const value of sorted) {
    // Scale to a bin index, clamping the maximum into the last bin.
    const raw = (value - min) / binWidth;
    const index = raw >= count ? count - 1 : Math.floor(raw);
    bins[Math.max(0, Math.min(count - 1, index))].count += 1;
  }

  return { bins, min, max, binWidth, n };
}

/**
 * Percentile rank of a value inside a data set:
 * (count below + 0.5 x count equal) / n x 100.
 */
export function percentileRank(xs: number[], value: number): number {
  const n = xs.length;
  if (n === 0) return Number.NaN;
  let below = 0;
  let equal = 0;
  for (const item of xs) {
    if (item < value) below += 1;
    else if (item === value) equal += 1;
  }
  return ((below + 0.5 * equal) / n) * 100;
}

// ---------------------------------------------------------------------------
// Probability
// ---------------------------------------------------------------------------

/** Error function, Abramowitz & Stegun 7.1.26 (|error| <= 1.5e-7). */
export function erf(x: number): number {
  // The Abramowitz & Stegun coefficients leave a ~1e-9 residual at zero, so the
  // origin is pinned exactly — erf(0) = 0 and normalCdf(0) = 0.5 then hold.
  if (x === 0) return 0;
  const sign = x < 0 ? -1 : 1;
  const t = 1 / (1 + 0.3275911 * Math.abs(x));
  const y =
    1 -
    (((((1.061405429 * t - 1.453152027) * t + 1.421413741) * t - 0.284496736) * t + 0.254829592) *
      t) *
      Math.exp(-x * x);
  return sign * y;
}

/** Standard normal CDF, or a general normal CDF when mean/sd are given. */
export function normalCdf(x: number, m = 0, sd = 1): number {
  if (sd <= 0) return Number.NaN;
  return 0.5 * (1 + erf((x - m) / (sd * Math.SQRT2)));
}

/** Lanczos approximation of ln(Gamma(x)) — good to ~1e-10 for x > 0. */
export function logGamma(x: number): number {
  const coefficients = [
    76.18009172947146, -86.50532032941677, 24.01409824083091, -1.231739572450155,
    0.1208650973866179e-2, -0.5395239384953e-5,
  ];
  let y = x;
  let temp = x + 5.5;
  temp -= (x + 0.5) * Math.log(temp);
  let series = 1.000000000190015;
  for (const coefficient of coefficients) {
    y += 1;
    series += coefficient / y;
  }
  return -temp + Math.log((2.5066282746310005 * series) / x);
}

/** Binomial probability mass, computed in log space so n can be large. */
export function binomialPmf(n: number, k: number, p: number): number {
  if (!Number.isInteger(n) || !Number.isInteger(k)) return Number.NaN;
  if (k < 0 || k > n || p < 0 || p > 1) return 0;
  if (p === 0) return k === 0 ? 1 : 0;
  if (p === 1) return k === n ? 1 : 0;
  const logP =
    logGamma(n + 1) - logGamma(k + 1) - logGamma(n - k + 1) + k * Math.log(p) + (n - k) * Math.log(1 - p);
  return Math.exp(logP);
}

/** P(X <= k) for a binomial. Sums the smaller tail to avoid cancellation. */
export function binomialCdf(n: number, k: number, p: number): number {
  if (k < 0) return 0;
  if (k >= n) return 1;
  let sum = 0;
  for (let i = 0; i <= k; i += 1) sum += binomialPmf(n, i, p);
  return Math.min(1, sum);
}

/** Poisson probability mass, computed in log space. */
export function poissonPmf(lambda: number, k: number): number {
  if (!Number.isInteger(k) || k < 0) return 0;
  if (lambda <= 0) return k === 0 ? 1 : 0;
  const logP = -lambda + k * Math.log(lambda) - logGamma(k + 1);
  return Math.exp(logP);
}

/** P(X <= k) for a Poisson variable. */
export function poissonCdf(lambda: number, k: number): number {
  if (k < 0) return 0;
  let sum = 0;
  for (let i = 0; i <= k; i += 1) sum += poissonPmf(lambda, i);
  return Math.min(1, sum);
}

// ---------------------------------------------------------------------------
// Inference
// ---------------------------------------------------------------------------

/** Two-sided critical z for the confidence levels we offer. */
export function zCritical(confidence: number): number {
  const table: { level: number; z: number }[] = [
    { level: 0.8, z: 1.281552 },
    { level: 0.85, z: 1.439531 },
    { level: 0.9, z: 1.644854 },
    { level: 0.95, z: 1.959964 },
    { level: 0.98, z: 2.326348 },
    { level: 0.99, z: 2.575829 },
    { level: 0.995, z: 2.807034 },
    { level: 0.999, z: 3.290527 },
  ];
  let best = table[3];
  let bestDistance = Number.POSITIVE_INFINITY;
  for (const entry of table) {
    const distance = Math.abs(entry.level - confidence);
    if (distance < bestDistance) {
      bestDistance = distance;
      best = entry;
    }
  }
  return best.z;
}

export interface ZTestResult {
  pA: number;
  pB: number;
  /** Absolute difference pB - pA. */
  diff: number;
  pooled: number;
  se: number;
  z: number;
  pValue: number;
  /** Relative lift (pB - pA) / pA; NaN when pA is 0. */
  lift: number;
  ciLow: number;
  ciHigh: number;
  confidence: number;
  zCrit: number;
  significant: boolean;
}

export interface ZTestInput {
  aN: number;
  aConv: number;
  bN: number;
  bConv: number;
  /** Defaults to 0.95. */
  confidence?: number;
}

/**
 * Two-proportion z-test with a pooled standard error for the test statistic and
 * an unpooled one for the confidence interval (the usual convention).
 */
export function twoProportionZTest(input: ZTestInput): ToolOutcome<ZTestResult> {
  const { aN, aConv, bN, bConv } = input;
  const confidence = input.confidence ?? 0.95;

  if (![aN, aConv, bN, bConv].every((value) => Number.isFinite(value))) {
    return fail("Fill in visits and conversions for both variants with numbers.");
  }
  if (aN <= 0 || bN <= 0) return fail("Both variants need at least one visit.");
  if (aConv < 0 || bConv < 0) return fail("Conversions cannot be negative.");
  if (aConv > aN || bConv > bN) {
    return fail("Conversions cannot be higher than the number of visits for that variant.");
  }

  const pA = aConv / aN;
  const pB = bConv / bN;
  const diff = pB - pA;
  const pooled = (aConv + bConv) / (aN + bN);
  const sePooled = Math.sqrt(pooled * (1 - pooled) * (1 / aN + 1 / bN));

  if (sePooled === 0) {
    return fail(
      "Both variants have the same conversion rate (0% or 100%), so the z statistic is undefined. Run the test with more data."
    );
  }

  const z = diff / sePooled;
  const pValue = 2 * (1 - normalCdf(Math.abs(z)));
  const seUnpooled = Math.sqrt((pA * (1 - pA)) / aN + (pB * (1 - pB)) / bN);
  const zCrit = zCritical(confidence);

  return ok({
    pA,
    pB,
    diff,
    pooled,
    se: sePooled,
    z,
    pValue: Math.max(0, Math.min(1, pValue)),
    lift: pA === 0 ? Number.NaN : diff / pA,
    ciLow: diff - zCrit * seUnpooled,
    ciHigh: diff + zCrit * seUnpooled,
    confidence,
    zCrit,
    significant: Math.abs(z) >= zCrit,
  });
}

export interface RegressionResult {
  slope: number;
  intercept: number;
  r2: number;
  n: number;
  sse: number;
  sst: number;
  meanX: number;
  meanY: number;
}

/** Ordinary least squares for one independent variable. */
export function linearRegression(pairs: { x: number; y: number }[]): ToolOutcome<RegressionResult> {
  if (pairs.length < 2) {
    return fail("Add at least two (x, y) pairs to fit a line.");
  }
  const xs = pairs.map((pair) => pair.x);
  const ys = pairs.map((pair) => pair.y);
  const meanX = mean(xs);
  const meanY = mean(ys);

  let sxx = 0;
  let sxy = 0;
  for (const pair of pairs) {
    sxx += (pair.x - meanX) ** 2;
    sxy += (pair.x - meanX) * (pair.y - meanY);
  }

  if (sxx === 0) {
    return fail("All x values are equal, so there is no line to fit — a vertical line has no slope.");
  }

  const slope = sxy / sxx;
  const intercept = meanY - slope * meanX;

  let sse = 0;
  let sst = 0;
  for (const pair of pairs) {
    const predicted = slope * pair.x + intercept;
    sse += (pair.y - predicted) ** 2;
    sst += (pair.y - meanY) ** 2;
  }

  return ok({
    slope,
    intercept,
    r2: sst === 0 ? 1 : 1 - sse / sst,
    n: pairs.length,
    sse,
    sst,
    meanX,
    meanY,
  });
}

export interface SampleSizeResult {
  n: number;
  n0: number;
  z: number;
  margin: number;
  population: number | null;
  corrected: boolean;
  p: number;
}

/**
 * Sample size for a proportion (Cochran) with the finite-population
 * correction when a population size is supplied. p = 0.5 is the worst case.
 */
export function sampleSize(input: {
  confidence: number;
  marginPct: number;
  population?: number;
}): ToolOutcome<SampleSizeResult> {
  const { confidence, marginPct } = input;
  if (!Number.isFinite(confidence) || !Number.isFinite(marginPct)) {
    return fail("Pick a confidence level and enter a margin of error in percent.");
  }
  if (marginPct <= 0) return fail("The margin of error must be greater than 0%.");
  if (marginPct >= 100) return fail("The margin of error must be below 100%.");

  const z = zCritical(confidence);
  const margin = marginPct / 100;
  const p = 0.5;
  const n0 = (z * z * p * (1 - p)) / (margin * margin);

  const population =
    input.population !== undefined && Number.isFinite(input.population) && input.population > 0
      ? input.population
      : null;

  const corrected = population !== null;
  const n = corrected ? n0 / (1 + (n0 - 1) / (population as number)) : n0;

  return ok({
    n: Math.ceil(n),
    n0: Math.ceil(n0),
    z,
    margin: marginPct,
    population,
    corrected,
    p,
  });
}
