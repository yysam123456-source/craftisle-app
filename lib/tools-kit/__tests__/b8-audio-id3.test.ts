import { describe, expect, it } from "vitest";
import { durationSeconds, encodeWav, parseWav, peakLevel, peakToDb, formatDuration } from "../wav";
import { generateNoise, generateTone, generateSweep, generateChannelTest, makeRandom, normalizePeak } from "../audio-gen";
import { applyGain, changeSpeed, reverse, rmsDb, sliceFrames, splitChannels, toMono } from "../audio-edit";
import { readId3, stripId3, writeId3, readId3v1 } from "../id3";

function ramp(frames: number, sampleRate = 8000): Float32Array {
  const data = new Float32Array(frames);
  for (let index = 0; index < frames; index += 1) data[index] = (index / frames) * 2 - 1;
  return data;
}

describe("wav encode/parse", () => {
  it("round-trips 16-bit stereo within quantisation error", () => {
    const channels = [ramp(100), ramp(100).reverse()];
    const bytes = encodeWav({ sampleRate: 8000, channels }, 16);
    const back = parseWav(bytes);
    expect(back.sampleRate).toBe(8000);
    expect(back.channels.length).toBe(2);
    expect(back.channels[0].length).toBe(100);
    for (let index = 0; index < 100; index += 1) {
      expect(Math.abs(back.channels[0][index] - channels[0][index])).toBeLessThan(1 / 32000);
    }
  });

  it("round-trips 24-bit and float32 exactly enough for mastering", () => {
    const channels = [new Float32Array([0, 0.5, -0.5, 0.999])];
    for (const depth of [24, 32] as const) {
      const back = parseWav(encodeWav({ sampleRate: 48000, channels }, depth));
      expect(back.channels.length).toBe(1);
      expect(back.channels[0][1]).toBeCloseTo(0.5, depth === 24 ? 5 : 9);
      expect(back.channels[0][3]).toBeGreaterThan(0.99);
    }
  });

  it("skips unknown chunks instead of assuming a 44-byte header", () => {
    const base = encodeWav({ sampleRate: 8000, channels: [ramp(10)] }, 16);
    const list = new TextEncoder().encode("LIST");
    const size = new Uint8Array([4, 0, 0, 0]);
    const body = new TextEncoder().encode("INFO");
    const merged = new Uint8Array(base.length + 12);
    merged.set(base.subarray(0, 36), 0);
    merged.set(list, 36);
    merged.set(size, 40);
    merged.set(body, 44);
    merged.set(base.subarray(36), 48);
    const view = new DataView(merged.buffer);
    view.setUint32(4, merged.length - 8, true);
    const back = parseWav(merged);
    expect(back.channels[0].length).toBe(10);
  });

  it("rejects non-wav input", () => {
    expect(() => parseWav(new Uint8Array([1, 2, 3]))).toThrow(/RIFF/);
  });

  it("reports duration, peak and readable timecode", () => {
    const audio = { sampleRate: 1000, channels: [new Float32Array(2500).fill(0.5)] };
    expect(durationSeconds(audio)).toBe(2.5);
    expect(peakLevel(audio)).toBeCloseTo(0.5, 6);
    expect(peakToDb(0.5)).toBeCloseTo(-6.02, 1);
    expect(formatDuration(62.5)).toBe("1:02.50");
  });
});

