/**
 * Text internationalisation helpers for the B4 i18n tools.
 *
 * All tables are generated from Unicode Unihan and published rule sets by
 * scripts/build-i18n-tables.mjs. The functions are pure TypeScript so they can
 * run in node unit tests as well as in the browser. Coverage is deliberately
 * bounded: common characters only, one reading per homograph, no context.
 */

import { S2T, T2S } from "./i18n/zh-map";
import { PINYIN } from "./i18n/pinyin-map";
import { KANA_TO_ROMAJI, ROMAJI_TO_KANA } from "./i18n/kana-map";
import { KOREAN_EXCEPTIONS, KOREAN_FINALS, KOREAN_INITIALS, KOREAN_VOWELS } from "./i18n/korean-map";
import { fail, ok, type ToolOutcome } from "./types";

const HAN = /\p{Script=Han}/u;

export interface ConversionResult {
  text: string;
  changed: number;
  uncovered: number;
}

function mapChars(text: string, table: Record<string, string>): ConversionResult {
  let changed = 0;
  let uncovered = 0;
  const out: string[] = [];
  for (const char of text) {
    const mapped = table[char];
    if (mapped) {
      out.push(mapped);
      changed += 1;
    } else {
      out.push(char);
      if (HAN.test(char)) uncovered += 1;
    }
  }
  return { text: out.join(""), changed, uncovered };
}

/** Simplified → Traditional using the Unihan-derived common-character map. */
export function s2t(text: string): ConversionResult {
  return mapChars(text, S2T);
}

/** Traditional → Simplified, derived from the same map. */
export function t2s(text: string): ConversionResult {
  return mapChars(text, T2S);
}

/** Add spaces between Han and Latin/digits and tidy CJK/Latin punctuation. */
export function formatChinese(text: string): ConversionResult {
  let changed = 0;
  const out = text
    .replace(/([\u3400-\u9fff])([A-Za-z0-9])/g, (_match, han: string, latin: string) => {
      changed += 1;
      return `${han} ${latin}`;
    })
    .replace(/([A-Za-z0-9])([\u3400-\u9fff])/g, (_match, latin: string, han: string) => {
      changed += 1;
      return `${latin} ${han}`;
    })
    .replace(/\s+([，。！？；：、）】》])/g, (_match, punctuation: string) => {
      changed += 1;
      return punctuation;
    })
    .replace(/([（【《])\s+/g, (_match, punctuation: string) => {
      changed += 1;
      return punctuation;
    })
    .replace(/ {2,}/g, (match) => {
      changed += 1;
      return " ";
    });
  return { text: out, changed, uncovered: 0 };
}

export type PinyinStyle = "marks" | "numbers" | "plain";

function numberedReading(reading: string): string {
  const toneMap: Record<string, string> = {
    ā: "a1", á: "a2", ǎ: "a3", à: "a4", ē: "e1", é: "e2", ě: "e3", è: "e4",
    ī: "i1", í: "i2", ǐ: "i3", ì: "i4", ō: "o1", ó: "o2", ǒ: "o3", ò: "o4",
    ū: "u1", ú: "u2", ǔ: "u3", ù: "u4", ü: "v0", ǖ: "v1", ǘ: "v2", ǚ: "v3", ǜ: "v4",
  };
  let digit = "";
  let base = "";
  for (const char of reading) {
    if (toneMap[char]) {
      const value = toneMap[char];
      digit = value.slice(-1);
      base += value.slice(0, -1);
    } else {
      base += char;
    }
  }
  return digit ? `${base}${digit}` : base;
}

function plainReading(reading: string): string {
  return reading.normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/ü/g, "v");
}

/** Han → Pinyin with tone marks, trailing numbers, or no tone. */
export function toPinyin(text: string, style: PinyinStyle = "marks"): ConversionResult {
  let changed = 0;
  let uncovered = 0;
  const out: string[] = [];
  for (const char of text) {
    const reading = PINYIN[char];
    if (!reading) {
      out.push(char);
      if (HAN.test(char)) uncovered += 1;
      continue;
    }
    const value = style === "numbers" ? numberedReading(reading) : style === "plain" ? plainReading(reading) : reading;
    out.push(value);
    changed += 1;
  }
  return { text: out.join(""), changed, uncovered };
}

