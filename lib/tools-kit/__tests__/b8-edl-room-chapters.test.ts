import { describe, expect, it } from "vitest";
import { parseEdl, rowsToCsv, summarize, toRows, timecodeFrames } from "../edl";
import { rt60, verdict, absorptionForTarget } from "../room-acoustics";
import { fillEnds, formatStamp, parseChapterText, toFfmetadata, toShowNotes } from "../podcast-chapters";
import { detectTempo } from "../tempo";
import { splitByCues } from "../cue-split";
import { mergeBilingual, parseSubtitles } from "../subtitle";
import { writeId3WithChapters } from "../id3";
import { readId3 } from "../id3";

const EDL = `TITLE: Demo reel
001  AX       V     C        00:00:00:00 00:00:05:12 01:00:00:00 01:00:05:12
* FROM CLIP NAME: opening.mov
002  BX       V     D    024 00:00:10:00 00:00:14:00 01:00:05:12 01:00:09:12
* FROM CLIP NAME: interview_A.mov
* COMMENT: graded
003  AX       A     C        00:00:00:00 00:00:09:12 01:00:05:12 01:00:15:00
`;

describe("CMX 3600 parse", () => {
  const doc = parseEdl(EDL, 25);

  it("reads title and events", () => {
    expect(doc.title).toBe("Demo reel");
    expect(doc.events).toHaveLength(3);
    expect(doc.warnings).toHaveLength(0);
  });

  it("attaches clip names and comments", () => {
    expect(doc.events[0].clipName).toBe("opening.mov");
    expect(doc.events[1].clipName).toBe("interview_A.mov");
    expect(doc.events[1].comments).toContain("COMMENT: graded");
  });

  it("classifies transitions", () => {
    expect(doc.events[0].transition).toBe("cut");
    expect(doc.events[1].transition).toBe("dissolve");
    expect(doc.events[1].transitionFrames).toBe(24);
    expect(doc.events[0].transitionFrames).toBeNull();
  });

  it("computes durations in frames and seconds", () => {
    const rows = toRows(doc);
    expect(rows[0].durationFrames).toBe(137);
    expect(rows[0].durationSeconds).toBeCloseTo(5.48, 2);
    expect(summarize(doc)).toEqual({ events: 3, cuts: 2, dissolves: 1, totalFrames: 137 + 100 + 237 });
  });

  it("handles drop-frame timecodes", () => {
    expect(timecodeFrames("00:01:00;02", 29.97)).toBe(1800);
    expect(timecodeFrames("00:01:00;00", 29.97)).toBeGreaterThan(1790);
  });

  it("escapes CSV cells", () => {
    const csv = rowsToCsv([{ ...toRows(doc)[0], clipName: 'a,b"c' }]);
    expect(csv.split("\n")[0]).toContain("source_in");
    expect(csv.split("\n")[1]).toContain('"a,b""c"');
  });

  it("warns when nothing parses", () => {
    expect(parseEdl("hello").warnings.at(-1)).toContain("不像 CMX 3600");
  });
});

describe("reverberation time", () => {
  it("matches Sabine for a single surface", () => {
    const result = rt60([{ id: "s1", label: "carpet", area: 100, materialId: "carpet-thick" }], 90);
    // 0.161 * 90 / (100 * 0.69) at 1 kHz
    expect(result.bands[3].seconds).toBeCloseTo(0.21, 2);
    expect(result.totalSurface).toBe(100);
  });

  it("Eyring predicts a shorter decay than Sabine at high absorption", () => {
    const surface = [{ id: "s1", label: "foam", area: 50, materialId: "acoustic-foam" }];
    const sabine = rt60(surface, 60, "sabine");
    const eyring = rt60(surface, 60, "eyring");
    expect(eyring.mid).toBeLessThan(sabine.mid);
    expect(eyring.method).toBe("eyring");
  });

  it("returns zero without volume or surface", () => {
    expect(rt60([], 0).mid).toBe(0);
    expect(rt60([{ id: "s", label: "x", area: 10, materialId: "brick" }], 0).bands[0].seconds).toBe(0);
  });

  it("computes absorption needed for a target", () => {
    expect(absorptionForTarget(90, 0.5)).toBeCloseTo(28.98, 1);
    expect(absorptionForTarget(0, 0.5)).toBe(0);
  });

  it("judges against a target range", () => {
    expect(verdict(0.5, [0.4, 0.6])).toBe("ok");
    expect(verdict(0.3, [0.4, 0.6])).toBe("dry");
    expect(verdict(0.9, [0.4, 0.6])).toBe("live");
  });
});

