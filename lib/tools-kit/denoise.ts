/**
 * Spectral-gate noise reduction.
 *
 * The noise floor is estimated per bin from the quietest frames of the file,
 * then each frame's bins are attenuated where they sit near that floor. This is
 * the classic broadband-hiss remedy; it will not remove a dog barking, and
 * pushing the reduction far enough to try leaves the metallic artefact
 * everyone recognises from free denoisers.
 */

import { fftInPlace, hannWindow, isPowerOfTwo } from "./fft";
import type { AudioData } from "./wav";

export type DenoiseOptions = {
  /** FFT size, 1024-8192. Larger resolves pitch better but smears transients. */
  size?: number;
  /** How far above the estimated floor a bin must sit to pass, in dB. */
  thresholdDb?: number;
  /** Attenuation applied to bins considered noise, in dB (negative). */
  reductionDb?: number;
  /** Analysis frames used to estimate the floor. */
  floorFrames?: number;
};

export type DenoiseResult = { audio: AudioData };

function inverse(real: Float32Array, imaginary: Float32Array): void {
  for (let index = 0; index < imaginary.length; index += 1) imaginary[index] = -imaginary[index];
  fftInPlace(real, imaginary);
  const size = real.length;
  for (let index = 0; index < size; index += 1) {
    real[index] /= size;
    imaginary[index] = -imaginary[index] / size;
  }
}

function median(values: Float32Array): number {
  const sorted = Array.from(values).sort((left, right) => left - right);
  return sorted[Math.floor(sorted.length / 2)] ?? 0;
}

export function denoise(audio: AudioData, options: DenoiseOptions = {}): DenoiseResult {
  const size = options.size ?? 2048;
  if (!isPowerOfTwo(size)) throw new Error("FFT 长度必须是 2 的幂。");
  const hop = size / 4;
  const threshold = Math.pow(10, (options.thresholdDb ?? 6) / 20);
  const reductionGain = Math.pow(10, (options.reductionDb ?? -18) / 20);
  const window = hannWindow(size);

  const channels = audio.channels.map((samples) => {
    const frames = Math.ceil((samples.length + size) / hop);
    const padded = new Float32Array(frames * hop + size);
    padded.set(samples, 0);
    const output = new Float32Array(padded.length);

    // Pass 1: per-bin floor from a spread of frames.
    const probes = Math.max(1, Math.min(options.floorFrames ?? 48, frames));
    const samplesPerBin: Float32Array[] = Array.from({ length: size / 2 + 1 }, () => new Float32Array(probes));
    for (let probe = 0; probe < probes; probe += 1) {
      const start = Math.round((probe / probes) * Math.max(0, frames - 1)) * hop;
      const real = new Float32Array(size);
      const imaginary = new Float32Array(size);
      for (let index = 0; index < size; index += 1) real[index] = (padded[start + index] ?? 0) * window[index];
      fftInPlace(real, imaginary);
      for (let bin = 0; bin <= size / 2; bin += 1) {
        samplesPerBin[bin][probe] = Math.hypot(real[bin], imaginary[bin]);
      }
    }
    const floor = new Float32Array(size / 2 + 1);
    for (let bin = 0; bin <= size / 2; bin += 1) floor[bin] = median(samplesPerBin[bin]);

    // Pass 2: gate each bin against that floor and overlap-add back.
    for (let frame = 0; frame < frames; frame += 1) {
      const start = frame * hop;
      const real = new Float32Array(size);
      const imaginary = new Float32Array(size);
      for (let index = 0; index < size; index += 1) real[index] = (padded[start + index] ?? 0) * window[index];
      fftInPlace(real, imaginary);

      for (let bin = 0; bin <= size / 2; bin += 1) {
        const magnitude = Math.hypot(real[bin], imaginary[bin]);
        const reference = floor[bin] || 1e-9;
        const ratio = magnitude / reference;
        // Soft knee between 1x and (1 + threshold)x the floor, so the gate
        // fades rather than switching and leaving a hole in the sound.
        let gain = reductionGain;
        if (ratio >= threshold * 4) gain = 1;
        else if (ratio > threshold) gain = reductionGain + ((ratio - threshold) / (threshold * 3)) * (1 - reductionGain);
        real[bin] *= gain;
        imaginary[bin] *= gain;
        if (bin > 0 && bin < size / 2) {
          real[size - bin] *= gain;
          imaginary[size - bin] *= gain;
        }
      }

      inverse(real, imaginary);
      for (let index = 0; index < size; index += 1) {
        // Sum of squared windows is constant with this hop, so a single window
        // pass on synthesis restores the level exactly instead of rippling.
        output[start + index] += real[index] * window[index];
      }
    }

    const norm = new Float32Array(padded.length);
    const w2 = new Float32Array(padded.length);
    for (let frame = 0; frame < frames; frame += 1) {
      for (let index = 0; index < size; index += 1) w2[frame * hop + index] += window[index] * window[index];
    }
    for (let index = 0; index < output.length; index += 1) norm[index] = w2[index] > 1e-6 ? output[index] / w2[index] : output[index];

    return norm.slice(0, samples.length);
  });

  return { audio: { sampleRate: audio.sampleRate, channels } };
}

/** Noise floor estimate in dBFS, for the UI to show what the gate locked onto. */
export function estimateFloorDb(samples: Float32Array, size = 2048): number {
  const window = hannWindow(size);
  const frames = Math.max(1, Math.floor(samples.length / size));
  let sum = 0;
  for (let frame = 0; frame < frames; frame += 1) {
    let energy = 0;
    for (let index = 0; index < size; index += 1) {
      const value = (samples[frame * size + index] ?? 0) * window[index];
      energy += value * value;
    }
    sum += energy / size;
  }
  const rms = Math.sqrt(sum / frames);
  return rms > 0 ? 20 * Math.log10(rms) : -120;
}