/** Rule-table romaji. Particle exceptions (は=wa, を=o) are NOT applied. */
export function kanaToRomaji(text: string): ConversionResult {
  let changed = 0;
  const out: string[] = [];
  const chars = Array.from(text);
  for (let index = 0; index < chars.length; index += 1) {
    const char = chars[index];
    const next = chars[index + 1] ?? "";
    if (char === "ー") {
      const previous = out[out.length - 1] ?? "";
      const last = previous.slice(-1);
      if (/[aiueo]/.test(last)) {
        out[out.length - 1] = `${previous}${last}`;
        changed += 1;
        continue;
      }
    }
    // Combined kana such as きゃ are looked up before single characters.
    const pair = char + next;
    const pairValue = KANA_TO_ROMAJI[pair];
    if (pairValue) {
      out.push(pairValue);
      index += 1;
      changed += 1;
      continue;
    }
    const value = KANA_TO_ROMAJI[char];
    if (value) {
      out.push(value);
      changed += 1;
    } else {
      out.push(char);
    }
  }
  return { text: out.join(""), changed, uncovered: 0 };
}

/** Romaji → hiragana with longest-match greedy scanning. */
export function romajiToKana(text: string): ConversionResult {
  const lower = text.toLowerCase();
  let changed = 0;
  const out: string[] = [];
  let index = 0;
  const keys = Object.keys(ROMAJI_TO_KANA).sort((a, b) => b.length - a.length);
  while (index < lower.length) {
    const match = keys.find((key) => lower.startsWith(key, index));
    if (match) {
      out.push(ROMAJI_TO_KANA[match]);
      index += match.length;
      changed += 1;
      continue;
    }
    if (/[^a-z]/.test(lower[index])) {
      out.push(text[index]);
      index += 1;
      continue;
    }
    // Unknown Latin letters remain unchanged rather than being guessed.
    out.push(text[index]);
    index += 1;
  }
  return { text: out.join(""), changed, uncovered: 0 };
}

const S_BASE = 0xac00;
const L_COUNT = 19;
const V_COUNT = 21;
const T_COUNT = 28;

/** Korean → Revised Romanization by Hangul jamo decomposition. */
export function koreanRomanize(text: string): ConversionResult {
  let changed = 0;
  let uncovered = 0;
  const out: string[] = [];
  // Proper nouns are irregular as whole words, not per syllable.
  const exceptions = Object.keys(KOREAN_EXCEPTIONS).sort((a, b) => b.length - a.length);
  let index = 0;
  while (index < text.length) {
    const word = exceptions.find((entry) => text.startsWith(entry, index));
    if (word) {
      out.push(KOREAN_EXCEPTIONS[word]);
      index += word.length;
      changed += 1;
      continue;
    }
    const char = text[index];
    index += 1;
    const code = (char.codePointAt(0) ?? 0) - S_BASE;
    if (code < 0 || code >= L_COUNT * V_COUNT * T_COUNT) {
      out.push(char);
      if (/[\uac00-\ud7af]/.test(char)) uncovered += 1;
      continue;
    }
    const initial = Math.floor(code / (V_COUNT * T_COUNT));
    const vowel = Math.floor((code % (V_COUNT * T_COUNT)) / T_COUNT);
    const final = code % T_COUNT;
    out.push(`${KOREAN_INITIALS[initial]}${KOREAN_VOWELS[vowel]}${KOREAN_FINALS[final]}`);
    changed += 1;
  }
  return { text: out.join(""), changed, uncovered };
}

export interface IpaGroup {
  name: string;
  symbols: string[];
}

export const IPA_SYMBOLS: IpaGroup[] = [
  { name: "Vowels", symbols: ["a", "e", "i", "o", "u", "ə", "ɛ", "ɔ", "æ", "ɑ", "ɒ", "ɐ", "ɨ", "ʉ", "ɯ", "ʊ", "ʌ", "œ", "ø", "y", "ɪ", "ʊ"] },
  { name: "Consonants", symbols: ["p", "b", "t", "d", "k", "ɡ", "q", "ʔ", "f", "v", "θ", "ð", "s", "z", "ʃ", "ʒ", "χ", "ʁ", "h", "m", "n", "ŋ", "l", "ɹ", "j", "w"] },
  { name: "Suprasegmentals", symbols: ["ˈ", "ˌ", "ː", "ˑ", "•", "‖", "↗", "↘"] },
  { name: "Tones", symbols: ["˥", "˦", "˧", "˨", "˩", "˥˩", "˧˥"] },
];

export const NATO_WORDS: Record<string, string> = {
  A: "Alfa", B: "Bravo", C: "Charlie", D: "Delta", E: "Echo", F: "Foxtrot", G: "Golf",
  H: "Hotel", I: "India", J: "Juliett", K: "Kilo", L: "Lima", M: "Mike", N: "November",
  O: "Oscar", P: "Papa", Q: "Quebec", R: "Romeo", S: "Sierra", T: "Tango", U: "Uniform",
  V: "Victor", W: "Whiskey", X: "X-ray", Y: "Yankee", Z: "Zulu",
  "0": "Zero", "1": "One", "2": "Two", "3": "Three", "4": "Four", "5": "Five",
  "6": "Six", "7": "Seven", "8": "Eight", "9": "Nine",
};

