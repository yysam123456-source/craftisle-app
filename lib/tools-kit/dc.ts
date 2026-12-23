/**
 * DC operating point of a linear resistive network, by modified nodal analysis.
 *
 * Netlist lines are SPICE-shaped but reduced to three elements:
 *   R1 a b 1k       resistor (Ω, k/M/m suffixes understood)
 *   V1 a b 5        ideal voltage source, + at a
 *   I1 a b 1m       current source, current flows through it from a to b
 * Node 0 (or GND / ground) is the reference.
 */

import { fail, ok, type ToolOutcome } from "./types";

export type ElementKind = "R" | "V" | "I";

export interface Element {
  name: string;
  kind: ElementKind;
  /** Positive node. */
  a: string;
  /** Negative node. */
  b: string;
  /** Resistance (Ω) for R, volts for V, amperes for I. */
  value: number;
}

export interface Netlist {
  elements: Element[];
  nodes: string[];
}

export interface DcResult {
  /** Voltage at every node, ground included at 0 V. */
  voltages: { node: string; volts: number }[];
  /** Current through each element, positive from node a to node b. */
  currents: { name: string; amps: number }[];
  /** Power dissipated (R) or delivered (V, I), in watts. */
  power: { name: string; watts: number }[];
  warnings: string[];
}

const SUFFIX: Record<string, number> = {
  "": 1, p: 1e-12, n: 1e-9, u: 1e-6, "µ": 1e-6, m: 1e-3, k: 1e3, meg: 1e6, g: 1e9,
};

/** Parse a SPICE-ish value: 4.7k, 100n, 2.2Meg, 5. */
export function parseSpiceValue(text: string): number {
  const cleaned = text.trim().toLowerCase().replace(/[,\s]/g, "");
  const match = /^(-?\d*\.?\d+(?:e[-+]?\d+)?)([a-zµ]*)$/.exec(cleaned);
  if (!match) return Number.NaN;
  const factor = SUFFIX[match[2]];
  if (factor === undefined) return Number.NaN;
  return Number(match[1]) * factor;
}

function normalNode(raw: string): string {
  const lower = raw.trim().toLowerCase();
  if (lower === "gnd" || lower === "ground" || lower === "0") return "0";
  return raw.trim();
}

