/**
 * Waveform-similarity overlap-add: change duration without changing pitch, or
 * pitch without changing duration.
 *
 * WSOLA rather than a phase vocoder: it smears transients a little but never
 * produces the "underwater" phasing that a naive FFT stretch leaves behind, and
 * it stays fast enough to run on a whole track in the page.
 */

import { hannWindow } from "./fft";
import { changeSpeed } from "./audio-edit";
import type { AudioData } from "./wav";

export type StretchOptions = { frame?: number; search?: number };

export function semitonesToRatio(semitones: number): number {
  return Math.pow(2, semitones / 12);
}

export function timeStretch(audio: AudioData, rate: number, options: StretchOptions = {}): AudioData {
  if (!(rate > 0)) throw new Error("倍率必须大于 0。");
  if (Math.abs(rate - 1) < 1e-6) return audio;
  const frame = Math.max(512, Math.round((options.frame ?? 2048) / 2) * 2);
  const search = Math.max(0, Math.round(options.search ?? 256));
  const hopSynthesis = frame / 2;
  const hopAnalysis = Math.max(1, Math.round(hopSynthesis * rate));
  const input = audio.channels[0]?.length ?? 0;
  if (input < frame * 2) return audio;
  const outputLength = Math.max(frame, Math.floor(input / rate) + frame);
  const window = hannWindow(frame);

  const channels = audio.channels.map((samples) => {
    const output = new Float32Array(outputLength);
    const weights = new Float32Array(outputLength);
    let previous = 0;
    for (let position = 0; position + frame <= outputLength; position += hopSynthesis) {
      const nominal = Math.round(position * rate);
      if (nominal + frame > input - 1) break;
      let chosen = nominal;
      if (position > 0) {
        let best = -Infinity;
        for (let offset = -search; offset <= search; offset += 4) {
          const candidate = nominal + offset;
          if (candidate < 0 || candidate + 256 > input) continue;
          let dot = 0;
          let energy = 0;
          for (let index = 0; index < 256; index += 2) {
            const value = samples[candidate + index] ?? 0;
            dot += value * (output[previous + index] ?? 0);
            energy += value * value;
          }
          const score = dot / (Math.sqrt(energy) + 1e-9);
          if (score > best) {
            best = score;
            chosen = candidate;
          }
        }
      }
      for (let index = 0; index < frame; index += 1) {
        output[position + index] += (samples[chosen + index] ?? 0) * window[index];
        weights[position + index] += window[index];
      }
      previous = position;
    }
    for (let index = 0; index < outputLength; index += 1) {
      if (weights[index] > 1e-4) output[index] /= weights[index];
    }
    return output.subarray(0, Math.max(1, Math.floor(input / rate)));
  });

  return { sampleRate: audio.sampleRate, channels };
}

/** Resample to shift pitch, then stretch back so the duration is unchanged. */
export function pitchShift(audio: AudioData, semitones: number, options: StretchOptions = {}): AudioData {
  if (Math.abs(semitones) < 1e-3) return audio;
  const ratio = semitonesToRatio(semitones);
  const resampled = changeSpeed(audio, ratio);
  return timeStretch(resampled, 1 / ratio, options);
}
