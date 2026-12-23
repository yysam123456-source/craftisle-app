/**
 * Additive synthesis from a harmonic amplitude table.
 *
 * A waveform is just a set of harmonic amplitudes and phases; saw, square and
 * triangle are the textbook three, and any spectrum in between is reachable by
 * editing the numbers. Building the sum directly (instead of band-limiting a
 * naive oscillator) means no aliasing at any pitch.
 */

export type HarmonicSpec = {
  /** Harmonic number, 1 = fundamental. */
  n: number;
  amplitude: number;
  /** Phase in radians. Defaults to 0. */
  phase?: number;
};

export const PRESETS: { id: string; label: string; amplitude: (n: number) => number }[] = [
  { id: "sine", label: "正弦（只有基频）", amplitude: (n) => (n === 1 ? 1 : 0) },
  { id: "saw", label: "锯齿（1/n）", amplitude: (n) => 1 / n },
  { id: "square", label: "方波（奇次 1/n）", amplitude: (n) => (n % 2 === 1 ? 1 / n : 0) },
  { id: "triangle", label: "三角（奇次 1/n²，交替符号）", amplitude: (n) => (n % 2 === 1 ? 1 / (n * n) : 0) },
  { id: "organ", label: "管风琴（1, ½, ⅓… 仅 1-4 次）", amplitude: (n) => (n <= 4 ? 1 / n : 0) },
];

export function buildHarmonics(presetId: string, count = 16): HarmonicSpec[] {
  const preset = PRESETS.find((item) => item.id === presetId) ?? PRESETS[1];
  const harmonics: HarmonicSpec[] = [];
  for (let n = 1; n <= count; n += 1) {
    const amplitude = preset.amplitude(n);
    if (amplitude > 0) harmonics.push({ n, amplitude });
  }
  return harmonics;
}

export type SynthOptions = {
  frequency: number;
  seconds: number;
  sampleRate: number;
  harmonics: HarmonicSpec[];
  peakDb?: number;
  /** Fade in and out, seconds. Defaults to 10 ms to avoid a click at the edges. */
  fadeSeconds?: number;
};

export function synthesize(options: SynthOptions): { sampleRate: number; channels: Float32Array[] } {
  const { frequency, seconds, sampleRate, harmonics } = options;
  const frames = Math.max(1, Math.round(seconds * sampleRate));
  const samples = new Float32Array(frames);
  const fundamental = (2 * Math.PI * frequency) / sampleRate;

  for (const harmonic of harmonics) {
    if (harmonic.amplitude === 0) continue;
    const step = fundamental * harmonic.n;
    const phase = harmonic.phase ?? 0;
    // Above Nyquist a harmonic would alias down as a spurious low tone, which
    // is worse than simply leaving it out.
    if ((frequency * harmonic.n) >= sampleRate / 2) continue;
    for (let frame = 0; frame < frames; frame += 1) {
      samples[frame] += harmonic.amplitude * Math.sin(step * frame + phase);
    }
  }

  let peak = 0;
  for (const value of samples) peak = Math.max(peak, Math.abs(value));
  const target = Math.pow(10, (options.peakDb ?? -6) / 20);
  if (peak > 0) {
    const gain = target / peak;
    for (let frame = 0; frame < frames; frame += 1) samples[frame] *= gain;
  }

  const fadeFrames = Math.min(Math.floor(frames / 2), Math.round((options.fadeSeconds ?? 0.01) * sampleRate));
  for (let frame = 0; frame < fadeFrames; frame += 1) {
    const ramp = frame / fadeFrames;
    samples[frame] *= ramp;
    samples[frames - 1 - frame] *= ramp;
  }

  return { sampleRate, channels: [samples] };
}
