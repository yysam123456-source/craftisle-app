/**
 * Score parsers: ABC notation and MusicXML (melody only) into one small model
 * that the VexFlow renderer can turn into staves.
 *
 * Only what a lead sheet needs: pitches, accidentals, note values, rests,
 * measures, meter and clef. Tuplets, voices, lyrics and slurs are out of scope
 * and are announced as such rather than silently dropped.
 */

export type Step = "c" | "d" | "e" | "f" | "g" | "a" | "b";

export interface ScoreNote {
  /** VexFlow keys such as "c/4". Empty for rests. */
  keys: string[];
  /** Accidentals to print, e.g. ["#"] or ["n"]. */
  accidentals: string[];
  /** VexFlow duration code: w, h, q, 8, 16, optionally dotted ("8d"). */
  duration: string;
  /** Length in quarter-note beats. */
  beats: number;
  rest: boolean;
}

export interface Measure {
  notes: ScoreNote[];
}

export interface Score {
  title: string;
  composer: string;
  meter: [number, number];
  clef: "treble" | "bass" | "alto";
  keySignature: string;
  measures: Measure[];
  /** Non-fatal notes about what was ignored. */
  warnings: string[];
}

const STEP_ORDER: Step[] = ["c", "d", "e", "f", "g", "a", "b"];

/** Duration code for a length in beats; nearest sensible value when it is odd. */
export function durationCode(beats: number): string {
  const table: [number, string][] = [
    [4, "w"],
    [3, "hd"],
    [2, "h"],
    [1.5, "qd"],
    [1, "q"],
    [0.75, "8d"],
    [0.5, "8"],
    [0.375, "16d"],
    [0.25, "16"],
    [0.125, "32"],
  ];
  let best = table[table.length - 1];
  let smallest = Number.POSITIVE_INFINITY;
  for (const entry of table) {
    const delta = Math.abs(entry[0] - beats);
    if (delta < smallest) {
      smallest = delta;
      best = entry;
    }
  }
  return best[1];
}

/** K: line → clef. Bass and alto are honoured; anything else is treble. */
export function clefFromKey(key: string): Score["clef"] {
  const lower = key.toLowerCase();
  if (/\b(bass|f clef|fbass)\b/.test(lower) || /clef=bass/.test(lower)) return "bass";
  if (/\b(alto|tenor|c clef)\b/.test(lower) || /clef=alto/.test(lower)) return "alto";
  return "treble";
}

