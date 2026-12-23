/**
 * Radix-2 FFT and spectrum helpers for the analyser tools.
 *
 * A window is required rather than optional. Analysing a raw buffer measures the
 * rectangular window, which smears every tone across neighbouring bins and makes
 * a single sine look like a drum kit; Hann costs one multiply per sample and
 * fixes the shape of the peak.
 */

export function isPowerOfTwo(value: number): boolean {
  return value > 0 && (value & (value - 1)) === 0;
}

export function hannWindow(size: number): Float32Array {
  if (!isPowerOfTwo(size)) throw new Error("FFT 长度必须是 2 的幂。");
  const window = new Float32Array(size);
  for (let index = 0; index < size; index += 1) {
    window[index] = 0.5 * (1 - Math.cos((2 * Math.PI * index) / (size - 1)));
  }
  return window;
}

/** In-place iterative Cooley–Tukey on separate real/imaginary arrays. */
export function fftInPlace(real: Float32Array, imaginary: Float32Array): void {
  const size = real.length;
  if (size !== imaginary.length || !isPowerOfTwo(size)) throw new Error("FFT 输入长度必须是 2 的幂且实虚部等长。");

  for (let i = 1, j = 0; i < size; i += 1) {
    let bit = size >> 1;
    for (; j & bit; bit >>= 1) j ^= bit;
    j ^= bit;
    if (i < j) {
      [real[i], real[j]] = [real[j], real[i]];
      [imaginary[i], imaginary[j]] = [imaginary[j], imaginary[i]];
    }
  }

  for (let length = 2; length <= size; length <<= 1) {
    const angle = (-2 * Math.PI) / length;
    const wReal = Math.cos(angle);
    const wImag = Math.sin(angle);
    for (let start = 0; start < size; start += length) {
      let curReal = 1;
      let curImag = 0;
      for (let offset = 0; offset < length / 2; offset += 1) {
        const evenIndex = start + offset;
        const oddIndex = evenIndex + length / 2;
        const oddReal = real[oddIndex] * curReal - imaginary[oddIndex] * curImag;
        const oddImag = real[oddIndex] * curImag + imaginary[oddIndex] * curReal;
        real[oddIndex] = real[evenIndex] - oddReal;
        imaginary[oddIndex] = imaginary[evenIndex] - oddImag;
        real[evenIndex] += oddReal;
        imaginary[evenIndex] += oddImag;
        const nextReal = curReal * wReal - curImag * wImag;
        curImag = curReal * wImag + curImag * wReal;
        curReal = nextReal;
      }
    }
  }
}

export interface Spectrum {
  /** Magnitude in dBFS per bin, 0 Hz first up to just under Nyquist. */
  db: Float32Array;
  /** Centre frequency of each bin. */
  frequencies: Float32Array;
  binHz: number;
  size: number;
}

/**
 * Magnitudes of one windowed block. Values are normalised so a full-scale sine at
 * a bin centre reads 0 dB, which is what makes the readout comparable to a meter.
 */
export function spectrumOf(samples: Float32Array, sampleRate: number, size = 2048, windowed = true): Spectrum {
  if (!isPowerOfTwo(size)) throw new Error("FFT 长度必须是 2 的幂。");
  const real = new Float32Array(size);
  const imaginary = new Float32Array(size);
  const source = samples.subarray(0, Math.min(samples.length, size));
  const window = windowed ? hannWindow(size) : null;

  for (let index = 0; index < size; index += 1) {
    const sample = index < source.length ? source[index] : 0;
    real[index] = window ? sample * window[index] : sample;
  }

  fftInPlace(real, imaginary);

  const bins = size / 2;
  const db = new Float32Array(bins);
  const frequencies = new Float32Array(bins);
  // Hann loses half the energy; 2/sum(window) restores a full-scale sine to 0 dB.
  const scale = window ? 2 / (size * 0.5) : 2 / size;
  for (let bin = 0; bin < bins; bin += 1) {
    const magnitude = Math.sqrt(real[bin] * real[bin] + imaginary[bin] * imaginary[bin]) * scale;
    db[bin] = 20 * Math.log10(Math.max(magnitude, 1e-9));
    frequencies[bin] = (bin * sampleRate) / size;
  }

  return { db, frequencies, binHz: sampleRate / size, size };
}

/** Bin with the highest magnitude, ignoring DC unless `includeDc` is set. */
export function peakBin(spectrum: Spectrum, includeDc = false): { bin: number; hz: number; db: number } {
  let best = includeDc ? 0 : 1;
  for (let bin = best + 1; bin < spectrum.db.length; bin += 1) {
    if (spectrum.db[bin] > spectrum.db[best]) best = bin;
  }
  return { bin: best, hz: spectrum.frequencies[best], db: spectrum.db[best] };
}

/**
 * Parabolic interpolation across the peak and its neighbours. Without it the
 * answer is quantised to the bin width (21.5 Hz at 44.1 kHz / 2048), which is
 * useless for tuning an instrument to a fraction of a semitone.
 */
export function refinePeakHz(spectrum: Spectrum, bin: number): number {
  if (bin <= 0 || bin >= spectrum.db.length - 1) return spectrum.frequencies[bin] ?? 0;
  const left = spectrum.db[bin - 1];
  const centre = spectrum.db[bin];
  const right = spectrum.db[bin + 1];
  const denominator = left - 2 * centre + right;
  if (denominator === 0) return spectrum.frequencies[bin];
  const shift = (0.5 * (left - right)) / denominator;
  return spectrum.frequencies[bin] + shift * spectrum.binHz;
}

export interface Band {
  label: string;
  lowHz: number;
  highHz: number;
}

export const OCTAVE_BANDS: Band[] = [
  { label: "31 Hz", lowHz: 22, highHz: 44 },
  { label: "63 Hz", lowHz: 44, highHz: 88 },
  { label: "125 Hz", lowHz: 88, highHz: 177 },
  { label: "250 Hz", lowHz: 177, highHz: 355 },
  { label: "500 Hz", lowHz: 355, highHz: 710 },
  { label: "1 kHz", lowHz: 710, highHz: 1420 },
  { label: "2 kHz", lowHz: 1420, highHz: 2840 },
  { label: "4 kHz", lowHz: 2840, highHz: 5680 },
  { label: "8 kHz", lowHz: 5680, highHz: 11360 },
  { label: "16 kHz", lowHz: 11360, highHz: 20000 },
];

/** Average dB per band, i.e. what a graphic EQ's bars show. */
export function bandLevels(spectrum: Spectrum, bands: Band[] = OCTAVE_BANDS): { band: Band; db: number }[] {
  return bands.map((band) => {
    let sum = 0;
    let count = 0;
    for (let bin = 0; bin < spectrum.db.length; bin += 1) {
      const hz = spectrum.frequencies[bin];
      if (hz < band.lowHz) continue;
      if (hz > band.highHz) break;
      sum += spectrum.db[bin];
      count += 1;
    }
    return { band, db: count > 0 ? sum / count : -120 };
  });
}

/** Nearest musical note and the cents offset, for tuner-style readouts. */
export function hzToNote(hz: number): { note: string; octave: number; cents: number } {
  const names = ["C", "C#", "D", "D#", "E", "F", "F#", "G", "G#", "A", "A#", "B"];
  const midi = Math.round(69 + 12 * Math.log2(hz / 440));
  const cents = Math.round(1200 * Math.log2(hz / (440 * Math.pow(2, (midi - 69) / 12))));
  return { note: names[((midi % 12) + 12) % 12], octave: Math.floor(midi / 12) - 1, cents };
}
