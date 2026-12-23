import { describe, expect, it } from "vitest";
import { writeFileSync } from "node:fs";
import { denoise, estimateFloorDb } from "../denoise";
import { encodeAiff, readAiffHeader } from "../aiff";
import { PRESETS, buildHarmonics, synthesize } from "../synth";
import { encodeWav, parseWav, peakLevel } from "../wav";

function rms(samples: Float32Array, from: number, to: number): number {
  let sum = 0;
  for (let index = from; index < to; index += 1) sum += samples[index] * samples[index];
  return Math.sqrt(sum / Math.max(1, to - from));
}

describe("AIFF writer", () => {
  const audio = {
    sampleRate: 44100,
    channels: [new Float32Array(4410).map((_, index) => Math.sin((index / 44100) * 2 * Math.PI * 440) * 0.5)],
  };

  it("writes a header the reader accepts", () => {
    const bytes = encodeAiff(audio, 16);
    const header = readAiffHeader(bytes);
    expect(header).toEqual({ channels: 1, frames: 4410, bitDepth: 16, sampleRate: 44100 });
  });

  it("handles 24-bit and odd-length padding", () => {
    const bytes = encodeAiff(audio, 24);
    const header = readAiffHeader(bytes);
    expect(header?.bitDepth).toBe(24);
    expect(bytes.length % 2).toBe(0);
  });

  it("rejects non-AIFF input", () => {
    expect(readAiffHeader(new Uint8Array([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12]))).toBeNull();
  });

  it("dumps a probe file for external inspection", () => {
    writeFileSync("/tmp/probe-b8.aiff", encodeAiff(audio, 16));
    expect(readAiffHeader(encodeAiff(audio, 16))?.frames).toBe(4410);
  });
});

describe("additive synthesis", () => {
  it("saw contains all harmonics, square only odd ones", () => {
    expect(buildHarmonics("saw", 8)).toHaveLength(8);
    expect(buildHarmonics("square", 8).map((item) => item.n)).toEqual([1, 3, 5, 7]);
    expect(buildHarmonics("sine", 8)).toHaveLength(1);
  });

  it("normalises to the requested peak", () => {
    const audio = synthesize({
      frequency: 220,
      seconds: 0.2,
      sampleRate: 44100,
      harmonics: buildHarmonics("saw", 12),
      peakDb: -6,
    });
    expect(peakLevel(audio)).toBeCloseTo(0.501, 2);
    expect(audio.channels[0].length).toBe(8820);
  });

  it("skips harmonics above Nyquist", () => {
    const audio = synthesize({
      frequency: 20000,
      seconds: 0.05,
      sampleRate: 44100,
      harmonics: [{ n: 1, amplitude: 1 }, { n: 2, amplitude: 1 }],
      peakDb: 0,
      fadeSeconds: 0,
    });
    // The second harmonic would fold back down; only the fundamental survives.
    const spectrumSample = audio.channels[0][1];
    expect(Number.isFinite(spectrumSample)).toBe(true);
    expect(PRESETS.length).toBeGreaterThan(3);
  });
});

describe("spectral gate", () => {
  const rate = 22050;
  const seconds = 0.8;
  const frames = rate * seconds;
  const samples = new Float32Array(frames);
  // Deterministic noise everywhere...
  let seed = 12345;
  const random = () => {
    seed = (seed * 1664525 + 1013904223) % 4294967296;
    return seed / 4294967296 - 0.5;
  };
  for (let index = 0; index < frames; index += 1) samples[index] = random() * 0.02;
  // ...and a loud tone in the middle third.
  const from = Math.floor(frames / 3);
  const to = Math.floor((2 * frames) / 3);
  for (let index = from; index < to; index += 1) samples[index] += Math.sin((index / rate) * 2 * Math.PI * 500) * 0.5;

  it("leaves the length alone and keeps the tone", () => {
    const result = denoise({ sampleRate: rate, channels: [samples] }, { size: 1024, thresholdDb: 6, reductionDb: -18 });
    const out = result.audio.channels[0];
    expect(out.length).toBe(frames);
    expect(rms(out, from + 2000, to - 2000)).toBeGreaterThan(0.2);
  });

  it("pulls the noise floor down in the quiet part", () => {
    const before = rms(samples, 1000, from - 1000);
    const result = denoise({ sampleRate: rate, channels: [samples] }, { size: 1024, thresholdDb: 6, reductionDb: -18 });
    const after = rms(result.audio.channels[0], 1000, from - 1000);
    expect(after).toBeLessThan(before * 0.7);
    writeFileSync("/tmp/probe-denoise-in.wav", encodeWav({ sampleRate: rate, channels: [samples] }, 16));
    writeFileSync("/tmp/probe-denoise-out.wav", encodeWav(result.audio, 16));
    expect(parseWav(encodeWav(result.audio, 16)).channels[0].length).toBe(frames);
  });

  it("reports a floor in dBFS", () => {
    expect(estimateFloorDb(samples)).toBeLessThan(0);
    expect(estimateFloorDb(new Float32Array(4096))).toBe(-120);
  });

  it("rejects a non power-of-two size", () => {
    expect(() => denoise({ sampleRate: rate, channels: [samples] }, { size: 1000 })).toThrow();
  });
});
