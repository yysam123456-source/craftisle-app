import { describe, expect, it } from "vitest";
import { checkCues, cueCps, linearRemap, parseSubtitles, serializeSubtitles, totalCueDurationMs, type Cue } from "../subtitle";
import { addTimecodes, framesToTimecode, parseTimecode, subtractTimecodes, timecodeToFrames } from "../timecode";
import { bandLevels, fftInPlace, hannWindow, hzToNote, peakBin, refinePeakHz, spectrumOf } from "../fft";

const srt = `1
00:00:01,000 --> 00:00:03,000
第一句

2
00:00:03,500 --> 00:00:05,000
第二句
`;

function cues(parsed: ReturnType<typeof parseSubtitles>): Cue[] {
  if (!parsed.ok) throw new Error("parse failed");
  return parsed.value;
}

describe("subtitle checks", () => {
  it("parses srt cues with millisecond times", () => {
    const list = cues(parseSubtitles(srt));
    expect(list.length).toBe(2);
    expect(list[0].startMs).toBe(1000);
    expect(list[1].endMs).toBe(5000);
  });

  it("flags overlaps and negative durations as errors", () => {
    const list: Cue[] = [
      { index: 1, startMs: 0, endMs: 3000, text: "a" },
      { index: 2, startMs: 2000, endMs: 2000, text: "b" },
    ];
    const issues = checkCues(list);
    expect(issues.some((issue) => issue.code === "overlap" && issue.level === "error")).toBe(true);
    expect(issues.some((issue) => issue.code === "negative-duration")).toBe(true);
  });

  it("flags unreadable density using characters per second", () => {
    const list: Cue[] = [{ index: 1, startMs: 0, endMs: 1000, text: "这是一句特别长的字幕内容需要读完" }];
    const issues = checkCues(list, { maxCps: 10 });
    expect(issues.some((issue) => issue.code === "reading-speed")).toBe(true);
    expect(cueCps(list[0])).toBeCloseTo(16, 5);
  });

  it("keeps a well-formed cue clean", () => {
    const list = cues(parseSubtitles(srt));
    expect(checkCues(list)).toEqual([]);
  });

  it("flags too many lines and overlong lines separately", () => {
    const list: Cue[] = [{ index: 1, startMs: 0, endMs: 3000, text: "a\nb\nc" }];
    const issues = checkCues(list, { maxLineLength: 5 });
    expect(issues.filter((issue) => issue.code === "too-many-lines").length).toBe(1);
    const long = checkCues([{ index: 1, startMs: 0, endMs: 3000, text: "abcdefgh" }], { maxLineLength: 5 });
    expect(long.some((issue) => issue.code === "line-too-long")).toBe(true);
  });

  it("detects a dangling short gap only when asked", () => {
    const list: Cue[] = [
      { index: 1, startMs: 0, endMs: 2000, text: "a" },
      { index: 2, startMs: 2050, endMs: 4000, text: "b" },
    ];
    expect(checkCues(list).some((issue) => issue.code === "short-gap")).toBe(false);
    expect(checkCues(list, { minGapMs: 100 }).some((issue) => issue.code === "short-gap")).toBe(true);
  });

  it("reports total cue duration without double counting overlaps", () => {
    expect(totalCueDurationMs(cues(parseSubtitles(srt)))).toBe(3500);
  });
});

describe("subtitle retiming", () => {
  it("shifts every cue by a constant offset", () => {
    const list = linearRemap(cues(parseSubtitles(srt)), 1000, 2000, 3500, 4500);
    expect(list[0].startMs).toBe(2000);
    expect(list[0].endMs).toBe(4000);
  });

  it("scales when the second anchor moves by a different amount", () => {
    // 1 s → 1 s, but 3.5 s → 4 s: the tail stretches, the head stays put.
    const list = linearRemap(cues(parseSubtitles(srt)), 1000, 1000, 3500, 4000);
    expect(list[0].startMs).toBe(1000);
    expect(list[1].startMs).toBe(4000);
    expect(list[1].endMs).toBe(5800);
  });

  it("refuses identical anchors instead of dividing by zero", () => {
    expect(() => linearRemap([], 5, 10, 5, 20)).toThrow(/参考时间点/);
  });

  it("never maps a cue below zero", () => {
    const list = linearRemap([{ index: 1, startMs: 100, endMs: 200, text: "a" }], 0, 0, 1000, 1000);
    expect(list[0].startMs).toBeGreaterThanOrEqual(0);
    const shifted = linearRemap([{ index: 1, startMs: 100, endMs: 200, text: "a" }], 0, -5000, 1000, -4000);
    expect(shifted[0].startMs).toBe(0);
    expect(shifted[0].endMs).toBeGreaterThan(0);
  });

  it("round-trips through the serialiser", () => {
    const list = cues(parseSubtitles(srt));
    const again = cues(parseSubtitles(serializeSubtitles(list, "srt")));
    expect(again.map((cue) => [cue.startMs, cue.endMs, cue.text])).toEqual(list.map((cue) => [cue.startMs, cue.endMs, cue.text]));
  });
});