export function natoEncode(text: string, keepPunctuation = true): string {
  return Array.from(text.toUpperCase())
    .map((char) => NATO_WORDS[char] ?? (keepPunctuation ? char : ""))
    .filter(Boolean)
    .join(" ");
}

export function natoDecode(text: string): ToolOutcome<string> {
  const words = text.trim().split(/[\s,]+/).filter(Boolean);
  const reverse = new Map(Object.entries(NATO_WORDS).map(([key, value]) => [value.toLowerCase(), key]));
  const out: string[] = [];
  for (const word of words) {
    const value = reverse.get(word.toLowerCase());
    if (!value) return fail(`"${word}" is not a NATO word this tool knows.`);
    out.push(value);
  }
  return ok(out.join(""));
}

const FANCY_STYLES: { name: string; offset: number; digitOffset?: number }[] = [
  { name: "Bold", offset: 0x1d400, digitOffset: 0x1d7ce },
  { name: "Italic", offset: 0x1d434 },
  { name: "Bold italic", offset: 0x1d468 },
  { name: "Script", offset: 0x1d49c },
  { name: "Double-struck", offset: 0x1d538, digitOffset: 0x1d7d8 },
  { name: "Sans-serif", offset: 0x1d5a0, digitOffset: 0x1d7e2 },
  { name: "Monospace", offset: 0x1d670, digitOffset: 0x1d7f6 },
];

function circled(text: string): string {
  const start = 0x24b6;
  return Array.from(text.toUpperCase()).map((char) => {
    const code = char.codePointAt(0) ?? 0;
    return code >= 65 && code <= 90 ? String.fromCodePoint(start + code - 65) : char;
  }).join("");
}

function squared(text: string): string {
  return Array.from(text.toUpperCase()).map((char) => {
    const code = char.codePointAt(0) ?? 0;
    return code >= 65 && code <= 90 ? String.fromCodePoint(0x1f130 + code - 65) : char;
  }).join("");
}

export interface FancyStyle {
  name: string;
  text: string;
}

/** Unicode decorative styles (font support varies by device). */
export function fancyStyles(text: string): FancyStyle[] {
  const styles: FancyStyle[] = [];
  for (const style of FANCY_STYLES) {
    const converted = Array.from(text).map((char) => {
      const code = char.codePointAt(0) ?? 0;
      if (code >= 0x41 && code <= 0x5a) return String.fromCodePoint(style.offset + code - 0x41);
      if (code >= 0x61 && code <= 0x7a) return String.fromCodePoint(style.offset + code - 0x61);
      if (code >= 0x30 && code <= 0x39) {
        return style.digitOffset ? String.fromCodePoint(style.digitOffset + code - 0x30) : char;
      }
      return char;
    }).join("");
    styles.push({ name: style.name, text: converted });
  }
  styles.push({ name: "Circled", text: circled(text) });
  styles.push({ name: "Squared", text: squared(text) });
  return styles;
}

// ── Bibliographies ────────────────────────────────────────────────────────

export interface Reference {
  key: string;
  type: string;
  author: string;
  title: string;
  year: string;
  journal: string;
  volume: string;
  pages: string;
  doi: string;
}

function blank(key: string, type: string): Reference {
  return { key, type, author: "", title: "", year: "", journal: "", volume: "", pages: "", doi: "" };
}

