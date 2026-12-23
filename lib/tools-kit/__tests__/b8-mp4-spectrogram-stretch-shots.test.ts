import { describe, expect, it } from "vitest";
import { mp4Info, readBoxes, stripMp4Metadata } from "../mp4";
import { binToHz, computeSpectrogram, hzToBin, spectrogramToRgba } from "../spectrogram";
import { pitchShift, semitonesToRatio, timeStretch } from "../stretch";
import { parseShotList, shotTotals, toCsv, toMarkdown } from "../shot-list";
import type { AudioData } from "../wav";

/* ---------- synthetic MP4 ---------- */

function u32(value: number): Uint8Array {
  const out = new Uint8Array(4);
  new DataView(out.buffer).setUint32(0, value >>> 0);
  return out;
}

function box(type: string, payload: Uint8Array): Uint8Array {
  const out = new Uint8Array(8 + payload.length);
  new DataView(out.buffer).setUint32(0, out.length);
  for (let index = 0; index < 4; index += 1) out[4 + index] = type.charCodeAt(index) & 0xff;
  out.set(payload, 8);
  return out;
}

function concat(...parts: Uint8Array[]): Uint8Array {
  const total = parts.reduce((sum, part) => sum + part.length, 0);
  const out = new Uint8Array(total);
  let offset = 0;
  for (const part of parts) {
    out.set(part, offset);
    offset += part.length;
  }
  return out;
}

function textAtom(type: string, text: string): Uint8Array {
  const body = new Uint8Array(text.length);
  for (let index = 0; index < text.length; index += 1) body[index] = text.charCodeAt(index) & 0xff;
  return box(type, concat(new Uint8Array([0, body.length]), body));
}

const META_TEXT = "Craftisle Test";

function buildSample(): { file: Uint8Array; mdatPayloadStart: number; udtaSize: number } {
  const ftyp = box("ftyp", concat(new Uint8Array([0x69, 0x73, 0x6f, 0x6d]), u32(0x200), new Uint8Array([0x69, 0x73, 0x6f, 0x6d, 0x69, 0x73, 0x6f, 0x32])));
  const mvhdPayload = concat(new Uint8Array(4), u32(3600000000), u32(3600000000), u32(1000), u32(5000), new Uint8Array(80));
  const mvhd = box("mvhd", mvhdPayload);
  const udta = box("udta", textAtom("\u00a9too", META_TEXT));

  const buildMoov = (chunkOffset: number): Uint8Array => {
    const stco = box("stco", concat(new Uint8Array(4), u32(1), u32(chunkOffset)));
    const stbl = box("stbl", stco);
    const minf = box("minf", stbl);
    const mdia = box("mdia", minf);
    const trak = box("trak", mdia);
    return box("moov", concat(mvhd, udta, trak));
  };

  const probe = buildMoov(0);
  const mdatPayloadStart = ftyp.length + probe.length + 8;
  const moov = buildMoov(mdatPayloadStart);
  const payload = new Uint8Array(16).fill(0xab);
  const mdat = box("mdat", payload);
  return { file: concat(ftyp, moov, mdat), mdatPayloadStart, udtaSize: udta.length };
}

function chunkOffsetOf(bytes: Uint8Array): number {
  const moov = readBoxes(bytes).find((entry) => entry.type === "moov")!;
  const trak = readBoxes(bytes, moov.start + moov.header, moov.start + moov.size).find((entry) => entry.type === "trak")!;
  const mdia = readBoxes(bytes, trak.start + trak.header, trak.start + trak.size).find((entry) => entry.type === "mdia")!;
  const minf = readBoxes(bytes, mdia.start + mdia.header, mdia.start + mdia.size).find((entry) => entry.type === "minf")!;
  const stbl = readBoxes(bytes, minf.start + minf.header, minf.start + minf.size).find((entry) => entry.type === "stbl")!;
  const stco = readBoxes(bytes, stbl.start + stbl.header, stbl.start + stbl.size).find((entry) => entry.type === "stco")!;
  return new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength).getUint32(stco.start + stco.header + 8);
}

describe("mp4 metadata strip", () => {
  const sample = buildSample();

  it("reads brands and udta tags", () => {
    const info = mp4Info(sample.file);
    expect(info.majorBrand).toBe("isom");
    expect(info.durationSeconds).toBeCloseTo(5, 6);
    expect(info.tags["(c)too"]).toBe(META_TEXT);
  });

  it("drops udta and keeps the payload", () => {
    const result = stripMp4Metadata(sample.file);
    expect(result.removed.map((entry) => entry.type)).toEqual(["udta"]);
    expect(result.bytes.length).toBe(sample.file.length - sample.udtaSize);
    expect(mp4Info(result.bytes).tags).toEqual({});
    const mdat = readBoxes(result.bytes).find((entry) => entry.type === "mdat")!;
    const payload = result.bytes.subarray(mdat.start + 8, mdat.start + mdat.size);
    expect(Array.from(payload)).toEqual(Array.from(new Uint8Array(16).fill(0xab)));
  });

  it("rewrites the chunk offset after the shrink", () => {
    const result = stripMp4Metadata(sample.file);
    expect(chunkOffsetOf(sample.file)).toBe(sample.mdatPayloadStart);
    expect(chunkOffsetOf(result.bytes)).toBe(sample.mdatPayloadStart - sample.udtaSize);
  });

  it("rejects non-MP4 input", () => {
    expect(() => stripMp4Metadata(new Uint8Array(32))).toThrow(/ftyp/);
  });
});

