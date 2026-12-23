/**
 * Text-layer helpers for PDF tools: rebuild reading order from pdf.js text items,
 * and parse the page ranges people actually type.
 *
 * pdf.js hands back one item per shown string with a transform matrix, so the
 * order is the order the file drew them, not the order a human reads. Lines have
 * to be rebuilt from the baseline y and then sorted by x — that is what makes an
 * extraction usable in a text editor.
 */

export interface TextItemLike {
  str: string;
  /** pdf.js transform: [a, b, c, d, x, y]. */
  transform: number[];
  width?: number;
  height?: number;
}

export interface TextLine {
  text: string;
  /** Baseline y in page space; larger is higher on the page. */
  y: number;
}

export interface LayoutOptions {
  /** Baselines closer than this are treated as one line. Defaults to half the height. */
  tolerance?: number;
}

/**
 * Group items into lines and order them top-to-bottom, left-to-right.
 * A horizontal gap wider than a quarter of the text height becomes a space, so
 * two columns on one baseline do not run together into one word.
 */
export function layoutTextItems(items: TextItemLike[], options: LayoutOptions = {}): TextLine[] {
  const usable = items.filter((item) => item.str !== undefined && item.str !== null);
  if (usable.length === 0) return [];

  const height = usable.reduce((sum, item) => sum + (item.height ?? Math.abs(item.transform[3]) ?? 10), 0) / usable.length;
  const tolerance = options.tolerance ?? Math.max(1, height * 0.5);

  const rows: { y: number; items: TextItemLike[] }[] = [];
  for (const item of usable) {
    const y = item.transform[5] ?? 0;
    const row = rows.find((candidate) => Math.abs(candidate.y - y) <= tolerance);
    if (row) {
      row.items.push(item);
      // Keep the row anchored on the median-ish baseline as more items join.
      row.y = (row.y * (row.items.length - 1) + y) / row.items.length;
    } else {
      rows.push({ y, items: [item] });
    }
  }

  rows.sort((a, b) => b.y - a.y);
  return rows.map((row) => {
    const sorted = [...row.items].sort((a, b) => (a.transform[4] ?? 0) - (b.transform[4] ?? 0));
    let text = "";
    let previousEnd: number | null = null;
    for (const item of sorted) {
      const x = item.transform[4] ?? 0;
      const itemHeight = item.height ?? height;
      if (previousEnd !== null && x - previousEnd > itemHeight * 0.25 && !/\s$/.test(text) && !/^\s/.test(item.str)) {
        text += " ";
      }
      text += item.str;
      previousEnd = x + (item.width ?? 0);
    }
    return { text: text.replace(/\s+$/g, ""), y: round(row.y) };
  });
}

export interface ParsedRange {
  /** 1-based page numbers, ascending, without duplicates. */
  pages: number[];
  /** Ranges the user asked for that fall outside the document. */
  ignored: string[];
}

/**
 * Parse "1-3,5,8-" against a page count. Open-ended ranges are common ("7-"),
 * and an out-of-range page is reported rather than silently dropped.
 */
export function parsePageRange(spec: string, total: number): ParsedRange {
  const trimmed = spec.trim();
  const pages: number[] = [];
  const ignored: string[] = [];
  if (trimmed === "" || /^all$/i.test(trimmed) || trimmed === "*") {
    return { pages: Array.from({ length: total }, (_, i) => i + 1), ignored };
  }

  for (const rawPart of trimmed.split(/[,，]/)) {
    const part = rawPart.trim();
    if (!part) continue;
    const openEnded = /^(\d+)\s*[-–~]\s*$/.exec(part);
    if (openEnded) {
      const from = Number(openEnded[1]);
      if (from > total) {
        ignored.push(part);
        continue;
      }
      for (let page = Math.max(1, from); page <= total; page += 1) pages.push(page);
      continue;
    }
    const range = /^(\d+)\s*[-–~]\s*(\d+)$/.exec(part);
    if (range) {
      let from = Number(range[1]);
      let to = Number(range[2]);
      if (from > to) [from, to] = [to, from];
      if (from > total) {
        ignored.push(part);
        continue;
      }
      for (let page = Math.max(1, from); page <= Math.min(total, to); page += 1) pages.push(page);
      continue;
    }
    if (/^\d+$/.test(part)) {
      const page = Number(part);
      if (page >= 1 && page <= total) pages.push(page);
      else ignored.push(part);
      continue;
    }
    ignored.push(part);
  }

  return { pages: [...new Set(pages)].sort((a, b) => a - b), ignored };
}

/** Join extracted pages with a form feed, the separator every text tool understands. */
export function joinPages(pages: { index: number; text: string }[], withHeadings: boolean): string {
  return pages
    .map((page) => (withHeadings ? `\n--- Page ${page.index} ---\n${page.text}` : page.text))
    .join("\n\f\n")
    .trim();
}

export interface TextStats {
  characters: number;
  words: number;
  lines: number;
  /** Fraction of characters that are letters, digits or CJK — a rough scan detector. */
  readableRatio: number;
}

/**
 * Judge whether the extracted text is real. A scanned page yields almost no
 * characters, and saying "0 words, likely a scan" is far more useful than an
 * empty box that looks like a bug.
 */
export function textStats(text: string): TextStats {
  const characters = text.length;
  const words = text.split(/\s+/).filter(Boolean).length;
  const lines = text.split(/\n/).filter((line) => line.trim().length > 0).length;
  const readable = (text.match(/[\p{L}\p{N}]/gu) ?? []).length;
  return {
    characters,
    words,
    lines,
    readableRatio: characters === 0 ? 0 : Math.round((readable / characters) * 1000) / 1000,
  };
}

function round(value: number): number {
  return Math.round(value * 100) / 100;
}