/** Parse common BibTeX entry fields (no TeX expression evaluation). */
export function parseBibtex(text: string): ToolOutcome<Reference[]> {
  const refs: Reference[] = [];
  const entryStart = /@(\w+)\s*\{\s*([^,]+),/g;
  let match: RegExpExecArray | null;
  while ((match = entryStart.exec(text)) !== null) {
    // Find the matching closing brace with a depth counter: field values can
    // contain braces of their own.
    let depth = 1;
    let cursor = entryStart.lastIndex;
    while (cursor < text.length && depth > 0) {
      if (text[cursor] === "{") depth += 1;
      if (text[cursor] === "}") depth -= 1;
      cursor += 1;
    }
    if (depth !== 0) return fail("A BibTeX entry has no matching closing brace.");
    const body = text.slice(entryStart.lastIndex, cursor - 1);
    const ref = blank(match[2].trim(), match[1].toLowerCase());
    const fieldPattern = /(\w+)\s*=\s*[{"]([\s\S]*?)[}"]/g;
    let field: RegExpExecArray | null;
    while ((field = fieldPattern.exec(body)) !== null) {
      const key = field[1].toLowerCase();
      if (key in ref) ref[key as keyof Reference] = field[2].trim().replace(/\s+/g, " ");
    }
    refs.push(ref);
    entryStart.lastIndex = cursor;
  }
  if (refs.length === 0) return fail("No BibTeX entries were found. Check that each entry ends with a closing brace.");
  return ok(refs);
}

/** Parse the common RIS type/tag lines. */
export function parseRis(text: string): ToolOutcome<Reference[]> {
  const refs: Reference[] = [];
  let current = blank("", "ris");
  for (const line of text.split(/\r?\n/)) {
    const match = /^([A-Z][A-Z0-9])\s*-\s*(.*)$/.exec(line.trim());
    if (!match) continue;
    const tag = match[1];
    const value = match[2].trim();
    if (tag === "TY") {
      if (current.title) refs.push(current);
      current = blank("", value.toLowerCase());
    } else if (tag === "AU" || tag === "A1") {
      current.author = current.author ? `${current.author}; ${value}` : value;
    } else if (tag === "TI" || tag === "T1") current.title = value;
    else if (tag === "Y1" || tag === "PY") current.year = value.slice(0, 4);
    else if (tag === "JO" || tag === "JF" || tag === "T2") current.journal = value;
    else if (tag === "VL") current.volume = value;
    else if (tag === "SP") current.pages = value;
    else if (tag === "DO") current.doi = value;
    else if (tag === "ID" || tag === "AN") current.key = value;
  }
  if (current.title) refs.push(current);
  if (refs.length === 0) return fail("No RIS entries were found — tags look like TY  - JOUR.");
  return ok(refs);
}

/** Parse CSL JSON items with the common fields. */
export function parseCslJson(text: string): ToolOutcome<Reference[]> {
  let data: unknown;
  try {
    data = JSON.parse(text);
  } catch {
    return fail("That is not valid JSON — paste a CSL JSON array or object.");
  }
  const items = Array.isArray(data) ? data : [data];
  if (items.length === 0) return fail("The CSL JSON array is empty.");
  const refs: Reference[] = [];
  for (const item of items) {
    if (!item || typeof item !== "object") return fail("A CSL JSON item is not an object.");
    const raw = item as Record<string, unknown>;
    const authors = Array.isArray(raw.author) ? raw.author : [];
    const names = authors.map((author) => {
      const a = author as Record<string, unknown>;
      const family = typeof a.family === "string" ? a.family : "";
      const given = typeof a.given === "string" ? a.given : "";
      return `${family}, ${given}`.trim().replace(/,$/, "");
    });
    const issued = raw.issued as { "date-parts"?: number[][] } | undefined;
    const year = issued?.["date-parts"]?.[0]?.[0];
    refs.push({
      key: typeof raw.id === "string" ? raw.id : "",
      type: typeof raw.type === "string" ? raw.type : "csl",
      author: names.join("; "),
      title: typeof raw.title === "string" ? raw.title : "",
      year: year ? String(year) : "",
      journal: typeof raw["container-title"] === "string" ? raw["container-title"] : "",
      volume: typeof raw.volume === "string" ? raw.volume : "",
      pages: typeof raw.page === "string" ? raw.page : "",
      doi: typeof raw.DOI === "string" ? raw.DOI : "",
    });
  }
  return ok(refs);
}

export type CitationStyle = "apa" | "mla" | "chicago";

/** Format references as simple APA/MLA/Chicago-like lines and flag duplicates. */
export function formatBibliography(refs: Reference[], style: CitationStyle): ToolOutcome<string> {
  if (refs.length === 0) return fail("There are no references to format.");
  const seen = new Set<string>();
  const duplicates: string[] = [];
  const lines: string[] = [];
  for (const ref of refs) {
    const fingerprint = `${ref.title.toLowerCase()}|${ref.year}`;
    if (seen.has(fingerprint)) duplicates.push(ref.title);
    seen.add(fingerprint);
    const authors = ref.author || "Unknown author";
    if (style === "apa") {
      lines.push(`${authors} (${ref.year || "n.d."}). ${ref.title}. ${ref.journal}${ref.volume ? `, ${ref.volume}` : ""}${ref.pages ? `, ${ref.pages}` : ""}.${ref.doi ? ` https://doi.org/${ref.doi}` : ""}`);
    } else if (style === "mla") {
      lines.push(`${authors}. "${ref.title}." ${ref.journal || ""}${ref.volume ? `, vol. ${ref.volume}` : ""}${ref.year ? `, ${ref.year}` : ""}.${ref.pages ? ` pp. ${ref.pages}.` : ""}`);
    } else {
      lines.push(`${authors}. "${ref.title}." ${ref.journal || ""} ${ref.volume ? `${ref.volume}, ` : ""}${ref.year}${ref.pages ? `: ${ref.pages}` : ""}.${ref.doi ? ` doi:${ref.doi}.` : ""}`);
    }
  }
  if (duplicates.length > 0) {
    lines.push("", `# Possible duplicates: ${duplicates.join(" | ")}`);
  }
  lines.push("", "# Rule-based formatting for common fields only — verify against the official style manual.");
  return ok(lines.join("\n"));
}