describe("signal generation", () => {
  it("is deterministic for a given seed", () => {
    const a = generateNoise("white", 0.01, 8000, -6, 7);
    const b = generateNoise("white", 0.01, 8000, -6, 7);
    expect(Array.from(a.channels[0])).toEqual(Array.from(b.channels[0]));
    const c = generateNoise("white", 0.01, 8000, -6, 8);
    expect(Array.from(c.channels[0])).not.toEqual(Array.from(a.channels[0]));
  });

  it("decorrelates left and right so stereo noise is really stereo", () => {
    const noise = generateNoise("pink", 0.1, 8000, -6, 3);
    expect(Array.from(noise.channels[0])).not.toEqual(Array.from(noise.channels[1]));
  });

  it("hits the requested peak across all noise colours", () => {
    for (const colour of ["white", "pink", "brown"] as const) {
      const noise = generateNoise(colour, 0.05, 8000, -6, 1);
      expect(peakToDb(peakLevel(noise))).toBeCloseTo(-6, 1);
    }
  });

  it("keeps pink and brown energy below white in the top octave", () => {
    const white = generateNoise("white", 0.2, 8000, -6, 2, 1);
    const brown = generateNoise("brown", 0.2, 8000, -6, 2, 1);
    // A high-pass style difference: brown is dominated by slow changes, so its
    // sample-to-sample delta must be much smaller.
    const delta = (data: Float32Array) => {
      let sum = 0;
      for (let index = 1; index < data.length; index += 1) sum += Math.abs(data[index] - data[index - 1]);
      return sum / data.length;
    };
    expect(delta(brown.channels[0])).toBeLessThan(delta(white.channels[0]));
  });

  it("generates a tone at the requested frequency", () => {
    const audio = generateTone({ frequency: 1000, seconds: 0.1, sampleRate: 8000, fade: 0 });
    // Count zero crossings; a 1 kHz sine over 0.1 s at 8 kHz crosses ~200 times.
    let crossings = 0;
    const data = audio.channels[0];
    for (let index = 1; index < data.length; index += 1) {
      if ((data[index - 1] < 0 && data[index] >= 0) || (data[index - 1] >= 0 && data[index] < 0)) crossings += 1;
    }
    expect(crossings).toBeGreaterThan(190);
    expect(crossings).toBeLessThan(210);
  });

  it("refuses a tone above nyquist", () => {
    expect(() => generateTone({ frequency: 5000, seconds: 0.1, sampleRate: 8000 })).toThrow(/奈奎斯特/);
  });

  it("sweeps from low to high without exceeding the peak", () => {
    const sweep = generateSweep(100, 3000, 1, 8000, -3);
    expect(peakToDb(peakLevel(sweep))).toBeLessThanOrEqual(-2.9);
    expect(sweep.channels.length).toBe(2);
  });

  it("silences the right channel in a channel test", () => {
    const test = generateChannelTest(0.05, 8000);
    expect(peakLevel({ sampleRate: 8000, channels: [test.channels[0]] })).toBeGreaterThan(0.4);
    expect(peakLevel({ sampleRate: 8000, channels: [test.channels[1]] })).toBe(0);
  });

  it("normalises peaks and leaves silence alone", () => {
    expect(peakLevel({ sampleRate: 1, channels: [normalizePeak(new Float32Array([0.1, -0.2]), 0.5)] })).toBeCloseTo(0.5, 6);
    const zero = new Float32Array([0, 0]);
    expect(Array.from(normalizePeak(zero, 0.5))).toEqual([0, 0]);
    expect(typeof makeRandom(1)).toBe("function");
  });
});

describe("audio editing", () => {
  const audio = { sampleRate: 1000, channels: [new Float32Array([1, 0.5, 0, -0.5, -1]), new Float32Array([1, 1, 1, 1, 1])] };

  it("downmixes by averaging so nothing clips", () => {
    const mono = toMono(audio);
    expect(mono.channels.length).toBe(1);
    expect(Array.from(mono.channels[0])).toEqual([1, 0.75, 0.5, 0.25, 0]);
  });

  it("leaves an already-mono file alone", () => {
    const single = { sampleRate: 1000, channels: [new Float32Array([0.1, 0.2])] };
    const mono = toMono(single);
    expect(mono.channels[0][0]).toBeCloseTo(0.1, 6);
    expect(mono.channels[0][1]).toBeCloseTo(0.2, 6);
  });

  it("splits one mono file per channel", () => {
    const parts = splitChannels(audio);
    expect(parts.length).toBe(2);
    expect(Array.from(parts[1].channels[0])).toEqual([1, 1, 1, 1, 1]);
  });

  it("reverses without sharing buffers", () => {
    const flipped = reverse(audio);
    expect(Array.from(flipped.channels[0])).toEqual([-1, -0.5, 0, 0.5, 1]);
    expect(flipped.channels[0]).not.toBe(audio.channels[0]);
  });

  it("applies gain and clamps at full scale", () => {
    const louder = applyGain({ sampleRate: 1000, channels: [new Float32Array([0.6, -0.6])] }, 6);
    expect(louder.channels[0][0]).toBeCloseTo(1, 5); // 0.6 * 2 clips
    const quieter = applyGain({ sampleRate: 1000, channels: [new Float32Array([0.5])] }, -6);
    expect(quieter.channels[0][0]).toBeCloseTo(0.25, 2);
  });

  it("slices with clamped bounds", () => {
    expect(Array.from(sliceFrames(audio, 1, 3).channels[0])).toEqual([0.5, 0]);
    expect(Array.from(sliceFrames(audio, -5, 99).channels[0]).length).toBe(5);
    expect(Array.from(sliceFrames(audio, 4, 1).channels[0]).length).toBe(0);
  });

  it("halves the frame count at double speed", () => {
    const fast = changeSpeed(audio, 2);
    expect(fast.channels[0].length).toBe(2);
    expect(fast.channels[0][0]).toBeCloseTo(1, 5);
    expect(() => changeSpeed(audio, 0)).toThrow(/倍率/);
    expect(changeSpeed(audio, 1)).toBe(audio);
  });

  it("measures rms and handles silence", () => {
    expect(rmsDb({ sampleRate: 1000, channels: [new Float32Array([0.5, -0.5])] })).toBeCloseTo(-6.02, 1);
    expect(rmsDb({ sampleRate: 1000, channels: [new Float32Array([0, 0])] })).toBe(-Infinity);
  });
});