describe("timecode", () => {
  it("parses colon and semicolon separators", () => {
    expect(parseTimecode("01:02:03:04")).toEqual({ hours: 1, minutes: 2, seconds: 3, frames: 4, dropFrame: false });
    expect(parseTimecode("01:02:03;04")?.dropFrame).toBe(true);
    expect(parseTimecode("02:03.04")).toEqual({ hours: 0, minutes: 2, seconds: 3, frames: 4, dropFrame: false });
    expect(parseTimecode("nonsense")).toBeNull();
  });

  it("converts an hour of drop-frame to 107892 frames, not 108000", () => {
    const tc = parseTimecode("01:00:00;00")!;
    expect(timecodeToFrames(tc, 29.97)).toBe(107892);
    expect(timecodeToFrames(parseTimecode("01:00:00:00")!, 30)).toBe(108000);
  });

  it("round-trips every label of the first two minutes", () => {
    for (let frames = 0; frames < 3600; frames += 1) {
      const label = framesToTimecode(frames, 29.97, true);
      const parsed = parseTimecode(label)!;
      expect(parsed.dropFrame).toBe(true);
      expect(timecodeToFrames(parsed, 29.97)).toBe(frames);
      // Labels ;00 and ;01 are illegal at every minute boundary except tens.
      const atBoundary = label.slice(6, 8) === "00" && label.slice(9) === "00" && Number(label.slice(3, 5)) % 10 !== 0;
      const nearBoundary = label.slice(6, 8) === "00" && Number(label.slice(9)) <= 1 && Number(label.slice(3, 5)) % 10 !== 0;
      expect(atBoundary || nearBoundary).toBe(false);
    }
  });

  it("puts frame 1800 at 00:01:00;02, skipping the dropped labels", () => {
    expect(framesToTimecode(1799, 29.97, true)).toBe("00:00:59;29");
    expect(framesToTimecode(1800, 29.97, true)).toBe("00:01:00;02");
    expect(framesToTimecode(17982, 29.97, true)).toBe("00:10:00;00");
  });

  it("adds and subtracts without going negative", () => {
    const a = parseTimecode("00:01:00:00")!;
    const b = parseTimecode("00:00:30:12")!;
    expect(addTimecodes(a, b, 30)).toBe("00:01:30:12");
    expect(subtractTimecodes(b, a, 30)).toBe("00:00:00:00");
    expect(subtractTimecodes(a, b, 30)).toBe("00:00:29:18");
  });
});

describe("fft", () => {
  it("rejects non power-of-two sizes", () => {
    expect(() => hannWindow(1000)).toThrow(/2 的幂/);
    expect(() => fftInPlace(new Float32Array(6), new Float32Array(6))).toThrow(/2 的幂/);
  });

  it("reads a bin-centred sine at 0 dBFS", () => {
    const size = 2048;
    const rate = 44100;
    const bin = 64;
    const hz = (bin * rate) / size;
    const samples = new Float32Array(size);
    for (let index = 0; index < size; index += 1) samples[index] = Math.sin((2 * Math.PI * hz * index) / rate);
    const spectrum = spectrumOf(samples, rate, size);
    const peak = peakBin(spectrum);
    expect(peak.bin).toBe(bin);
    expect(peak.db).toBeGreaterThan(-0.6);
    expect(peak.db).toBeLessThan(0.4);
  });

  it("refines an off-centre tone to within a few Hz", () => {
    const size = 2048;
    const rate = 44100;
    const samples = new Float32Array(size);
    for (let index = 0; index < size; index += 1) samples[index] = 0.5 * Math.sin((2 * Math.PI * 1000 * index) / rate);
    const spectrum = spectrumOf(samples, rate, size);
    const peak = peakBin(spectrum);
    const refined = refinePeakHz(spectrum, peak.bin);
    expect(Math.abs(refined - 1000)).toBeLessThan(5);
  });

  it("shows a DC offset in bin zero and nothing else", () => {
    const spectrum = spectrumOf(new Float32Array(1024).fill(0.5), 48000, 1024);
    expect(spectrum.db[0]).toBeGreaterThan(spectrum.db[10]);
    expect(spectrum.db[0]).toBeGreaterThan(spectrum.db[100]);
  });

  it("separates octave bands", () => {
    const size = 4096;
    const rate = 48000;
    const samples = new Float32Array(size);
    for (let index = 0; index < size; index += 1) samples[index] = Math.sin((2 * Math.PI * 1000 * index) / rate);
    const levels = bandLevels(spectrumOf(samples, rate, size));
    const oneK = levels.find((item) => item.band.label === "1 kHz")!;
    const low = levels.find((item) => item.band.label === "63 Hz")!;
    expect(oneK.db).toBeGreaterThan(low.db + 20);
  });

  it("names notes to the nearest cent", () => {
    expect(hzToNote(440).note).toBe("A");
    expect(hzToNote(440).octave).toBe(4);
    expect(hzToNote(261.63).note).toBe("C");
    expect(hzToNote(440 * Math.pow(2, 1 / 1200)).cents).toBe(1);
  });
});
