/**
 * Line up a video's audio against its picture by comparing two envelopes.
 *
 * Both series are cheap summaries — loudness per window and brightness per
 * frame — so a clap, a door or any hard cut becomes a spike in both, and the
 * lag that maximises their correlation is the sync offset.
 */

/** Root-mean-square loudness per window, in dBFS clamped at -80. */
export function audioEnvelope(samples: Float32Array, sampleRate: number, windowMs = 10): number[] {
  const windowSize = Math.max(1, Math.round((sampleRate * windowMs) / 1000));
  const out: number[] = [];
  for (let start = 0; start + windowSize <= samples.length; start += windowSize) {
    let sum = 0;
    for (let index = 0; index < windowSize; index += 1) {
      const value = samples[start + index];
      sum += value * value;
    }
    const rms = Math.sqrt(sum / windowSize);
    out.push(rms > 0 ? Math.max(-80, 20 * Math.log10(rms)) : -80);
  }
  return out;
}

/** Total brightness of an RGBA frame, 0–255 per pixel averaged over the frame. */
export function frameBrightness(rgba: Uint8ClampedArray | Uint8Array): number {
  const pixels = Math.floor(rgba.length / 4);
  if (!pixels) return 0;
  let sum = 0;
  for (let index = 0; index < pixels; index += 1) {
    const at = index * 4;
    sum += 0.2126 * rgba[at] + 0.7152 * rgba[at + 1] + 0.0722 * rgba[at + 2];
  }
  return sum / pixels;
}

/** Resample a series to a target length by averaging buckets. */
export function resample(series: number[], targetLength: number): number[] {
  if (!series.length || targetLength <= 0) return [];
  if (series.length === targetLength) return series.slice();
  const out: number[] = [];
  for (let index = 0; index < targetLength; index += 1) {
    const from = Math.floor((index * series.length) / targetLength);
    const to = Math.max(from + 1, Math.floor(((index + 1) * series.length) / targetLength));
    let sum = 0;
    let count = 0;
    for (let at = from; at < to && at < series.length; at += 1) {
      sum += series[at];
      count += 1;
    }
    out.push(count ? sum / count : 0);
  }
  return out;
}

export type SyncResult = {
  lagMs: number;
  /** Normalised correlation at the winning lag, -1 to 1. */
  score: number;
  /** Best score for each lag, useful for showing a curve. */
  curve: { lagMs: number; score: number }[];
};

function normalise(series: number[]): number[] {
  if (!series.length) return [];
  const mean = series.reduce((sum, value) => sum + value, 0) / series.length;
  const deviation = Math.sqrt(series.reduce((sum, value) => sum + (value - mean) ** 2, 0) / series.length) || 1;
  return series.map((value) => (value - mean) / deviation);
}

/**
 * Correlate picture against sound over ±maxLagMs.
 * A positive lag means the picture trails the sound by that much, so pulling
 * the video earlier by `lagMs` is the fix.
 */
export function findLag(audio: number[], video: number[], stepMs: number, maxLagMs: number): SyncResult {
  const length = Math.min(audio.length, video.length);
  const a = normalise(audio.slice(0, length));
  const b = normalise(video.slice(0, length));
  const maxLag = Math.max(1, Math.round(maxLagMs / Math.max(1, stepMs)));
  let best = { lag: 0, score: -Infinity };
  const curve: { lagMs: number; score: number }[] = [];
  for (let lag = -maxLag; lag <= maxLag; lag += 1) {
    let sum = 0;
    let count = 0;
    for (let index = 0; index < length; index += 1) {
      const other = index + lag;
      if (other < 0 || other >= length) continue;
      sum += a[index] * b[other];
      count += 1;
    }
    const score = count > Math.max(8, length / 6) ? sum / count : -Infinity;
    const lagMs = lag * stepMs;
    if (Number.isFinite(score)) curve.push({ lagMs, score });
    if (score > best.score) best = { lag: lagMs, score };
  }
  const round = Math.round(best.lag);
  const roundedCurve = curve.map((point) => ({ lagMs: Math.round(point.lagMs), score: Number(point.score.toFixed(4)) }));
  return { lagMs: round, score: Number.isFinite(best.score) ? Number(best.score.toFixed(4)) : 0, curve: roundedCurve };
}

/** Peak positions of a series, used to show the transients both sides agreed on. */
export function peaks(series: number[], threshold: number, minGap: number): number[] {
  const out: number[] = [];
  for (let index = 0; index < series.length; index += 1) {
    const value = series[index];
    if (value < threshold) continue;
    if (index > 0 && series[index - 1] > value) continue;
    if (index + 1 < series.length && series[index + 1] >= value) continue;
    if (out.length && index - out[out.length - 1] < minGap) {
      if (value > series[out[out.length - 1]]) out[out.length - 1] = index;
      continue;
    }
    out.push(index);
  }
  return out;
}