/* ---------- spectrogram ---------- */

function sine(hz: number, seconds: number, sampleRate = 44100, amplitude = 0.5): AudioData {
  const frames = Math.round(seconds * sampleRate);
  const samples = new Float32Array(frames);
  for (let index = 0; index < frames; index += 1) samples[index] = amplitude * Math.sin((2 * Math.PI * hz * index) / sampleRate);
  return { sampleRate, channels: [samples] };
}

function zeroCrossings(audio: AudioData): number {
  const samples = audio.channels[0];
  let count = 0;
  for (let index = 1; index < samples.length; index += 1) {
    if ((samples[index - 1] < 0 && samples[index] >= 0) || (samples[index - 1] >= 0 && samples[index] < 0)) count += 1;
  }
  return count;
}

describe("spectrogram", () => {
  it("puts a 1 kHz tone in the right bin", () => {
    const spec = computeSpectrogram(sine(1000, 0.5), { size: 1024 });
    expect(spec.bins).toBe(512);
    expect(spec.frames).toBeGreaterThan(10);
    const expected = hzToBin(spec, 1000);
    let best = 0;
    let bestDb = -Infinity;
    for (let bin = 0; bin < spec.bins; bin += 1) {
      if (spec.data[bin] > bestDb) {
        bestDb = spec.data[bin];
        best = bin;
      }
    }
    expect(Math.abs(best - expected)).toBeLessThanOrEqual(1);
    expect(Math.abs(binToHz(spec, best) - 1000)).toBeLessThanOrEqual(43);
  });

  it("caps the frame count and paints pixels", () => {
    const spec = computeSpectrogram(sine(440, 2), { size: 512, maxFrames: 64 });
    expect(spec.frames).toBeLessThanOrEqual(64);
    const rgba = spectrogramToRgba(spec, 8, 6);
    expect(rgba.length).toBe(8 * 6 * 4);
    expect(rgba[3]).toBe(255);
  });
});

describe("time stretch and pitch shift", () => {
  const tone = sine(220, 1);

  it("halves the length at rate 2", () => {
    const out = timeStretch(tone, 2);
    expect(out.channels[0].length).toBeGreaterThan(tone.channels[0].length * 0.47);
    expect(out.channels[0].length).toBeLessThan(tone.channels[0].length * 0.53);
  });

  it("doubles the length at rate 0.5", () => {
    const out = timeStretch(tone, 0.5);
    expect(out.channels[0].length).toBeGreaterThan(tone.channels[0].length * 1.9);
    expect(out.channels[0].length).toBeLessThan(tone.channels[0].length * 2.1);
  });

  it("shifts pitch an octave without changing duration", () => {
    const out = pitchShift(tone, 12);
    const durationRatio = out.channels[0].length / tone.channels[0].length;
    expect(durationRatio).toBeGreaterThan(0.95);
    expect(durationRatio).toBeLessThan(1.05);
    const crossings = zeroCrossings(out) / zeroCrossings(tone);
    expect(crossings).toBeGreaterThan(1.7);
    expect(crossings).toBeLessThan(2.3);
  });

  it("knows its ratios", () => {
    expect(semitonesToRatio(12)).toBeCloseTo(2, 6);
    expect(semitonesToRatio(-12)).toBeCloseTo(0.5, 6);
  });
});

describe("shot list", () => {
  const text = [
    "number,description,lens,movement,seconds,notes",
    "1,城市航拍,24mm,drone,6.5,开机",
    "2,人物入场,50mm,handheld,4,\"对白, 近景\"",
    "3,产品特写,100mm,static,2.5,",
  ].join("\n");

  it("parses csv rows with quoted commas", () => {
    const parsed = parseShotList(text);
    expect(parsed.shots).toHaveLength(3);
    expect(parsed.shots[1].description).toBe("人物入场");
    expect(parsed.shots[1].notes).toBe("对白, 近景");
    expect(parsed.issues).toEqual([]);
  });

  it("totals duration and movement mix", () => {
    const totals = shotTotals(parseShotList(text).shots);
    expect(totals.count).toBe(3);
    expect(totals.seconds).toBeCloseTo(13, 6);
    expect(totals.average).toBeCloseTo(13 / 3, 6);
    expect(totals.byMovement.drone).toBe(1);
  });

  it("exports csv and markdown", () => {
    const shots = parseShotList(text).shots;
    const csv = toCsv(shots);
    expect(csv.split("\n")[0]).toBe("number,description,lens,movement,seconds,notes");
    expect(csv).toContain('"对白, 近景"');
    const markdown = toMarkdown(shots, "测试分镜");
    expect(markdown).toContain("# 测试分镜");
    expect(markdown.split("\n").filter((line) => line.startsWith("| 1 |"))).toHaveLength(1);
  });

  it("accepts tab separated rows without a header", () => {
    const parsed = parseShotList("1\t开场\t35mm\tstatic\t3\t");
    expect(parsed.shots).toHaveLength(1);
    expect(parsed.shots[0].seconds).toBe(3);
  });
});
