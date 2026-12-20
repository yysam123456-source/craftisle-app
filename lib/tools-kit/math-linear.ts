/**
 * Small dense matrices and linear systems (up to 4x4).
 *
 * Everything is Gaussian elimination with partial pivoting on `number` doubles.
 * A pivot whose absolute value is below `TOLERANCE` (1e-9) is treated as zero —
 * that rule is what decides "singular" and "no unique solution", and it is
 * stated on the pages rather than left implicit.
 */

import { fail, ok, type ToolOutcome } from "./types";
import { fmt } from "./format";

export const TOLERANCE = 1e-9;
export const MAX_MATRIX_SIZE = 4;

/** Parse a matrix pasted as rows of whitespace/comma separated numbers. */
export function parseMatrix(text: string): ToolOutcome<number[][]> {
  const lines = (text || "")
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean);

  if (lines.length === 0) return fail("Enter a matrix, one row per line.");

  const rows: number[][] = [];
  for (const line of lines) {
    const tokens = line.split(/[\s,;]+/).filter(Boolean);
    const row: number[] = [];
    for (const token of tokens) {
      const value = Number(token);
      if (!Number.isFinite(value)) {
        return fail(`"${token}" is not a number. Use spaces or commas between entries.`);
      }
      row.push(value);
    }
    if (row.length === 0) return fail("A row has no entries.");
    rows.push(row);
  }

  const width = rows[0].length;
  if (rows.some((row) => row.length !== width)) {
    return fail("Every row must have the same number of entries.");
  }
  if (rows.length > MAX_MATRIX_SIZE || width > MAX_MATRIX_SIZE) {
    return fail(`Matrices are limited to ${MAX_MATRIX_SIZE} × ${MAX_MATRIX_SIZE} here.`);
  }
  return ok(rows);
}

/** Format a matrix for display, aligned per column. */
export function formatMatrix(m: number[][], digits = 4): string {
  if (m.length === 0) return "";
  const cells = m.map((row) => row.map((value) => fmt(Number.isInteger(value) ? value : Number(value.toFixed(digits)), digits)));
  const widths = m[0].map((_, index) => Math.max(...cells.map((row) => row[index].length)));
  return cells
    .map((row) => row.map((cell, index) => cell.padStart(widths[index])).join("  "))
    .join("\n");
}

function assertSameShape(a: number[][], b: number[][]): string | null {
  if (a.length !== b.length || a[0].length !== b[0].length) {
    return `Matrix sizes must match (${a.length}×${a[0].length} vs ${b.length}×${b[0].length}).`;
  }
  return null;
}

export function matrixAdd(a: number[][], b: number[][]): number[][] {
  return a.map((row, i) => row.map((value, j) => value + b[i][j]));
}

export function matrixSub(a: number[][], b: number[][]): number[][] {
  return a.map((row, i) => row.map((value, j) => value - b[i][j]));
}

export function matrixScale(a: number[][], k: number): number[][] {
  return a.map((row) => row.map((value) => value * k));
}

export function matrixTranspose(a: number[][]): number[][] {
  return a[0].map((_, j) => a.map((row) => row[j]));
}

export function matrixMul(a: number[][], b: number[][]): ToolOutcome<number[][]> {
  if (a[0].length !== b.length) {
    return fail(
      `Cannot multiply: the first matrix has ${a[0].length} columns but the second has ${b.length} rows.`
    );
  }
  const out = a.map(() => new Array<number>(b[0].length).fill(0));
  for (let i = 0; i < a.length; i += 1) {
    for (let j = 0; j < b[0].length; j += 1) {
      let sum = 0;
      for (let k = 0; k < b.length; k += 1) sum += a[i][k] * b[k][j];
      out[i][j] = sum;
    }
  }
  return ok(out);
}

/** Copy a matrix (Gaussian routines work in place). */
function clone(a: number[][]): number[][] {
  return a.map((row) => [...row]);
}

/**
 * Determinant by Gaussian elimination with partial pivoting. Returns null when
 * the matrix is not square.
 */
export function determinant(m: number[][]): number | null {
  if (m.length === 0 || m.length !== m[0].length) return null;
  const n = m.length;
  const a = clone(m);
  let det = 1;

  for (let col = 0; col < n; col += 1) {
    let pivotRow = col;
    for (let row = col + 1; row < n; row += 1) {
      if (Math.abs(a[row][col]) > Math.abs(a[pivotRow][col])) pivotRow = row;
    }
    if (Math.abs(a[pivotRow][col]) < TOLERANCE) return 0;
    if (pivotRow !== col) {
      [a[col], a[pivotRow]] = [a[pivotRow], a[col]];
      det = -det;
    }
    det *= a[col][col];
    for (let row = col + 1; row < n; row += 1) {
      const factor = a[row][col] / a[col][col];
      if (factor === 0) continue;
      for (let k = col; k < n; k += 1) a[row][k] -= factor * a[col][k];
    }
  }
  return det;
}

export interface RrefResult {
  matrix: number[][];
  rank: number;
  pivotColumns: number[];
}