describe("podcast chapters", () => {
  it("parses mm:ss and hh:mm:ss", () => {
    const { chapters, warnings } = parseChapterText("00:00 Intro\n01:30 - Part one\n1:02:03: Outro");
    expect(chapters.map((chapter) => chapter.startMs)).toEqual([0, 90_000, 3_723_000]);
    expect(chapters[1].title).toBe("Part one");
    expect(warnings).toHaveLength(0);
  });

  it("warns on non-increasing timestamps and untitled lines", () => {
    const { warnings } = parseChapterText("05:00 Late\n02:00 Early\n03:00");
    expect(warnings.some((line) => line.includes("没有递增"))).toBe(true);
    expect(warnings.some((line) => line.includes("没有标题"))).toBe(true);
  });

  it("fills ends from the next chapter or the total", () => {
    const filled = fillEnds([{ startMs: 0, title: "a" }, { startMs: 30_000, title: "b" }], 90_000);
    expect(filled[0].endMs).toBe(30_000);
    expect(filled[1].endMs).toBe(90_000);
  });

  it("escapes ffmetadata syntax", () => {
    const text = toFfmetadata([{ startMs: 0, endMs: 1000, title: "a=b;c" }], { title: "Ep 1" });
    expect(text.startsWith(";FFMETADATA1")).toBe(true);
    expect(text).toContain("title=a\\=b\\;c");
    expect(text).toContain("TIMEBASE=1/1000");
  });

  it("formats show notes with hours when needed", () => {
    const chapters = [{ startMs: 0, endMs: 1000, title: "Intro" }, { startMs: 3_723_000, endMs: 3_730_000, title: "Outro" }];
    expect(toShowNotes(chapters)).toBe("00:00 Intro\n01:02:03 Outro");
    expect(formatStamp(90_000)).toBe("01:30");
  });
});

describe("ID3 chapters", () => {
  it("writes CHAP and CTOC frames into a v2.4 tag", () => {
    const audio = new Uint8Array([0x52, 0x49, 0x46, 0x46, 0, 0, 0, 0, 0x57, 0x41, 0x56, 0x45]);
    const tagged = writeId3WithChapters(
      audio,
      { title: "Ep 12", artist: "Me" },
      [
        { startMs: 0, endMs: 60_000, title: "Intro" },
        { startMs: 60_000, endMs: 120_000, title: "Part 1" },
      ],
    );
    const text = new TextDecoder("latin1").decode(tagged);
    expect(tagged[0]).toBe(0x49);
    expect(tagged[3]).toBe(4);
    expect(text).toContain("CHAP");
    expect(text).toContain("CTOC");
    expect(text).toContain("Intro");
    const parsed = readId3(tagged);
    expect(parsed.fields.title).toBe("Ep 12");
  });
});

describe("tempo detection", () => {
  it("finds 120 BPM in a click track", () => {
    const rate = 44100;
    const seconds = 8;
    const samples = new Float32Array(rate * seconds);
    const interval = rate * 0.5;
    for (let beat = 0; beat * interval < samples.length - 2000; beat += 1) {
      const start = Math.round(beat * interval);
      for (let index = 0; index < 1000; index += 1) {
        samples[start + index] = Math.sin((index / 1000) * Math.PI) * 0.8;
      }
    }
    const result = detectTempo({ sampleRate: rate, channels: [samples] });
    expect(result.bpm).toBeGreaterThan(115);
    expect(result.bpm).toBeLessThan(125);
    expect(result.candidates.length).toBeGreaterThan(0);
  });

  it("returns zero for silence", () => {
    const result = detectTempo({ sampleRate: 44100, channels: [new Float32Array(44100)] });
    expect(result.bpm).toBe(0);
  });
});

describe("cue split and bilingual merge", () => {
  it("splits audio at cue boundaries", () => {
    const rate = 8000;
    const audio = { sampleRate: rate, channels: [new Float32Array(rate * 2).fill(0.1)] };
    const segments = splitByCues(audio, [
      { startMs: 0, endMs: 1000, title: "one" },
      { startMs: 1000, endMs: 2000, title: "two: 2" },
    ]);
    expect(segments).toHaveLength(2);
    expect(segments[0].audio.channels[0].length).toBe(rate);
    expect(segments[1].name).toBe("02 two- 2");
  });

  it("drops empty cues when splitting", () => {
    const audio = { sampleRate: 8000, channels: [new Float32Array(8000)] };
    expect(splitByCues(audio, [{ startMs: 500, endMs: 500, title: "x" }])).toHaveLength(0);
  });

  it("merges by overlap, not by index", () => {
    const primary = parseSubtitles("1\n00:00:00,000 --> 00:00:02,000\nHello\n\n2\n00:00:02,000 --> 00:00:04,000\nWorld\n", "srt");
    const secondary = parseSubtitles("1\n00:00:00,000 --> 00:00:02,000\nBonjour\n\n2\n00:00:02,000 --> 00:00:04,000\nMonde\n", "srt");
    if (!primary.ok || !secondary.ok) throw new Error("parse failed");
    const merged = mergeBilingual(primary.value, secondary.value);
    expect(merged[0].text).toBe("Hello\nBonjour");
    expect(merged[1].text).toBe("World\nMonde");
    expect(merged[1].index).toBe(2);
  });

  it("keeps unmatched secondary cues when asked", () => {
    const primary = parseSubtitles("1\n00:00:00,000 --> 00:00:01,000\nA\n", "srt");
    const secondary = parseSubtitles("1\n00:00:00,000 --> 00:00:01,000\nalpha\n\n2\n00:00:05,000 --> 00:00:06,000\nbeta\n", "srt");
    if (!primary.ok || !secondary.ok) throw new Error("parse failed");
    const merged = mergeBilingual(primary.value, secondary.value, { keepUnmatched: true, primaryFirst: false });
    expect(merged).toHaveLength(2);
    expect(merged[0].text).toBe("alpha\nA");
    expect(merged[1].text).toBe("beta");
    expect(merged[1].index).toBe(2);
  });
});
