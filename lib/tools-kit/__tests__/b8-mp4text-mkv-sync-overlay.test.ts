import { describe, expect, it } from "vitest";
import { extractTextTracks } from "../mp4-text";
import { extractMkvSubtitles, parseMkv } from "../mkv";
import { audioEnvelope, findLag, frameBrightness, resample } from "../av-sync";
import { extensionForMime, wrapTextLines } from "../overlay";

/* ---------- tiny builders so the parsers are tested against real bytes ---------- */

function bytes(...parts: (number[] | Uint8Array)[]): Uint8Array {
  const length = parts.reduce((sum, part) => sum + part.length, 0);
  const out = new Uint8Array(length);
  let at = 0;
  for (const part of parts) {
    out.set(part instanceof Uint8Array ? part : Uint8Array.from(part), at);
    at += part.length;
  }
  return out;
}

function u32(value: number): Uint8Array {
  return Uint8Array.from([(value >>> 24) & 0xff, (value >>> 16) & 0xff, (value >>> 8) & 0xff, value & 0xff]);
}

function u16(value: number): Uint8Array {
  return Uint8Array.from([(value >> 8) & 0xff, value & 0xff]);
}

function ascii(text: string): Uint8Array {
  return Uint8Array.from([...text].map((char) => char.charCodeAt(0)));
}

function box(type: string, ...payload: Uint8Array[]): Uint8Array {
  const body = bytes(...payload);
  return bytes(u32(body.length + 8), ascii(type), body);
}

function fullBox(type: string, version: number, body: Uint8Array): Uint8Array {
  return box(type, Uint8Array.from([version, 0, 0, 0]), body);
}

/** One 1-second tx3g sample per cue, two samples in one chunk. */
function buildMp4(texts: string[], offset: number): Uint8Array {
  const samples = texts.map((text) => bytes(u16(text.length), ascii(text)));
  const sizes = samples.map((sample) => sample.length);
  const stsdPayload = bytes(u32(1), box("tx3g", u32(0), ascii("\0\0\0\0")));
  const stbl = box(
    "stbl",
    fullBox("stsd", 0, stsdPayload),
    fullBox("stts", 0, bytes(u32(1), u32(texts.length), u32(1000))),
    fullBox("stsc", 0, bytes(u32(1), u32(1), u32(texts.length), u32(1))),
    fullBox("stsz", 0, bytes(u32(0), u32(texts.length), ...sizes.map(u32))),
    fullBox("stco", 0, bytes(u32(1), u32(offset))),
  );
  const trak = box(
    "trak",
    fullBox("tkhd", 0, bytes(u32(0), u32(0), u32(1), u32(0), u32(2000), u32(0), u32(0), u32(0), u32(0))),
    box(
      "mdia",
      fullBox("mdhd", 0, bytes(u32(0), u32(0), u32(1000), u32(2000), u16(0x55c4), u16(0))),
      fullBox("hdlr", 0, bytes(u32(0), ascii("sbtl"), u32(0), u32(0), u32(0), Uint8Array.from([0]))),
      box("minf", stbl),
    ),
  );
  return box("moov", trak);
}

function mp4Fixture(texts: string[]): Uint8Array {
  const ftyp = box("ftyp", ascii("isom"), u32(0), ascii("isomiso2"));
  const empty = buildMp4(texts, 0);
  const dataOffset = ftyp.length + empty.length + 8;
  const moov = buildMp4(texts, dataOffset);
  const mdatPayload = bytes(...texts.map((text) => bytes(u16(text.length), ascii(text))));
  return bytes(ftyp, moov, box("mdat", mdatPayload));
}

/* ---------- EBML helpers ---------- */

function vint8(value: number): Uint8Array {
  const out = new Uint8Array(8);
  out[0] = 0x01;
  let rest = value;
  for (let index = 7; index >= 1; index -= 1) {
    out[index] = rest & 0xff;
    rest = Math.floor(rest / 256);
  }
  return out;
}

function el(id: number[], payload: Uint8Array): Uint8Array {
  return bytes(Uint8Array.from(id), vint8(payload.length), payload);
}

function buildMkv(): Uint8Array {
  const info = el([0x15, 0x49, 0xa9, 0x66], el([0x2a, 0xd7, 0xb1], Uint8Array.from([0x0f, 0x42, 0x40])));
  const trackEntry = el(
    [0xae],
    bytes(
      el([0xd7], Uint8Array.from([0x02])),
      el([0x83], Uint8Array.from([0x11])),
      el([0x86], ascii("S_TEXT/UTF8")),
      el([0x22, 0xb5, 0x9c], ascii("eng")),
    ),
  );
  const tracks = el([0x16, 0x54, 0xae, 0x6b], trackEntry);
  const block = (relative: number, text: string) =>
    el([0xa3], bytes(Uint8Array.from([0x82]), u16(relative), Uint8Array.from([0x80]), ascii(text)));
  const clusterOne = el(
    [0x1f, 0x43, 0xb6, 0x75],
    bytes(el([0xe7], Uint8Array.from([0x00])), block(0, "Hi")),
  );
  const clusterTwo = el(
    [0x1f, 0x43, 0xb6, 0x75],
    bytes(el([0xe7], Uint8Array.from([0x05, 0xdc])), block(0, "There")),
  );
  const segment = el([0x18, 0x53, 0x80, 0x67], bytes(info, tracks, clusterOne, clusterTwo));
  const header = el([0x1a, 0x45, 0xdf, 0xa3], el([0x42, 0x86], Uint8Array.from([0x01])));
  return bytes(header, segment);
}

