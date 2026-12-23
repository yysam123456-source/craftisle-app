/**
 * Line diff between two extracted texts.
 *
 * A PDF comparison only means something at the text level: two exports of the
 * same document differ in object numbering and compression even when not one
 * character changed, so byte comparison is noise. Lines are the unit a reviewer
 * thinks in.
 *
 * The LCS table is O(n·m) memory, so inputs are capped and the cap is reported —
 * a silent truncation would look like "the rest is identical".
 */

export type DiffType = "same" | "add" | "del";

export interface DiffLine {
  type: DiffType;
  text: string;
  /** 1-based line number in the left document, when it exists there. */
  left: number | null;
  /** 1-based line number in the right document, when it exists there. */
  right: number | null;
}

export interface DiffResult {
  lines: DiffLine[];
  added: number;
  removed: number;
  unchanged: number;
  truncated: boolean;
}

export const DIFF_LINE_LIMIT = 3000;

export function diffLines(leftText: string, rightText: string, limit = DIFF_LINE_LIMIT): DiffResult {
  const leftAll = splitLines(leftText);
  const rightAll = splitLines(rightText);
  const truncated = leftAll.length > limit || rightAll.length > limit;
  const left = leftAll.slice(0, limit);
  const right = rightAll.slice(0, limit);

  // Classic LCS table; with the cap at 3000 lines this is 9M cells at worst,
  // which is a few tens of megabytes and runs in a fraction of a second.
  const n = left.length;
  const m = right.length;
  const table: Uint32Array[] = Array.from({ length: n + 1 }, () => new Uint32Array(m + 1));
  for (let i = n - 1; i >= 0; i -= 1) {
    for (let j = m - 1; j >= 0; j -= 1) {
      table[i][j] = left[i] === right[j] ? table[i + 1][j + 1] + 1 : Math.max(table[i + 1][j], table[i][j + 1]);
    }
  }

  const lines: DiffLine[] = [];
  let i = 0;
  let j = 0;
  let added = 0;
  let removed = 0;
  let unchanged = 0;

  while (i < n && j < m) {
    if (left[i] === right[j]) {
      lines.push({ type: "same", text: left[i], left: i + 1, right: j + 1 });
      unchanged += 1;
      i += 1;
      j += 1;
    } else if (table[i + 1][j] >= table[i][j + 1]) {
      lines.push({ type: "del", text: left[i], left: i + 1, right: null });
      removed += 1;
      i += 1;
    } else {
      lines.push({ type: "add", text: right[j], left: null, right: j + 1 });
      added += 1;
      j += 1;
    }
  }
  while (i < n) {
    lines.push({ type: "del", text: left[i], left: i + 1, right: null });
    removed += 1;
    i += 1;
  }
  while (j < m) {
    lines.push({ type: "add", text: right[j], left: null, right: j + 1 });
    added += 1;
    j += 1;
  }

  return { lines, added, removed, unchanged, truncated };
}

/** Unified-diff text, for saving a report or pasting into a ticket. */
export function toUnifiedDiff(result: DiffResult, leftLabel = "left", rightLabel = "right"): string {
  const head = [`--- ${leftLabel}`, `+++ ${rightLabel}`, `@@ +${result.added} -${result.removed} @@`, ""];
  const body = result.lines
    .filter((line) => line.type !== "same" || true)
    .map((line) => `${line.type === "add" ? "+" : line.type === "del" ? "-" : " "}${line.text}`);
  return [...head, ...body].join("\n");
}

/** Keep only changed lines with a little context, which is what a reviewer reads. */
export function withContext(result: DiffResult, context = 2): (DiffLine | { type: "gap"; text: string; left: null; right: null })[] {
  const keep = new Set<number>();
  result.lines.forEach((line, index) => {
    if (line.type === "same") return;
    for (let offset = -context; offset <= context; offset += 1) {
      const target = index + offset;
      if (target >= 0 && target < result.lines.length) keep.add(target);
    }
  });

  const out: (DiffLine | { type: "gap"; text: string; left: null; right: null })[] = [];
  result.lines.forEach((line, index) => {
    if (keep.has(index)) {
      out.push(line);
    } else if (out[out.length - 1]?.type !== "gap") {
      out.push({ type: "gap", text: "…", left: null, right: null });
    }
  });
  return out;
}

function splitLines(text: string): string[] {
  return text.replace(/\r\n?/g, "\n").split("\n").map((line) => line.replace(/\s+$/, ""));
}