describe("id3 tags", () => {
  const audio = new Uint8Array(300).map((_, index) => (index * 7) & 0xff);

  it("writes then reads a v2.4 tag with utf-8 text", () => {
    const tagged = writeId3(audio, { title: "晴天", artist: "周杰伦", album: "叶惠美", year: "2003", track: "3/10" });
    expect(Array.from(tagged.subarray(0, 3))).toEqual([0x49, 0x44, 0x33]);
    const tag = readId3(tagged);
    expect(tag.present).toBe(true);
    expect(tag.version).toBe("2.4.0");
    expect(tag.fields.title).toBe("晴天");
    expect(tag.fields.artist).toBe("周杰伦");
    expect(tag.fields.track).toBe("3/10");
    expect(tag.audioStart).toBeGreaterThan(10);
  });

  it("keeps the audio payload byte-identical after tagging", () => {
    const tagged = writeId3(audio, { title: "x" });
    expect(Array.from(stripId3(tagged))).toEqual(Array.from(audio));
  });

  it("replaces an existing tag rather than stacking a second one", () => {
    const once = writeId3(audio, { title: "one", artist: "a" });
    const twice = writeId3(once, { title: "two" });
    const tag = readId3(twice);
    expect(tag.fields.title).toBe("two");
    expect(tag.fields.artist).toBeUndefined();
    expect(Array.from(stripId3(twice))).toEqual(Array.from(audio));
    // Only one "ID3" header may remain at the start.
    expect(twice[3]).toBe(4);
  });

  it("writes no tag when every field is empty", () => {
    const plain = writeId3(audio, { title: "  ", artist: "" });
    expect(Array.from(plain)).toEqual(Array.from(audio));
    expect(readId3(plain).present).toBe(false);
  });

  it("strips a trailing id3v1 block", () => {
    const withV1 = new Uint8Array(audio.length + 128);
    withV1.set(audio, 0);
    withV1.set(new TextEncoder().encode("TAG"), audio.length);
    withV1.set(new TextEncoder().encode("Old Title"), audio.length + 3);
    const tag = readId3(withV1);
    expect(tag.hasV1).toBe(true);
    expect(tag.fields.title).toBe("Old Title");
    expect(readId3v1(withV1).title).toBe("Old Title");
    expect(stripId3(withV1).length).toBe(audio.length);
  });

  it("reads a v2.3 tag with a utf-16 BOM", () => {
    const title = "中文标题";
    const text = new Uint8Array(1 + 2 + title.length * 2);
    text[0] = 1; // utf-16 with BOM
    text[1] = 0xff;
    text[2] = 0xfe;
    for (let index = 0; index < title.length; index += 1) {
      const code = title.charCodeAt(index);
      text[3 + index * 2] = code & 0xff;
      text[4 + index * 2] = code >> 8;
    }
    const frame = new Uint8Array(10 + text.length);
    frame.set(new TextEncoder().encode("TIT2"), 0);
    const size = text.length;
    frame[4] = (size >> 24) & 0xff;
    frame[5] = (size >> 16) & 0xff;
    frame[6] = (size >> 8) & 0xff;
    frame[7] = size & 0xff;
    frame.set(text, 10);
    const bodySize = frame.length;
    const header = new Uint8Array(10);
    header.set([0x49, 0x44, 0x33, 3, 0, 0], 0);
    header[6] = (bodySize >> 21) & 0x7f;
    header[7] = (bodySize >> 14) & 0x7f;
    header[8] = (bodySize >> 7) & 0x7f;
    header[9] = bodySize & 0x7f;
    const file = new Uint8Array(10 + bodySize + audio.length);
    file.set(header, 0);
    file.set(frame, 10);
    file.set(audio, 10 + bodySize);
    const tag = readId3(file);
    expect(tag.version).toBe("2.3.0");
    expect(tag.fields.title).toBe("中文标题");
    expect(tag.audioStart).toBe(10 + bodySize);
  });

  it("reads a comments frame without folding the description into the text", () => {
    const tagged = writeId3(audio, { comment: "录于 2026 年" });
    expect(readId3(tagged).fields.comment).toBe("录于 2026 年");
  });
});
