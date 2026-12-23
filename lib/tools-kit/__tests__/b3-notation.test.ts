import { describe, expect, it } from "vitest";
import { abcLength, clefFromKey, durationCode, parseAbc, parseMusicXml, scoreBeats, systems } from "@/lib/tools-kit/notation";

const ABC = `X:1
T:Test Tune
C:A. Composer
M:3/4
L:1/8
K:D
d e f | g a b |`;

describe("abcLength", () => {
  it("handles whole, doubled, halved and ratio lengths", () => {
    expect(abcLength("")).toBe(1);
    expect(abcLength("2")).toBe(2);
    expect(abcLength("/2")).toBe(0.5);
    expect(abcLength("3/2")).toBe(1.5);
    expect(abcLength("/")).toBe(0.5);
  });
});

describe("durationCode", () => {
  it("maps beats to VexFlow durations, dotted included", () => {
    expect(durationCode(4)).toBe("w");
    expect(durationCode(2)).toBe("h");
    expect(durationCode(1.5)).toBe("qd");
    expect(durationCode(1)).toBe("q");
    expect(durationCode(0.75)).toBe("8d");
    expect(durationCode(0.5)).toBe("8");
    expect(durationCode(0.25)).toBe("16");
  });

  it("snaps unusual lengths to the nearest supported value", () => {
    expect(durationCode(0.9)).toBe("q");
    expect(durationCode(0.52)).toBe("8");
  });
});

describe("clefFromKey", () => {
  it("reads clefs from the K: line", () => {
    expect(clefFromKey("D")).toBe("treble");
    expect(clefFromKey("Clef=Bass")).toBe("bass");
    expect(clefFromKey("C clef")).toBe("alto");
    expect(clefFromKey("F")).toBe("treble");
  });
});

describe("parseAbc", () => {
  const score = parseAbc(ABC);

  it("reads the headers", () => {
    expect(score.title).toBe("Test Tune");
    expect(score.composer).toBe("A. Composer");
    expect(score.meter).toEqual([3, 4]);
    expect(score.keySignature).toBe("D");
    expect(score.clef).toBe("treble");
  });

  it("splits bars into measures and keeps octaves", () => {
    expect(score.measures).toHaveLength(2);
    expect(score.measures[0].notes.map((note) => note.keys[0])).toEqual(["d/5", "e/5", "f/5"]);
    // L:1/8 → each note is half a beat.
    expect(score.measures[0].notes[0].beats).toBe(0.5);
    expect(scoreBeats(score)).toBe(3);
  });

  it("handles rests, accidentals and commas", () => {
    const tune = parseAbc("X:1\nT:R\nM:4/4\nL:1/4\nK:C\n^C _B, =A z |");
    const notes = tune.measures[0].notes;
    expect(notes.map((note) => note.accidentals[0] ?? "")).toEqual(["#", "b", "n", ""]);
    expect(notes[1].keys[0]).toBe("b/3");
    expect(notes[3].rest).toBe(true);
  });

  it("reports missing bodies instead of returning an empty score", () => {
    expect(() => parseAbc("X:1\nT:Empty\nK:C\n")).toThrow(/No notes found/);
  });

  it("honours the M:C shorthand", () => {
    expect(parseAbc("X:1\nM:C\nL:1/4\nK:C\nC D E F\n").meter).toEqual([4, 4]);
    expect(parseAbc("X:1\nM:C|\nL:1/4\nK:C\nC D E F\n").meter).toEqual([2, 2]);
  });
});

const XML = `<?xml version="1.0"?>
<score-partwise version="4.0">
  <movement-title>Mini</movement-title>
  <identification><creator type="composer">Anon</creator></identification>
  <part-list><score-part id="P1"><part-name>M</part-name></score-part></part-list>
  <part id="P1">
    <measure number="1">
      <attributes><divisions>2</divisions><key><fifths>1</fifths></key>
        <time><beats>4</beats><beat-type>4</beat-type></time>
        <clef><sign>G</sign><line>2</line></clef></attributes>
      <note><pitch><step>G</step><octave>4</octave></pitch><duration>2</duration><type>quarter</type></note>
      <note><pitch><step>A</step><alter>-1</alter><octave>4</octave></pitch><duration>2</duration><type>quarter</type></note>
      <note><rest/><duration>4</duration><type>half</type></note>
    </measure>
    <measure number="2">
      <note><pitch><step>C</step><octave>5</octave></pitch><duration>8</duration><type>whole</type></note>
    </measure>
  </part>
</score-partwise>`;

describe("parseMusicXml", () => {
  const score = parseMusicXml(XML);

  it("reads title, meter, key and clef", () => {
    expect(score.title).toBe("Mini");
    expect(score.composer).toBe("Anon");
    expect(score.meter).toEqual([4, 4]);
    expect(score.keySignature).toBe("G");
    expect(score.clef).toBe("treble");
  });

  it("converts divisions to beats and keeps accidentals", () => {
    const first = score.measures[0].notes;
    expect(first).toHaveLength(3);
    expect(first[0].duration).toBe("q");
    expect(first[1].accidentals).toEqual(["b"]);
    expect(first[2].rest).toBe(true);
    expect(first[2].beats).toBe(2);
    expect(score.measures[1].notes[0].duration).toBe("w");
    expect(scoreBeats(score)).toBe(8);
  });

  it("rejects files that are not MusicXML", () => {
    expect(() => parseMusicXml("<html><body>nope</body></html>")).toThrow(/score-partwise/);
  });

  it("maps F and C clefs", () => {
    const bass = parseMusicXml(XML.replace("<sign>G</sign>", "<sign>F</sign>"));
    expect(bass.clef).toBe("bass");
    const alto = parseMusicXml(XML.replace("<sign>G</sign>", "<sign>C</sign>"));
    expect(alto.clef).toBe("alto");
  });
});

describe("systems", () => {
  it("groups measures per line and clamps to at least one", () => {
    const measures = Array.from({ length: 7 }, () => ({ notes: [] }));
    expect(systems(measures, 3).map((group) => group.length)).toEqual([3, 3, 1]);
    expect(systems(measures, 0)).toHaveLength(7);
  });
});
