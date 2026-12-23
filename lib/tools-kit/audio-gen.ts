/**
 * Deterministic signal generation for the audio test tools.
 *
 * Noise is generated from a seeded PRNG rather than Math.random so the exported
 * file is byte-identical between runs — a white-noise "reference file" that
 * changes every download is useless for calibrating anything.
 */

import type { AudioData } from "./wav";

export type NoiseColor = "white" | "pink" | "brown";

/** mulberry32 — small, fast, good enough for dither and noise floors. */
export function makeRandom(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function dbToGain(db: number): number {
  return Math.pow(10, db / 20);
}

export function gainToDb(gain: number): number {
  return gain <= 0 ? -Infinity : 20 * Math.log10(gain);
}

/**
 * White is flat per sample; pink falls −3 dB/octave and brown −6 dB/octave,
 * which is why pink sounds like rain and brown like distant traffic.
 * Pink uses the Voss–McCartney filter bank, brown a leaky integrator.
 */
export function generateNoise(
  color: NoiseColor,
  seconds: number,
  sampleRate: number,
  peakDb = -6,
  seed = 1,
  channelCount = 2,
): AudioData {
  const frames = Math.max(1, Math.round(seconds * sampleRate));
  const random = makeRandom(seed);
  const channels: Float32Array[] = [];

  // The same seed per channel would make L and R identical, i.e. mono noise in
  // a stereo container. Advancing the seed keeps the two channels decorrelated.
  for (let channel = 0; channel < channelCount; channel += 1) {
    const data = new Float32Array(frames);
    let last = 0;
    const b = [0, 0, 0, 0, 0, 0, 0];
    for (let index = 0; index < frames; index += 1) {
      const white = random() * 2 - 1;
      if (color === "white") {
        data[index] = white;
      } else if (color === "pink") {
        b[0] = 0.99886 * b[0] + white * 0.0555179;
        b[1] = 0.99332 * b[1] + white * 0.0750759;
        b[2] = 0.969 * b[2] + white * 0.153852;
        b[3] = 0.8665 * b[3] + white * 0.3104856;
        b[4] = 0.55 * b[4] + white * 0.5329522;
        b[5] = -0.7616 * b[5] - white * 0.016898;
        const pink = b[0] + b[1] + b[2] + b[3] + b[4] + b[5] + b[6] + white * 0.5362;
        b[6] = white * 0.115926;
        data[index] = pink * 0.11;
      } else {
        last = (last + 0.02 * white) / 1.02;
        data[index] = last * 3.5;
      }
    }
    channels.push(normalizePeak(data, dbToGain(peakDb)));
  }

  return { sampleRate, channels };
}

export interface ToneOptions {
  frequency: number;
  seconds: number;
  sampleRate: number;
  peakDb?: number;
  /** Fade in/out length in seconds — prevents clicks at the file edges. */
  fade?: number;
  channelCount?: number;
}

export function generateTone(options: ToneOptions): AudioData {
  const { frequency, seconds, sampleRate, peakDb = -6, fade = 0.01, channelCount = 2 } = options;
  if (frequency <= 0) throw new Error("频率必须大于 0 Hz。");
  if (frequency >= sampleRate / 2) throw new Error(`频率需低于奈奎斯特上限 ${Math.round(sampleRate / 2)} Hz。`);
  const frames = Math.max(1, Math.round(seconds * sampleRate));
  const omega = (2 * Math.PI * frequency) / sampleRate;
  const gain = dbToGain(peakDb);
  const fadeFrames = Math.max(0, Math.round(fade * sampleRate));

  const base = new Float32Array(frames);
  for (let index = 0; index < frames; index += 1) {
    const envelope = fadeFrames > 0 ? Math.min(1, index / fadeFrames, (frames - 1 - index) / fadeFrames) : 1;
    base[index] = Math.sin(omega * index) * gain * Math.max(0, envelope);
  }
  return { sampleRate, channels: Array.from({ length: channelCount }, () => base.slice()) };
}

/**
 * Log sweep for measuring a room or a speaker: linear sweeps spend most of their
 * time in the top octaves, where hearing is least sensitive.
 */
export function generateSweep(
  startHz: number,
  endHz: number,
  seconds: number,
  sampleRate: number,
  peakDb = -6,
): AudioData {
  if (startHz <= 0 || endHz <= 0) throw new Error("扫频的起止频率必须大于 0 Hz。");
  const frames = Math.max(1, Math.round(seconds * sampleRate));
  const gain = dbToGain(peakDb);
  const ratio = endHz / startHz;
  const data = new Float32Array(frames);
  const fadeFrames = Math.max(1, Math.round(0.02 * sampleRate));
  let phase = 0;
  for (let index = 0; index < frames; index += 1) {
    const t = index / sampleRate;
    const frequency = startHz * Math.pow(ratio, t / seconds);
    phase += (2 * Math.PI * frequency) / sampleRate;
    const envelope = Math.min(1, index / fadeFrames, (frames - 1 - index) / fadeFrames);
    data[index] = Math.sin(phase) * gain * Math.max(0, envelope);
  }
  return { sampleRate, channels: [data.slice(), data.slice()] };
}

/** A per-channel identification signal: only the named side plays the tone. */
export function generateChannelTest(seconds: number, sampleRate: number, peakDb = -6): AudioData {
  const tone = generateTone({ frequency: 440, seconds, sampleRate, peakDb });
  return { sampleRate, channels: [tone.channels[0], new Float32Array(tone.channels[0].length)] };
}

export function silence(seconds: number, sampleRate: number, channelCount = 2): AudioData {
  const frames = Math.max(1, Math.round(seconds * sampleRate));
  return { sampleRate, channels: Array.from({ length: channelCount }, () => new Float32Array(frames)) };
}

/** Scale so the loudest sample hits the target gain, leaving normalised peaks. */
export function normalizePeak(data: Float32Array, targetGain: number): Float32Array {
  let peak = 0;
  for (let index = 0; index < data.length; index += 1) {
    const value = Math.abs(data[index]);
    if (value > peak) peak = value;
  }
  if (peak === 0) return data;
  const factor = targetGain / peak;
  const out = new Float32Array(data.length);
  for (let index = 0; index < data.length; index += 1) {
    const value = data[index] * factor;
    out[index] = value > 1 ? 1 : value < -1 ? -1 : value;
  }
  return out;
}