/** Reduced row echelon form. */
export function rref(input: number[][]): RrefResult {
  const a = clone(input);
  const rows = a.length;
  const cols = a[0].length;
  const pivotColumns: number[] = [];
  let lead = 0;

  for (let row = 0; row < rows && lead < cols; row += 1) {
    // Find the best pivot in this column.
    let pivot = row;
    for (let candidate = row + 1; candidate < rows; candidate += 1) {
      if (Math.abs(a[candidate][lead]) > Math.abs(a[pivot][lead])) pivot = candidate;
    }
    if (Math.abs(a[pivot][lead]) < TOLERANCE) {
      lead += 1;
      row -= 1;
      continue;
    }
    [a[row], a[pivot]] = [a[pivot], a[row]];

    const divisor = a[row][lead];
    for (let k = 0; k < cols; k += 1) a[row][k] /= divisor;

    for (let other = 0; other < rows; other += 1) {
      if (other === row) continue;
      const factor = a[other][lead];
      if (Math.abs(factor) < TOLERANCE) continue;
      for (let k = 0; k < cols; k += 1) a[other][k] -= factor * a[row][k];
    }

    pivotColumns.push(lead);
    lead += 1;
  }

  return { matrix: a, rank: pivotColumns.length, pivotColumns };
}

/** Inverse via [A | I] Gauss-Jordan. Singular matrices get a readable failure. */
export function inverse(m: number[][]): ToolOutcome<number[][]> {
  if (m.length === 0 || m.length !== m[0].length) {
    return fail("Only square matrices have an inverse.");
  }
  const n = m.length;
  const aug = m.map((row, i) => [...row, ...Array.from({ length: n }, (_, j) => (i === j ? 1 : 0))]);

  for (let col = 0; col < n; col += 1) {
    let pivot = col;
    for (let row = col + 1; row < n; row += 1) {
      if (Math.abs(aug[row][col]) > Math.abs(aug[pivot][col])) pivot = row;
    }
    if (Math.abs(aug[pivot][col]) < TOLERANCE) {
      return fail(`This matrix is singular (determinant is 0), so it has no inverse.`);
    }
    [aug[col], aug[pivot]] = [aug[pivot], aug[col]];

    const divisor = aug[col][col];
    for (let k = 0; k < 2 * n; k += 1) aug[col][k] /= divisor;

    for (let row = 0; row < n; row += 1) {
      if (row === col) continue;
      const factor = aug[row][col];
      if (Math.abs(factor) < TOLERANCE) continue;
      for (let k = 0; k < 2 * n; k += 1) aug[row][k] -= factor * aug[col][k];
    }
  }

  return ok(aug.map((row) => row.slice(n)));
}

export type SystemStatus = "unique" | "none" | "infinite";

export interface LinearSystemResult {
  status: SystemStatus;
  rank: number;
  augmentedRank: number;
  solution?: number[];
  size: number;
}

/**
 * Solve `A x = b` from the augmented matrix [A | b].
 * Rank comparison decides unique / none / infinite.
 */
export function solveLinearSystem(aug: number[][]): ToolOutcome<LinearSystemResult> {
  if (aug.length === 0) return fail("Enter the coefficient rows.");
  const cols = aug[0].length;
  if (cols < 2) return fail("The augmented matrix needs at least one coefficient column plus the right-hand side.");
  if (aug.some((row) => row.length !== cols)) return fail("Every row must have the same number of columns.");

  const size = cols - 1;
  if (size !== aug.length) {
    return fail(
      `This solver handles square systems: you gave ${aug.length} equation(s) with ${size} unknown(s).`
    );
  }
  // The linear-system-solver UI offers 2x2 and 3x3 only, but the routine itself
  // handles larger systems: the image perspective warp builds an 8x8 system for
  // its homography and reuses this solver (B3).
  if (size > 12) return fail("Linear systems larger than 12 x 12 are not supported here.");

  const full = rref(aug);
  const coefficients = aug.map((row) => row.slice(0, size));
  const rankA = rref(coefficients).rank;
  const rankAug = full.rank;

  if (rankA < rankAug) {
    return ok({ status: "none", rank: rankA, augmentedRank: rankAug, size });
  }
  if (rankA < size) {
    return ok({ status: "infinite", rank: rankA, augmentedRank: rankAug, size });
  }

  const solution = new Array<number>(size).fill(0);
  full.pivotColumns.forEach((column, index) => {
    if (column < size) solution[column] = full.matrix[index][size];
  });

  return ok({ status: "unique", rank: rankA, augmentedRank: rankAug, solution, size });
}

/** Parse the "a b c | d" form into an augmented matrix row list. */
export function parseAugmented(text: string): ToolOutcome<number[][]> {
  const cleaned = (text || "")
    .split(/\r?\n/)
    .map((line) => line.replace(/\|/g, " "))
    .join("\n");
  return parseMatrix(cleaned);
}

/** Matrix helpers that the UI needs for a "size must match" message. */
export function describeShape(m: number[][]): string {
  return `${m.length}×${m[0]?.length ?? 0}`;
}

/** Guard used by the calculator UI before calling add/sub. */
export function checkSameShape(a: number[][], b: number[][]): string | null {
  return assertSameShape(a, b);
}