const ABC_NOTE = /^(\^{1,2}|_{1,2}|=)?([A-Ga-g])([',]*)((?:\d+)?(?:\/\d*)?)(\/)?/;

/** Parse ABC notation. Supports one voice, notes, rests, bars, meter, key. */
export function parseAbc(source: string): Score {
  const warnings: string[] = [];
  let title = "Untitled";
  let composer = "";
  let meter: [number, number] = [4, 4];
  let clef: Score["clef"] = "treble";
  let keySignature = "C";
  let unit = 0.5; // L:1/8 → half a beat
  const body: string[] = [];

  for (const rawLine of source.split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line || line.startsWith("%")) continue;
    const field = /^([A-Za-z]):\s*(.*)$/.exec(line);
    if (field) {
      const [, flag, value] = field;
      if (flag === "T") title = value.trim() || title;
      else if (flag === "C") composer = value.trim();
      else if (flag === "M") {
        if (/^C$/i.test(value.trim())) meter = [4, 4];
        else if (/^C\|$/i.test(value.trim())) meter = [2, 2];
        else {
          const match = /^(\d+)\s*\/\s*(\d+)/.exec(value.trim());
          if (match) meter = [Number(match[1]), Number(match[2])];
        }
      } else if (flag === "L") {
        const match = /^(\d+)\s*\/\s*(\d+)/.exec(value.trim());
        if (match) unit = (Number(match[1]) / Number(match[2])) * 4;
      } else if (flag === "K") {
        keySignature = value.trim().split(/\s+/)[0] || "C";
        clef = clefFromKey(value);
      } else if (flag === "V") {
        warnings.push("Multiple voices are not supported; only the notes in the body are used.");
      }
      continue;
    }
    if (/^[A-Za-z]:/.test(line)) continue;
    body.push(line);
  }

  const measures: Measure[] = [];
  let notes: ScoreNote[] = [];
  const pushMeasure = () => {
    if (notes.length > 0) measures.push({ notes });
    notes = [];
  };

  const text = body.join(" ").replace(/\s+/g, " ");
  let index = 0;
  while (index < text.length) {
    const slice = text.slice(index);
    if (/^[|:\]]/.test(slice)) {
      // Barline, repeat mark or ending bracket.
      if (/^\|/.test(slice) || /^:/.test(slice)) pushMeasure();
      index += 1;
      continue;
    }
    if (/^[[{]/.test(slice)) {
      warnings.push("Chords and decorations are not supported and were skipped.");
      index += 1;
      continue;
    }
    if (/^z/i.test(slice)) {
      const lengthMatch = /^[zx]((?:\d+)?(?:\/\d*)?)?/.exec(slice);
      const lengthText = lengthMatch?.[1] ?? "";
      notes.push({
        keys: [],
        accidentals: [],
        duration: durationCode(unit * (lengthText ? abcLength(lengthText) : 1)),
        beats: unit * (lengthText ? abcLength(lengthText) : 1),
        rest: true,
      });
      index += lengthMatch?.[0].length ?? 1;
      continue;
    }
    const note = ABC_NOTE.exec(slice);
    if (!note) {
      index += 1;
      continue;
    }
    const [, accidentalText, letter, octaveMarks, lengthText, slashTail] = note;
    const isLower = letter === letter.toLowerCase();
    const step = letter.toLowerCase() as Step;
    if (!STEP_ORDER.includes(step)) {
      index += note[0].length;
      continue;
    }
    let octave = isLower ? 5 : 4;
    for (const mark of octaveMarks) octave += mark === "'" ? 1 : -1;
    const lengthToken = (lengthText || "") + (slashTail ?? "");
    const factor = lengthToken ? abcLength(lengthToken) : 1;
    const beats = unit * factor;
    const accidental = accidentalText === "^" ? "#" : accidentalText === "^^" ? "##" : accidentalText === "_" ? "b" : accidentalText === "__" ? "bb" : accidentalText === "=" ? "n" : null;
    notes.push({
      keys: [`${step}/${octave}`],
      accidentals: accidental ? [accidental] : [],
      duration: durationCode(beats),
      beats,
      rest: false,
    });
    index += note[0].length;
  }
  pushMeasure();

  if (measures.length === 0) throw new Error("No notes found. Check that the tune body follows a K: line.");
  return { title, composer, meter, clef, keySignature, measures, warnings: dedupe(warnings) };
}

/** ABC length token: "", "2", "/2", "3/2", "//" (=1/4). */
export function abcLength(token: string): number {
  if (!token) return 1;
  const match = /^(\d*)(?:\/(\d*))?$/.exec(token);
  if (!match) return 1;
  const numerator = match[1] ? Number(match[1]) : 1;
  let denominator = 1;
  if (token.includes("/")) denominator = match[2] ? Number(match[2]) : 2;
  if (denominator === 0) return numerator;
  return numerator / denominator;
}

function dedupe(list: string[]): string[] {
  return [...new Set(list)];
}

function tag(xml: string, name: string): string | null {
  const match = new RegExp(`<${name}\\b[^>]*>([\\s\\S]*?)</${name}>`).exec(xml);
  return match ? match[1] : null;
}

/** Parse a MusicXML score (melody: the first part's notes). */
export function parseMusicXml(xml: string): Score {
  if (!/<score-partwise|<score-timewise/i.test(xml)) {
    throw new Error("That does not look like MusicXML: no <score-partwise> root.");
  }
  const warnings: string[] = [];
  const title = (tag(xml, "movement-title") ?? tag(xml, "work-title") ?? "Untitled").trim();
  const composer = (tag(xml, "creator") ?? "").trim();
  const divisions = Number(tag(xml, "divisions") ?? "1") || 1;

  let meter: [number, number] = [4, 4];
  const timeBlock = tag(xml, "time");
  if (timeBlock) {
    const beats = Number(tag(timeBlock, "beats") ?? "4");
    const beatType = Number(tag(timeBlock, "beat-type") ?? "4");
    if (beats > 0 && beatType > 0) meter = [beats, beatType];
  }
  const clefBlock = tag(xml, "clef");
  const clefSign = clefBlock ? (tag(clefBlock, "sign") ?? "G").trim() : "G";
  const clef: Score["clef"] = clefSign === "F" ? "bass" : clefSign === "C" ? "alto" : "treble";
  const fifths = Number(tag(xml, "fifths") ?? "0");
  const keySignature = ["Cb", "Gb", "Db", "Ab", "Eb", "Bb", "F", "C", "G", "D", "A", "E", "B", "F#", "C#"][Math.max(0, Math.min(14, fifths + 7))];

  const firstPart = /<part\b[^>]*>([\s\S]*?)<\/part>/.exec(xml);
  const partXml = firstPart ? firstPart[1] : xml;
  if ((xml.match(/<part\b/g) ?? []).length > 1) warnings.push("Only the first part is engraved.");
  if (/<chord\s*\/>/.test(partXml)) warnings.push("Chord notes were merged into a single line.");

  const measureBlocks = partXml.split(/<measure\b/).slice(1);
  const measures: Measure[] = [];
  for (const block of measureBlocks) {
    const notes: ScoreNote[] = [];
    const noteBlocks = block.match(/<note\b[\s\S]*?<\/note>/g) ?? [];
    for (const noteXml of noteBlocks) {
      const durationUnits = Number(tag(noteXml, "duration") ?? "0");
      const beats = durationUnits > 0 ? durationUnits / divisions : 1;
      if (/<chord\s*\/>/.test(noteXml)) continue;
      if (/<rest\b/.test(noteXml) || /<rest\s*\/>/.test(noteXml)) {
        notes.push({ keys: [], accidentals: [], duration: durationCode(beats), beats, rest: true });
        continue;
      }
      const step = (tag(noteXml, "step") ?? "").toLowerCase();
      const octave = Number(tag(noteXml, "octave") ?? "4");
      if (!STEP_ORDER.includes(step as Step) || !Number.isFinite(octave)) continue;
      const alter = Number(tag(noteXml, "alter") ?? "0");
      const accidental = alter === 1 ? "#" : alter === 2 ? "##" : alter === -1 ? "b" : alter === -2 ? "bb" : alter === 0 && /<accidental>natural/.test(noteXml) ? "n" : null;
      notes.push({
        keys: [`${step}/${octave}`],
        accidentals: accidental ? [accidental] : [],
        duration: durationCode(beats),
        beats,
        rest: false,
      });
    }
    if (notes.length > 0) measures.push({ notes });
  }

  if (measures.length === 0) throw new Error("No notes found in the first part.");
  return { title, composer, meter, clef, keySignature, measures, warnings: dedupe(warnings) };
}

/** Total beats across the score — used for sanity checks in the UI. */
export function scoreBeats(score: Score): number {
  return score.measures.reduce((sum, measure) => sum + measure.notes.reduce((inner, note) => inner + note.beats, 0), 0);
}

/** Group measures into systems of at most `perSystem` measures. */
export function systems(measures: Measure[], perSystem: number): Measure[][] {
  const size = Math.max(1, Math.round(perSystem));
  const out: Measure[][] = [];
  for (let i = 0; i < measures.length; i += size) out.push(measures.slice(i, i + size));
  return out;
}