describe("mp4 text track", () => {
  it("reads tx3g samples into cues with timings from stts", () => {
    const result = extractTextTracks(mp4Fixture(["Hello", "World!"]));
    expect(result.tracks).toHaveLength(1);
    expect(result.tracks[0].format).toBe("tx3g");
    expect(result.tracks[0].handler).toBe("sbtl");
    expect(result.cues).toEqual([
      { startMs: 0, endMs: 1000, text: "Hello" },
      { startMs: 1000, endMs: 2000, text: "World!" },
    ]);
  });

  it("warns instead of throwing when there is no moov", () => {
    const result = extractTextTracks(box("ftyp", ascii("isom")));
    expect(result.cues).toHaveLength(0);
    expect(result.warnings[0]).toContain("moov");
  });

  it("does not read past a truncated sample table", () => {
    const bytesIn = mp4Fixture(["A"]);
    const result = extractTextTracks(bytesIn.subarray(0, bytesIn.length - 4));
    expect(result.cues.length).toBeLessThanOrEqual(1);
  });
});

describe("mkv", () => {
  it("lists the text track", () => {
    const info = parseMkv(buildMkv());
    expect(info.tracks).toHaveLength(1);
    expect(info.tracks[0]).toMatchObject({ number: 2, type: 17, codec: "S_TEXT/UTF8", language: "eng" });
    expect(info.timecodeScaleMs).toBe(1);
    expect(info.clusters).toBe(2);
  });

  it("turns blocks into cues, closing each one with the next start", () => {
    const { cues, warnings } = extractMkvSubtitles(buildMkv(), 2);
    expect(cues).toEqual([
      { startMs: 0, endMs: 1500, text: "Hi" },
      { startMs: 1500, endMs: 3500, text: "There" },
    ]);
    expect(warnings).toEqual([]);
  });

  it("reports a missing track rather than guessing", () => {
    const { cues, warnings } = extractMkvSubtitles(buildMkv(), 9);
    expect(cues).toHaveLength(0);
    expect(warnings[0]).toContain("轨");
  });
});

describe("av sync", () => {
  it("measures a click where it was placed", () => {
    const rate = 44100;
    const samples = new Float32Array(rate);
    for (let index = 0; index < 441; index += 1) samples[Math.floor(rate / 2) + index] = 0.9;
    const envelope = audioEnvelope(samples, rate, 10);
    expect(envelope).toHaveLength(100);
    const loudest = envelope.indexOf(Math.max(...envelope));
    expect(loudest).toBeGreaterThanOrEqual(49);
    expect(loudest).toBeLessThanOrEqual(51);
  });

  it("finds the lag between a sound spike and a picture spike", () => {
    const audio = Array.from({ length: 60 }, (_, index) => (index === 10 ? 12 : 0));
    const video = Array.from({ length: 60 }, (_, index) => (index === 13 ? 9 : 0));
    const result = findLag(audio, video, 10, 100);
    expect(result.lagMs).toBe(30);
    expect(result.score).toBeGreaterThan(0.9);
  });

  it("resamples to a fixed grid and averages brightness", () => {
    expect(resample([0, 10, 20, 30], 2)).toEqual([5, 25]);
    expect(frameBrightness(Uint8Array.from([255, 255, 255, 255]))).toBeCloseTo(255, 5);
    expect(frameBrightness(Uint8Array.from([0, 0, 0, 255]))).toBe(0);
  });
});

describe("overlay", () => {
  const measure = (line: string) => line.length * 10;

  it("wraps on the measured width", () => {
    expect(wrapTextLines("hello world foo", 100, measure)).toEqual(["hello", "world foo"]);
  });

  it("breaks a single word that cannot fit", () => {
    expect(wrapTextLines("abcdefghijkl", 50, measure)).toEqual(["abcde", "fghij", "kl"]);
  });

  it("keeps explicit newlines", () => {
    expect(wrapTextLines("one\ntwo", 200, measure)).toEqual(["one", "two"]);
  });

  it("maps recorder mime types to extensions", () => {
    expect(extensionForMime("video/webm;codecs=vp9")).toBe("webm");
    expect(extensionForMime("video/mp4")).toBe("mp4");
    expect(extensionForMime("")).toBe("bin");
  });
});
