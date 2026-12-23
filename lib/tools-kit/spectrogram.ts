/** Short-time Fourier transform turned into a picture-ready grid of decibels. */

import { fftInPlace, hannWindow, isPowerOfTwo } from "./fft";
import type { AudioData } from "./wav";

export type Spectrogram = {
  frames: number;
  bins: number;
  sampleRate: number;
  size: number;
  hop: number;
  minDb: number;
  maxDb: number;
  /** Row-major: frame * bins + bin, in dBFS. */
  data: Float32Array;
};

export type SpectrogramOptions = { size?: number; hop?: number; maxFrames?: number; floorDb?: number };

export function computeSpectrogram(audio: AudioData, options: SpectrogramOptions = {}): Spectrogram {
  const size = options.size ?? 1024;
  if (!isPowerOfTwo(size) || size < 64) throw new Error("FFT 长度必须是 64 以上的 2 的幂。");
  const floorDb = options.floorDb ?? -100;
  const binCount = size / 2;
  const frames = audio.channels[0]?.length ?? 0;
  const maxFrames = Math.max(1, options.maxFrames ?? 1200);
  const hop = Math.max(options.hop ?? size / 2, Math.ceil(frames / maxFrames) || 1);
  const frameCount = Math.max(1, Math.floor((frames - size) / hop) + 1);

  const mono = new Float32Array(frames);
  const channelCount = Math.max(1, audio.channels.length);
  for (const channel of audio.channels) {
    for (let index = 0; index < frames; index += 1) mono[index] += (channel[index] ?? 0) / channelCount;
  }

  const window = hannWindow(size);
  const data = new Float32Array(frameCount * binCount);
  let maxDb = floorDb;
  for (let frame = 0; frame < frameCount; frame += 1) {
    const start = frame * hop;
    const real = new Float32Array(size);
    const imaginary = new Float32Array(size);
    for (let index = 0; index < size; index += 1) real[index] = (mono[start + index] ?? 0) * window[index];
    fftInPlace(real, imaginary);
    for (let bin = 0; bin < binCount; bin += 1) {
      const magnitude = Math.hypot(real[bin], imaginary[bin]) / (size / 4);
      const db = magnitude > 0 ? Math.max(floorDb, 20 * Math.log10(magnitude)) : floorDb;
      data[frame * binCount + bin] = db;
      if (db > maxDb) maxDb = db;
    }
  }

  return { frames: frameCount, bins: binCount, sampleRate: audio.sampleRate, size, hop, minDb: floorDb, maxDb, data };
}

export function binToHz(spec: Spectrogram, bin: number): number {
  return (bin * spec.sampleRate) / spec.size;
}

/** Bin index for a frequency, clamped into range. */
export function hzToBin(spec: Spectrogram, hz: number): number {
  return Math.min(spec.bins - 1, Math.max(0, Math.round((hz * spec.size) / spec.sampleRate)));
}

const STOPS: { at: number; color: [number, number, number] }[] = [
  { at: 0, color: [8, 10, 16] },
  { at: 0.25, color: [24, 48, 96] },
  { at: 0.5, color: [24, 132, 150] },
  { at: 0.72, color: [230, 182, 61] },
  { at: 0.88, color: [232, 108, 46] },
  { at: 1, color: [255, 245, 230] },
];

function colorAt(value: number): [number, number, number] {
  const clamped = Math.min(1, Math.max(0, value));
  for (let index = 1; index < STOPS.length; index += 1) {
    const left = STOPS[index - 1];
    const right = STOPS[index];
    if (clamped <= right.at) {
      const span = right.at - left.at || 1;
      const t = (clamped - left.at) / span;
      return [
        Math.round(left.color[0] + (right.color[0] - left.color[0]) * t),
        Math.round(left.color[1] + (right.color[1] - left.color[1]) * t),
        Math.round(left.color[2] + (right.color[2] - left.color[2]) * t),
      ];
    }
  }
  return STOPS[STOPS.length - 1].color;
}

/**
 * Paint the grid into RGBA pixels. Row 0 is the top of the image, so bins are
 * flipped: high frequencies end up at the top like every other spectrogram.
 */
export function spectrogramToRgba(spec: Spectrogram, width: number, height: number, options: { floorDb?: number; ceilingDb?: number } = {}): Uint8ClampedArray {
  const output = new Uint8ClampedArray(width * height * 4);
  const floor = options.floorDb ?? spec.minDb;
  const ceiling = options.ceilingDb ?? Math.max(floor + 1, spec.maxDb);
  const span = ceiling - floor || 1;
  for (let y = 0; y < height; y += 1) {
    const bin = Math.min(spec.bins - 1, Math.floor(((height - 1 - y) / height) * spec.bins));
    for (let x = 0; x < width; x += 1) {
      const frame = Math.min(spec.frames - 1, Math.floor((x / width) * spec.frames));
      const db = spec.data[frame * spec.bins + bin];
      const [r, g, b] = colorAt((db - floor) / span);
      const at = (y * width + x) * 4;
      output[at] = r;
      output[at + 1] = g;
      output[at + 2] = b;
      output[at + 3] = 255;
    }
  }
  return output;
}
