/**
 * Tempo detection from an onset envelope.
 *
 * The approach is deliberately plain: half-wave rectified energy flux, then an
 * autocorrelation over the lag range that corresponds to 40-240 BPM. That is
 * enough for a click track or a steady mix and cheap enough to run on a whole
 * file in the browser. It does not attempt beat tracking or downbeat finding.
 */

export type TempoCandidate = { bpm: number; score: number };

export type TempoResult = {
  bpm: number;
  confidence: number;
  candidates: TempoCandidate[];
  /** Raw onset strength per frame, for drawing. */
  envelope: Float32Array;
  hopSeconds: number;
};

export function onsetEnvelope(samples: Float32Array, hop = 512, size = 1024): Float32Array {
  const frames = Math.max(1, Math.floor((samples.length - size) / hop) + 1);
  const energies = new Float32Array(frames);
  for (let frame = 0; frame < frames; frame += 1) {
    const start = frame * hop;
    let sum = 0;
    for (let index = 0; index < size; index += 1) {
      const value = samples[start + index] ?? 0;
      sum += value * value;
    }
    energies[frame] = Math.sqrt(sum / size);
  }

  const onset = new Float32Array(frames);
  for (let frame = 1; frame < frames; frame += 1) {
    // Half-wave rectified difference: only rises count, so decay tails of a
    // loud note do not register as new events.
    onset[frame] = Math.max(0, energies[frame] - energies[frame - 1]);
  }

  let maximum = 0;
  for (const value of onset) maximum = Math.max(maximum, value);
  if (maximum > 0) for (let index = 0; index < onset.length; index += 1) onset[index] /= maximum;
  return onset;
}

export function detectTempo(
  audio: { sampleRate: number; channels: Float32Array[] },
  options: { minBpm?: number; maxBpm?: number; hop?: number } = {},
): TempoResult {
  const hop = options.hop ?? 512;
  const minBpm = options.minBpm ?? 40;
  const maxBpm = options.maxBpm ?? 240;
  const rate = audio.sampleRate;

  const mono = new Float32Array(audio.channels[0]?.length ?? 0);
  for (const channel of audio.channels) {
    for (let index = 0; index < mono.length; index += 1) mono[index] += channel[index] / audio.channels.length;
  }

  const onset = onsetEnvelope(mono, hop);
  // Silence has no peaks, and correlating zeros still ranks some lag highest,
  // so the flat case has to be rejected before scoring starts.
  let energy = 0;
  for (const value of onset) energy += value;
  if (energy < 1e-6) return { bpm: 0, confidence: 0, candidates: [], envelope: onset, hopSeconds: hop / rate };
  const hopSeconds = hop / rate;
  const framesPerSecond = 1 / hopSeconds;
  const minLag = Math.max(1, Math.round((60 / maxBpm) * framesPerSecond));
  const maxLag = Math.min(onset.length - 1, Math.round((60 / minBpm) * framesPerSecond));

  const candidates: TempoCandidate[] = [];
  if (maxLag > minLag) {
    for (let lag = minLag; lag <= maxLag; lag += 1) {
      let score = 0;
      for (let index = 0; index + lag < onset.length; index += 1) score += onset[index] * onset[index + lag];
      score /= onset.length - lag;
      candidates.push({ bpm: (60 * framesPerSecond) / lag, score });
    }
  }

  candidates.sort((left, right) => right.score - left.score);
  const best = candidates[0];
  if (!best) return { bpm: 0, confidence: 0, candidates: [], envelope: onset, hopSeconds };

  // Autocorrelation peaks at multiples of the beat too, so a 120 BPM track also
  // scores at 60 and 240. Fold the winner into 70-180 where people tap.
  let bpm = best.bpm;
  while (bpm < 70) bpm *= 2;
  while (bpm > 180) bpm /= 2;

  const runnerUp = candidates.find((candidate) => Math.abs(candidate.bpm - best.bpm) > best.bpm * 0.05);
  const confidence = runnerUp ? Math.max(0, Math.min(1, 1 - runnerUp.score / Math.max(1e-9, best.score))) : 0;

  const folded = candidates
    .map((candidate) => {
      let value = candidate.bpm;
      while (value < 70) value *= 2;
      while (value > 180) value /= 2;
      return { bpm: Number(value.toFixed(2)), score: candidate.score };
    })
    .sort((left, right) => right.score - left.score)
    .slice(0, 5);

  return { bpm: Number(bpm.toFixed(2)), confidence, candidates: folded, envelope: onset, hopSeconds };
}

/** Seconds per beat, for turning a tempo into a delay time or a grid. */
export function beatSeconds(bpm: number): number {
  return bpm > 0 ? 60 / bpm : 0;
}
