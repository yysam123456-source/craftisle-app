/** Channel surgery: downmix, split, reverse, gain. All frame-accurate. */

import type { AudioData } from "./wav";
import { dbToGain } from "./audio-gen";

/**
 * Downmix by averaging. Summing instead of averaging would clip any material
 * mastered near 0 dBFS, and averaging also halves the level of content that is
 * identical in both channels — which is the correct behaviour for mono-in-stereo.
 */
export function toMono(audio: AudioData): AudioData {
  const { sampleRate, channels } = audio;
  if (channels.length === 1) return { sampleRate, channels: [channels[0].slice()] };
  const frames = channels[0].length;
  const out = new Float32Array(frames);
  for (let index = 0; index < frames; index += 1) {
    let sum = 0;
    for (const channel of channels) sum += channel[index] ?? 0;
    out[index] = sum / channels.length;
  }
  return { sampleRate, channels: [out] };
}

/** One mono file per channel, named downstream as L/R/C… */
export function splitChannels(audio: AudioData): AudioData[] {
  return audio.channels.map((channel) => ({ sampleRate: audio.sampleRate, channels: [channel.slice()] }));
}

export function reverse(audio: AudioData): AudioData {
  return {
    sampleRate: audio.sampleRate,
    channels: audio.channels.map((channel) => {
      const out = new Float32Array(channel.length);
      for (let index = 0; index < channel.length; index += 1) out[index] = channel[channel.length - 1 - index];
      return out;
    }),
  };
}

export function applyGain(audio: AudioData, db: number): AudioData {
  const factor = dbToGain(db);
  return {
    sampleRate: audio.sampleRate,
    channels: audio.channels.map((channel) => {
      const out = new Float32Array(channel.length);
      for (let index = 0; index < channel.length; index += 1) {
        const value = channel[index] * factor;
        out[index] = value > 1 ? 1 : value < -1 ? -1 : value;
      }
      return out;
    }),
  };
}

/** Trim to a frame range; out-of-range bounds are clamped instead of throwing. */
export function sliceFrames(audio: AudioData, startFrame: number, endFrame: number): AudioData {
  const frames = audio.channels[0]?.length ?? 0;
  const from = Math.max(0, Math.min(frames, Math.round(startFrame)));
  const to = Math.max(from, Math.min(frames, Math.round(endFrame)));
  return {
    sampleRate: audio.sampleRate,
    channels: audio.channels.map((channel) => channel.slice(from, to)),
  };
}

/**
 * Resample by a speed factor. Linear interpolation is deliberate: it keeps pitch
 * and speed locked together like a tape machine, which is what "speed changer"
 * means to most people, and it needs no phase vocoder.
 */
export function changeSpeed(audio: AudioData, factor: number): AudioData {
  if (!(factor > 0)) throw new Error("速度倍率必须大于 0。");
  if (Math.abs(factor - 1) < 1e-9) return audio;
  const inFrames = audio.channels[0]?.length ?? 0;
  const outFrames = Math.max(1, Math.floor(inFrames / factor));
  const channels = audio.channels.map((channel) => {
    const out = new Float32Array(outFrames);
    for (let index = 0; index < outFrames; index += 1) {
      const position = index * factor;
      const left = Math.floor(position);
      const right = Math.min(inFrames - 1, left + 1);
      const frac = position - left;
      out[index] = (channel[left] ?? 0) * (1 - frac) + (channel[right] ?? 0) * frac;
    }
    return out;
  });
  return { sampleRate: audio.sampleRate, channels };
}

/** RMS in dBFS, the number a loudness conversation actually needs. */
export function rmsDb(audio: AudioData): number {
  let sum = 0;
  let count = 0;
  for (const channel of audio.channels) {
    for (let index = 0; index < channel.length; index += 1) {
      sum += channel[index] * channel[index];
      count += 1;
    }
  }
  if (count === 0 || sum === 0) return -Infinity;
  return 20 * Math.log10(Math.sqrt(sum / count));
}
