/**
 * Boolean minimisation by Quine–McCluskey, plus the truth table the K-map is
 * drawn from. Two to five variables, optional don't-care cells.
 */

export type Implicant = { pattern: string; covers: number[] };

export type KmapResult = {
  variables: string[];
  size: number;
  minterms: number[];
  dontCares: number[];
  primes: Implicant[];
  essential: Implicant[];
  chosen: Implicant[];
  expression: string;
  terms: { pattern: string; expression: string; covers: number[] }[];
  truth: { index: number; bits: string; value: "1" | "0" | "X" }[];
  issues: string[];
};

const DEFAULT_NAMES = ["A", "B", "C", "D", "E"];

/** Parse `1,3,5-7` into a sorted, unique list of cell numbers. */
export function parseCells(input: string, size: number): { cells: number[]; issues: string[] } {
  const issues: string[] = [];
  const cells = new Set<number>();
  for (const chunk of (input || "").split(/[,\s]+/).filter(Boolean)) {
    const range = /^(\d+)\s*-\s*(\d+)$/.exec(chunk);
    if (range) {
      const start = Number(range[1]);
      const end = Number(range[2]);
      if (start > end) issues.push(`区间 ${chunk} 起点大于终点，已按交换处理。`);
      for (let value = Math.min(start, end); value <= Math.max(start, end); value += 1) {
        if (value >= size) issues.push(`编号 ${value} 超出 0–${size - 1}，已忽略。`);
        else cells.add(value);
      }
      continue;
    }
    if (!/^\d+$/.test(chunk)) {
      issues.push(`看不懂「${chunk}」，只接受十进制编号和 a-b 区间。`);
      continue;
    }
    const value = Number(chunk);
    if (value >= size) issues.push(`编号 ${value} 超出 0–${size - 1}，已忽略。`);
    else cells.add(value);
  }
  return { cells: [...cells].sort((a, b) => a - b), issues };
}

function toBits(value: number, width: number): string {
  return value.toString(2).padStart(width, "0");
}

function merge(a: string, b: string): string | null {
  let diff = 0;
  let pattern = "";
  for (let index = 0; index < a.length; index += 1) {
    if (a[index] === b[index]) pattern += a[index];
    else if (a[index] === "-" || b[index] === "-") return null;
    else {
      diff += 1;
      pattern += "-";
      if (diff > 1) return null;
    }
  }
  return diff === 1 ? pattern : null;
}

function covers(pattern: string, bits: string): boolean {
  for (let index = 0; index < pattern.length; index += 1) {
    if (pattern[index] !== "-" && pattern[index] !== bits[index]) return false;
  }
  return true;
}

function expressionOf(pattern: string, variables: string[]): string {
  let out = "";
  for (let index = 0; index < pattern.length; index += 1) {
    if (pattern[index] === "-") continue;
    out += pattern[index] === "1" ? variables[index] : `${variables[index]}'`;
  }
  return out || "1";
}

/** Minimise a sum-of-products function over 2–5 variables. */
export function minimize(mintermInput: string, dontCareInput: string, variableCount: number, names?: string[]): KmapResult {
  const width = Math.min(5, Math.max(2, variableCount));
  const size = 1 << width;
  const variables = (names && names.length >= width ? names : DEFAULT_NAMES).slice(0, width);
  const issues: string[] = [];

  const on = parseCells(mintermInput, size);
  const dc = parseCells(dontCareInput, size);
  issues.push(...on.issues, ...dc.issues);
  const minterms = on.cells.filter((cell) => !dc.cells.includes(cell));
  if (!minterms.length) issues.push("没有任何最小项为 1，输出恒为 0。");

  const ones = new Set([...minterms, ...dc.cells]);
  let groups = new Map<string, number[]>([...ones].map((cell) => [toBits(cell, width), [cell]]));
  const primes = new Map<string, number[]>();

  while (groups.size) {
    const used = new Set<string>();
    const next = new Map<string, number[]>();
    const keys = [...groups.keys()].sort();
    for (let a = 0; a < keys.length; a += 1) {
      for (let b = a + 1; b < keys.length; b += 1) {
        const merged = merge(keys[a], keys[b]);
        if (!merged) continue;
        used.add(keys[a]);
        used.add(keys[b]);
        const coversList = [...(groups.get(keys[a]) ?? []), ...(groups.get(keys[b]) ?? [])];
        const existing = next.get(merged) ?? [];
        next.set(merged, [...new Set([...existing, ...coversList])]);
      }
    }
    for (const [pattern, cells] of groups) {
      if (!used.has(pattern) && !primes.has(pattern)) primes.set(pattern, cells);
    }
    groups = next;
  }

  const primeList: Implicant[] = [...primes.entries()]
    .map(([pattern, cells]) => ({ pattern, covers: cells.filter((cell) => minterms.includes(cell)).sort((a, b) => a - b) }))
    .filter((implicant) => implicant.covers.length > 0)
    .sort((a, b) => b.covers.length - a.covers.length || a.pattern.localeCompare(b.pattern));

  const essential: Implicant[] = [];
  for (const cell of minterms) {
    const candidates = primeList.filter((implicant) => implicant.covers.includes(cell));
    if (candidates.length === 1) {
      if (!essential.some((implicant) => implicant.pattern === candidates[0].pattern)) essential.push(candidates[0]);
    }
  }

  const chosen = [...essential];
  const uncovered = new Set(minterms);
  for (const implicant of chosen) for (const cell of implicant.covers) uncovered.delete(cell);
  while (uncovered.size) {
    const best = primeList
      .filter((implicant) => !chosen.some((entry) => entry.pattern === implicant.pattern))
      .map((implicant) => ({ implicant, gain: implicant.covers.filter((cell) => uncovered.has(cell)).length }))
      .sort((a, b) => b.gain - a.gain)[0];
    if (!best || best.gain === 0) break;
    chosen.push(best.implicant);
    for (const cell of best.implicant.covers) uncovered.delete(cell);
  }

  const terms = chosen
    .sort((a, b) => a.pattern.localeCompare(b.pattern))
    .map((implicant) => ({
      pattern: implicant.pattern,
      expression: expressionOf(implicant.pattern, variables),
      covers: implicant.covers,
    }));

  const expression = terms.length ? terms.map((term) => term.expression).join(" + ") : "0";
  const truth = Array.from({ length: size }, (_, index) => {
    const bits = toBits(index, width);
    const value: "1" | "0" | "X" = minterms.includes(index) ? "1" : dc.cells.includes(index) ? "X" : "0";
    return { index, bits, value };
  });

  return { variables, size, minterms, dontCares: dc.cells, primes: primeList, essential, chosen, expression, terms, truth, issues };
}

/** A 4×4 or 2×N grid of cell indices in Gray-code order, for drawing the map. */
export function grayGrid(width: number): number[][] {
  const rows = width >= 4 ? 2 : 1;
  const cols = width >= 4 ? 2 : 1;
  void rows;
  void cols;
  const bits = Array.from({ length: width }, (_, index) => index);
  const rowBits = bits.slice(0, Math.ceil(width / 2));
  const colBits = bits.slice(Math.ceil(width / 2));
  const gray = (count: number): number[] => Array.from({ length: 1 << count }, (_, index) => index ^ (index >> 1));
  const rowCodes = gray(rowBits.length);
  const colCodes = gray(colBits.length);
  return rowCodes.map((rowCode) =>
    colCodes.map((colCode) => (rowCode << colBits.length) | colCode)
  );
}
