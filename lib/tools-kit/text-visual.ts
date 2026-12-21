/**
 * Text visualisation helpers: word-cloud layout, printable kana cards,
 * flashcard parsing and a progress indicator.
 *
 * Pure functions only — the Canvas and SVG shells own all DOM work.
 */

import { escapeXml, svgDoc } from "./svg-chart";
import { fail, ok, type ToolOutcome } from "./types";

export interface WordCount {
  text: string;
  count: number;
}

export interface PlacedWord extends WordCount {
  x: number;
  y: number;
  size: number;
  angle: number;
}

export interface CloudOptions {
  width?: number;
  height?: number;
  minSize?: number;
  maxSize?: number;
  seed?: number;
}

/** Deterministic Archimedean-spiral layout — no AI, no randomness at runtime. */
export function wordCloudLayout(words: WordCount[], options: CloudOptions = {}): ToolOutcome<PlacedWord[]> {
  if (words.length === 0) return fail("There are no words to lay out.");
  const width = options.width ?? 800;
  const height = options.height ?? 600;
  const minSize = options.minSize ?? 16;
  const maxSize = options.maxSize ?? 72;
  const seed = options.seed ?? 1;
  const sorted = words.slice().sort((a, b) => b.count - a.count || a.text.localeCompare(b.text)).slice(0, 200);
  const peak = Math.max(...sorted.map((word) => word.count));
  const placed: PlacedWord[] = [];
  const occupied: { x: number; y: number; r: number }[] = [];
  let state = seed >>> 0 || 1;
  const random = () => {
    state = (state * 1664525 + 1013904223) >>> 0;
    return state / 0xffffffff;
  };

  for (const word of sorted) {
    const size = minSize + ((word.count / peak) * (maxSize - minSize));
    const radius = Math.max(10, (word.text.length * size) / 4.4);
    let found = false;
    for (let step = 0; step < 900 && !found; step += 1) {
      const angle = step * 0.22;
      const distance = 3.2 * angle;
      const x = width / 2 + Math.cos(angle) * distance + (random() - 0.5) * 8;
      const y = height / 2 + Math.sin(angle) * distance + (random() - 0.5) * 8;
      if (x - radius < 4 || x + radius > width - 4 || y - radius < 4 || y + radius > height - 4) continue;
      const collides = occupied.some((item) => Math.hypot(item.x - x, item.y - y) < item.r + radius);
      if (collides) continue;
      occupied.push({ x, y, r: radius });
      placed.push({
        ...word,
        x: Math.round(x),
        y: Math.round(y),
        size: Math.round(size),
        angle: random() > 0.85 ? -90 : 0,
      });
      found = true;
    }
  }
  if (placed.length === 0) return fail("The canvas is too small for these words — increase the size or reduce the list.");
  return ok(placed);
}

export interface Flashcard {
  front: string;
  back: string;
}

/** Parse `front: back`, `front — back`, or tab-separated lines. */
export function flashcardsFromText(text: string): ToolOutcome<Flashcard[]> {
  const cards: Flashcard[] = [];
  const lines = text.split(/\r?\n/).map((line) => line.trim()).filter(Boolean);
  for (const line of lines) {
    const separator = /\t|[:：]\s+|\s+[—–]\s+|\s+-\s+/.exec(line);
    if (!separator) return fail(`Line "${line.slice(0, 40)}" has no separator — use "front: back" or a tab.`);
    const front = line.slice(0, separator.index).trim();
    const back = line.slice(separator.index + separator[0].length).trim();
    if (!front || !back) return fail(`Line "${line.slice(0, 40)}" needs text on both sides.`);
    cards.push({ front, back });
  }
  if (cards.length === 0) return fail("Paste at least one card.");
  return ok(cards);
}

export interface KanaCardSet {
  name: string;
  pairs: { kana: string; romaji: string }[];
}

const SEION: [string, string][] = [
  ["あ", "a"], ["い", "i"], ["う", "u"], ["え", "e"], ["お", "o"],
  ["か", "ka"], ["き", "ki"], ["く", "ku"], ["け", "ke"], ["こ", "ko"],
  ["さ", "sa"], ["し", "shi"], ["す", "su"], ["せ", "se"], ["そ", "so"],
  ["た", "ta"], ["ち", "chi"], ["つ", "tsu"], ["て", "te"], ["と", "to"],
  ["な", "na"], ["に", "ni"], ["ぬ", "nu"], ["ね", "ne"], ["の", "no"],
  ["は", "ha"], ["ひ", "hi"], ["ふ", "fu"], ["へ", "he"], ["ほ", "ho"],
  ["ま", "ma"], ["み", "mi"], ["む", "mu"], ["め", "me"], ["も", "mo"],
  ["や", "ya"], ["ゆ", "yu"], ["よ", "yo"],
  ["ら", "ra"], ["り", "ri"], ["る", "ru"], ["れ", "re"], ["ろ", "ro"],
  ["わ", "wa"], ["を", "wo"], ["ん", "n"],
];

