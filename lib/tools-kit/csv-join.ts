/**
 * Join two CSV files on one or more shared key columns.
 *
 * Inner / left / right / full joins, case sensitivity toggle, and an explicit
 * duplicate-key strategy — because "my join produced 40,000 rows" is almost
 * always a duplicate key on one side, and silently taking the first match
 * hides it.
 */

import { parseCsv, stringifyCsv } from "@/lib/csv-studio";
import { fail, ok, type ToolOutcome } from "./types";

export type JoinHow = "inner" | "left" | "right" | "full";
export type DuplicateStrategy = "all" | "first" | "error";

export interface JoinOptions {
  /** Key column name in the left file (comma separated for composite keys). */
  leftKey: string;
  /** Key column name in the right file. */
  rightKey: string;
  how?: JoinHow;
  caseSensitive?: boolean;
  duplicateStrategy?: DuplicateStrategy;
}

export interface JoinResult {
  csv: string;
  headers: string[];
  rowCount: number;
  matched: number;
  unmatchedLeft: number;
  unmatchedRight: number;
  warnings: string[];
}

function keyList(value: string): string[] {
  return value
    .split(",")
    .map((part) => part.trim())
    .filter(Boolean);
}

function buildKey(row: string[], indexes: number[], caseSensitive: boolean): string {
  return indexes
    .map((index) => {
      const value = (row[index] ?? "").trim();
      return caseSensitive ? value : value.toLowerCase();
    })
    .join("\u0001");
}

/** Join two CSV texts. */
export function joinCsvFiles(
  leftText: string,
  rightText: string,
  options: JoinOptions
): ToolOutcome<JoinResult> {
  if (!leftText.trim() || !rightText.trim()) {
    return fail("Both CSV files are required — paste or drop a left and a right file.");
  }

  const left = parseCsv(leftText);
  const right = parseCsv(rightText);

  const leftKeys = keyList(options.leftKey);
  const rightKeys = keyList(options.rightKey);
  if (leftKeys.length === 0 || rightKeys.length === 0) {
    return fail("Choose the key column on both sides of the join.");
  }
  if (leftKeys.length !== rightKeys.length) {
    return fail(
      `The key lists must be the same length — ${leftKeys.length} on the left and ${rightKeys.length} on the right.`
    );
  }

  const warnings: string[] = [];
  const leftIndexes = leftKeys.map((key) => {
    const index = left.headers.findIndex((header) => header.trim() === key);
    if (index < 0) warnings.push(`Left file has no column named "${key}".`);
    return index;
  });
  const rightIndexes = rightKeys.map((key) => {
    const index = right.headers.findIndex((header) => header.trim() === key);
    if (index < 0) warnings.push(`Right file has no column named "${key}".`);
    return index;
  });
  if (leftIndexes.some((index) => index < 0) || rightIndexes.some((index) => index < 0)) {
    return fail(
      `Key column not found. Left columns: ${left.headers.join(", ")}. Right columns: ${right.headers.join(", ")}.`
    );
  }

  const caseSensitive = options.caseSensitive === true;
  const how: JoinHow = options.how ?? "inner";
  const strategy: DuplicateStrategy = options.duplicateStrategy ?? "all";

  // Index the right side by key.
  const rightIndex = new Map<string, number[]>();
  right.rows.forEach((row, index) => {
    const key = buildKey(row, rightIndexes, caseSensitive);
    const bucket = rightIndex.get(key);
    if (bucket) bucket.push(index);
    else rightIndex.set(key, [index]);
  });

  // Duplicate detection on both sides (reported once per key).
  const reportDuplicates = (side: "left" | "right", rows: string[][], indexes: number[]) => {
    const counts = new Map<string, number>();
    for (const row of rows) {
      const key = buildKey(row, indexes, caseSensitive);
      counts.set(key, (counts.get(key) ?? 0) + 1);
    }
    const duplicated = [...counts.entries()].filter(([, count]) => count > 1);
    if (duplicated.length > 0) {
      warnings.push(
        `${side} file has ${duplicated.length} duplicated key value(s), for example "${duplicated[0][0].replace(
          /\u0001/g,
          "+"
        )}" (${duplicated[0][1]} rows). Strategy used: ${strategy}.`
      );
    }
    return duplicated.length;
  };
  reportDuplicates("left", left.rows, leftIndexes);
  const rightDuplicates = reportDuplicates("right", right.rows, rightIndexes);

  if (strategy === "error" && rightDuplicates > 0) {
    return fail(
      "The right file has duplicated keys and the strategy is set to stop on duplicates. Pick 'first match' or 'all matches', or de-duplicate the file first."
    );
  }

  // Output header: left headers, then right headers that do not collide.
  const leftHeaderSet = new Set(left.headers.map((header) => header.trim()));
  const rightKeep: number[] = [];
  const rightRenamed: string[] = [];
  right.headers.forEach((header, index) => {
    const name = header.trim();
    const collides = leftHeaderSet.has(name) || rightKeys.includes(name);
    if (rightKeys.includes(name) && leftHeaderSet.has(name)) {
      // Those columns hold the join key — keep them out of the payload.
      return;
    }
    rightKeep.push(index);
    rightRenamed.push(collides ? `${name}_right` : name);
  });

  const headers = [...left.headers, ...rightRenamed];
  const rows: string[][] = [];
  const matchedRight = new Set<number>();
  let matched = 0;

  for (const leftRow of left.rows) {
    const key = buildKey(leftRow, leftIndexes, caseSensitive);
    const hits = rightIndex.get(key) ?? [];
    const usable = strategy === "first" ? hits.slice(0, 1) : hits;

    if (usable.length === 0) {
      if (how === "left" || how === "full") {
        rows.push([...leftRow, ...rightKeep.map(() => "")]);
      }
      continue;
    }

    matched += 1;
    for (const rightRowIndex of usable) {
      matchedRight.add(rightRowIndex);
      const rightRow = right.rows[rightRowIndex];
      rows.push([...leftRow, ...rightKeep.map((index) => rightRow[index] ?? "")]);
    }
  }

  // right / full: add right rows that never matched.
  if (how === "right" || how === "full") {
    right.rows.forEach((rightRow, index) => {
      if (matchedRight.has(index)) return;
      rows.push([...left.headers.map(() => ""), ...rightKeep.map((i) => rightRow[i] ?? "")]);
    });
  }

  const unmatchedLeft = left.rows.length - matched;
  const unmatchedRight = right.rows.length - matchedRight.size;

  if (rows.length === 0) {
    return fail(
      "No rows matched on the chosen key. Check the key column names and whether one side uses different casing or padding."
    );
  }

  return ok({
    csv: stringifyCsv({ headers, rows, delimiter: "," }),
    headers,
    rowCount: rows.length,
    matched,
    unmatchedLeft: Math.max(0, unmatchedLeft),
    unmatchedRight: Math.max(0, unmatchedRight),
    warnings,
  });
}