/** Parse the netlist text into elements and the node list. */
export function parseNetlist(text: string): ToolOutcome<Netlist> {
  const elements: Element[] = [];
  const nodes = new Set<string>();
  const seen = new Set<string>();
  const issues: string[] = [];

  const lines = text.split(/\r?\n/);
  lines.forEach((line, index) => {
    const clean = line.replace(/[#;].*$/, "").trim();
    if (!clean) return;
    const parts = clean.split(/\s+/);
    if (parts.length < 3) {
      issues.push(`第 ${index + 1} 行字段不足：${clean}`);
      return;
    }
    const [rawName, a, b, rawValue] = parts;
    const kind = rawName[0]?.toUpperCase();
    if (kind !== "R" && kind !== "V" && kind !== "I") {
      issues.push(`第 ${index + 1} 行不认识元件 ${rawName}（只支持 R / V / I）。`);
      return;
    }
    if (!rawValue) {
      issues.push(`第 ${index + 1} 行缺少数值：${clean}`);
      return;
    }
    const value = parseSpiceValue(rawValue);
    if (!Number.isFinite(value)) {
      issues.push(`第 ${index + 1} 行数值看不懂：${rawValue}`);
      return;
    }
    if (kind === "R" && value <= 0) {
      issues.push(`第 ${index + 1} 行电阻必须大于 0。`);
      return;
    }
    const name = rawName;
    if (seen.has(name)) {
      issues.push(`元件名重复：${name}`);
      return;
    }
    seen.add(name);
    const na = normalNode(a);
    const nb = normalNode(b);
    nodes.add(na);
    nodes.add(nb);
    elements.push({ name, kind, a: na, b: nb, value });
  });

  if (issues.length) return { ok: false, issues: issues.map((message) => ({ message })) };
  if (!elements.length) return fail("没有读到元件，每行形如 R1 1 0 1k。");
  if (!nodes.has("0")) return fail("缺少参考地：请用节点 0（或 GND）接一个元件。");
  if (nodes.size < 2) return fail("至少需要两个节点。");

  return ok({ elements, nodes: [...nodes] });
}

function solve(matrix: number[][], rhs: number[]): number[] | null {
  const n = rhs.length;
  const m = matrix.map((row, index) => [...row, rhs[index]]);

  for (let col = 0; col < n; col += 1) {
    let pivot = col;
    for (let row = col + 1; row < n; row += 1) {
      if (Math.abs(m[row][col]) > Math.abs(m[pivot][col])) pivot = row;
    }
    if (Math.abs(m[pivot][col]) < 1e-12) return null;
    [m[col], m[pivot]] = [m[pivot], m[col]];

    const lead = m[col][col];
    for (let k = col; k <= n; k += 1) m[col][k] /= lead;

    for (let row = 0; row < n; row += 1) {
      if (row === col) continue;
      const factor = m[row][col];
      if (factor === 0) continue;
      for (let k = col; k <= n; k += 1) m[row][k] -= factor * m[col][k];
    }
  }
  return m.map((row) => row[n]);
}

/** Solve the network and return node voltages, branch currents and power. */
export function solveDc(netlist: Netlist): ToolOutcome<DcResult> {
  const others = netlist.nodes.filter((node) => node !== "0");
  const index = new Map(others.map((node, position) => [node, position]));
  const sources = netlist.elements.filter((element) => element.kind === "V");
  const size = others.length + sources.length;

  const g: number[][] = Array.from({ length: size }, () => new Array<number>(size).fill(0));
  const rhs = new Array<number>(size).fill(0);
  const warnings: string[] = [];

  const slot = (node: string): number | null => (node === "0" ? null : index.get(node) ?? null);

  for (const element of netlist.elements) {
    const ia = slot(element.a);
    const ib = slot(element.b);
    if (element.kind === "R") {
      const conductance = 1 / element.value;
      if (ia !== null) g[ia][ia] += conductance;
      if (ib !== null) g[ib][ib] += conductance;
      if (ia !== null && ib !== null) {
        g[ia][ib] -= conductance;
        g[ib][ia] -= conductance;
      }
    } else if (element.kind === "I") {
      // SPICE convention: current flows from a to b inside the source.
      if (ia !== null) rhs[ia] -= element.value;
      if (ib !== null) rhs[ib] += element.value;
    }
  }

  sources.forEach((source, position) => {
    const row = others.length + position;
    const ia = slot(source.a);
    const ib = slot(source.b);
    if (ia !== null) {
      g[ia][row] += 1;
      g[row][ia] += 1;
    }
    if (ib !== null) {
      g[ib][row] -= 1;
      g[row][ib] -= 1;
    }
    rhs[row] = source.value;
  });

  const solution = solve(g, rhs);
  if (!solution) {
    return fail("矩阵奇异：检查是否有悬空节点、串联的理想电压源，或对地没有直流通路。");
  }

  const volts = new Map<string, number>([["0", 0]]);
  others.forEach((node, position) => volts.set(node, solution[position]));

  const currents: { name: string; amps: number }[] = [];
  const power: { name: string; watts: number }[] = [];

  for (const element of netlist.elements) {
    const va = volts.get(element.a) ?? 0;
    const vb = volts.get(element.b) ?? 0;
    if (element.kind === "R") {
      const amps = (va - vb) / element.value;
      currents.push({ name: element.name, amps });
      power.push({ name: element.name, watts: amps * amps * element.value });
    } else if (element.kind === "V") {
      // The extra unknown is the current entering the source at its + node.
      const position = sources.findIndex((source) => source.name === element.name);
      const amps = solution[others.length + position];
      currents.push({ name: element.name, amps });
      power.push({ name: element.name, watts: (va - vb) * amps });
    } else {
      currents.push({ name: element.name, amps: element.value });
      power.push({ name: element.name, watts: (va - vb) * element.value });
    }
  }

  for (const node of others) {
    const touches = netlist.elements.some((element) => element.a === node || element.b === node);
    if (!touches) warnings.push(`节点 ${node} 没有连接任何元件。`);
  }
  if (!netlist.elements.some((element) => element.kind === "V")) {
    warnings.push("没有电压源：所有电压都是相对的，只有电流与功率有意义。");
  }
  const total = power.reduce((sum, item) => sum + item.watts, 0);
  warnings.push(`功率平衡：元件合计 ${total.toFixed(6)} W（理想元件下应接近 0）。`);

  return ok({
    voltages: [...volts.entries()].map(([node, value]) => ({ node, volts: value })),
    currents,
    power,
    warnings,
  });
}

/** Human-readable operating point. */
export function dcReport(result: DcResult): string {
  const v = (value: number) => `${value.toFixed(4)} V`;
  const a = (value: number) => `${(value * 1000).toFixed(3)} mA`;
  const w = (value: number) => `${(value * 1000).toFixed(3)} mW`;
  const lines = ["# 直流工作点", "", "## 节点电压", ""];
  for (const node of result.voltages) lines.push(`- 节点 ${node.node}: ${v(node.volts)}`);
  lines.push("", "## 支路电流", "");
  for (const branch of result.currents) lines.push(`- ${branch.name}: ${a(branch.amps)}`);
  lines.push("", "## 功率", "");
  for (const item of result.power) lines.push(`- ${item.name}: ${w(item.watts)}`);
  lines.push("", "## 提示", "");
  for (const warning of result.warnings) lines.push(`- ${warning}`);
  return lines.join("\n");
}