export const KANA_CARD_SETS: KanaCardSet[] = [
  { name: "Seion (clear sounds)", pairs: SEION.map(([kana, romaji]) => ({ kana, romaji })) },
  {
    name: "Dakuten (voiced)",
    pairs: [["が", "ga"], ["ぎ", "gi"], ["ぐ", "gu"], ["げ", "ge"], ["ご", "go"], ["ざ", "za"], ["じ", "ji"], ["ず", "zu"], ["ぜ", "ze"], ["ぞ", "zo"], ["だ", "da"], ["ぢ", "ji"], ["づ", "zu"], ["で", "de"], ["ど", "do"], ["ば", "ba"], ["び", "bi"], ["ぶ", "bu"], ["べ", "be"], ["ぼ", "bo"]].map(([kana, romaji]) => ({ kana, romaji })),
  },
  {
    name: "Handakuten (half-voiced)",
    pairs: [["ぱ", "pa"], ["ぴ", "pi"], ["ぷ", "pu"], ["ぺ", "pe"], ["ぽ", "po"]].map(([kana, romaji]) => ({ kana, romaji })),
  },
  {
    name: "Youon (combinations)",
    pairs: [["きゃ", "kya"], ["きゅ", "kyu"], ["きょ", "kyo"], ["しゃ", "sha"], ["しゅ", "shu"], ["しょ", "sho"], ["ちゃ", "cha"], ["ちゅ", "chu"], ["ちょ", "cho"], ["にゃ", "nya"], ["にゅ", "nyu"], ["にょ", "nyo"], ["ひゃ", "hya"], ["ひゅ", "hyu"], ["ひょ", "hyo"], ["みゃ", "mya"], ["みゅ", "myu"], ["みょ", "myo"], ["りゃ", "rya"], ["りゅ", "ryu"], ["りょ", "ryo"]].map(([kana, romaji]) => ({ kana, romaji })),
  },
];

/** Printable black-and-white A4 grid of kana cards. */
export function kanaFlashcardSvg(setNames: string[], showRomaji: boolean): ToolOutcome<string> {
  const pairs = KANA_CARD_SETS.filter((set) => setNames.includes(set.name)).flatMap((set) => set.pairs);
  if (pairs.length === 0) return fail("Choose at least one kana row.");
  const width = 1123;
  const height = 794;
  const columns = 6;
  const cellWidth = width / columns;
  const cellHeight = 105;
  const body: string[] = [];
  for (let index = 0; index < pairs.length; index += 1) {
    const column = index % columns;
    const row = Math.floor(index / columns);
    const x = column * cellWidth;
    const y = row * cellHeight;
    body.push(
      `<rect x="${x + 6}" y="${y + 5}" width="${cellWidth - 12}" height="${cellHeight - 10}" fill="none" stroke="#111" stroke-width="1.5"/>` +
        `<text x="${width / columns / 2 + x}" y="${y + 63}" text-anchor="middle" font-size="44">${escapeXml(pairs[index].kana)}</text>` +
        (showRomaji
          ? `<text x="${width / columns / 2 + x}" y="${y + 88}" text-anchor="middle" font-size="18" fill="#444">${escapeXml(pairs[index].romaji)}</text>`
          : "")
    );
  }
  body.push(
    `<text x="${width - 24}" y="${height - 18}" text-anchor="end" font-size="12" fill="#666">Cut along the lines · kana flashcards</text>`
  );
  return ok(svgDoc(body.join(""), { width, height, title: "Kana flashcards" }));
}

/** Compact progress rendering used by the checklist tool. */
export function progressBar(done: number, total: number): { text: string; percent: number } {
  const safeTotal = Math.max(0, Math.floor(total));
  const safeDone = Math.max(0, Math.min(safeTotal, Math.floor(done)));
  const percent = safeTotal === 0 ? 0 : Math.round((safeDone / safeTotal) * 100);
  const filled = Math.round((percent / 100) * 20);
  return { text: `${"█".repeat(filled)}${"░".repeat(20 - filled)} ${safeDone}/${safeTotal} (${percent}%)`, percent };
}
