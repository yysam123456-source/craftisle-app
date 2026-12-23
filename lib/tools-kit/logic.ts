/**
 * Combinational logic from a netlist, plus a full truth table when the circuit
 * is small enough to enumerate.
 *
 * Lines:
 *   IN a b c            primary inputs
 *   AND g1 a b          gate output, then its inputs (NOT/BUF take one)
 *   XOR x1 a b
 *   OUT y g1            outputs to report
 */

import { fail, ok, type ToolOutcome } from "./types";

export type GateFn = "AND" | "OR" | "NOT" | "NAND" | "NOR" | "XOR" | "XNOR" | "BUF";

export interface Gate {
  name: string;
  fn: GateFn;
  inputs: string[];
}

export interface LogicCircuit {
  inputs: string[];
  gates: Gate[];
  outputs: { name: string; signal: string }[];
}

export interface LogicRow {
  /** Assignment, keyed by input name. */
  values: Record<string, boolean>;
  /** Output values, keyed by output name. */
  results: Record<string, boolean>;
}

const ARITY: Record<GateFn, number> = {
  AND: 2, OR: 2, NAND: 2, NOR: 2, XOR: 2, XNOR: 2, NOT: 1, BUF: 1,
};

/** Parse the netlist. */
export function parseLogic(text: string): ToolOutcome<LogicCircuit> {
  const inputs: string[] = [];
  const gates: Gate[] = [];
  const outputs: { name: string; signal: string }[] = [];
  const issues: string[] = [];

  text.split(/\r?\n/).forEach((line, index) => {
    const clean = line.replace(/[#;].*$/, "").trim();
    if (!clean) return;
    const parts = clean.split(/\s+/);
    const keyword = parts[0].toUpperCase();

    if (keyword === "IN") {
      if (parts.length < 2) {
        issues.push(`第 ${index + 1} 行 IN 后面要有信号名。`);
        return;
      }
      for (const name of parts.slice(1)) {
        if (!inputs.includes(name)) inputs.push(name);
      }
      return;
    }

    if (keyword === "OUT") {
      if (parts.length !== 3) {
        issues.push(`第 ${index + 1} 行 OUT 需要：OUT 名称 信号。`);
        return;
      }
      outputs.push({ name: parts[1], signal: parts[2] });
      return;
    }

    if (keyword in ARITY) {
      const fn = keyword as GateFn;
      if (parts.length !== 3 + (ARITY[fn] - 1)) {
        issues.push(`第 ${index + 1} 行 ${fn} 需要 ${ARITY[fn]} 个输入。`);
        return;
      }
      gates.push({ name: parts[1], fn, inputs: parts.slice(2) });
      return;
    }

    issues.push(`第 ${index + 1} 行不认识：${clean}`);
  });

  if (issues.length) return { ok: false, issues: issues.map((message) => ({ message })) };
  if (!gates.length) return fail("没有读到门电路，例如 AND g1 a b。");
  if (!inputs.length) return fail("没有声明输入：加一行 IN a b。");

  const known = new Set<string>([...inputs, ...gates.map((gate) => gate.name)]);
  for (const gate of gates) {
    for (const signal of gate.inputs) {
      if (!known.has(signal)) issues.push(`门 ${gate.name} 的输入 ${signal} 未定义。`);
    }
  }
  for (const output of outputs) {
    if (!known.has(output.signal)) issues.push(`输出 ${output.name} 引用了未定义的信号 ${output.signal}。`);
  }
  if (issues.length) return { ok: false, issues: issues.map((message) => ({ message })) };

  return ok({ inputs, gates, outputs });
}

function apply(fn: GateFn, values: boolean[]): boolean {
  switch (fn) {
    case "AND": return values.every(Boolean);
    case "OR": return values.some(Boolean);
    case "NAND": return !values.every(Boolean);
    case "NOR": return !values.some(Boolean);
    case "XOR": return values.reduce((acc, value) => acc !== value, false);
    case "XNOR": return !values.reduce((acc, value) => acc !== value, false);
    case "NOT": return !values[0];
    case "BUF": return values[0];
    default: return false;
  }
}

/** Evaluate one assignment, resolving gates in dependency order. */
export function evaluateLogic(circuit: LogicCircuit, assignment: Record<string, boolean>): ToolOutcome<Record<string, boolean>> {
  const values = new Map<string, boolean>(Object.entries(assignment));
  const pending = new Map(circuit.gates.map((gate) => [gate.name, gate]));
  const resolved: Record<string, boolean> = {};
  let progress = true;

  while (pending.size && progress) {
    progress = false;
    for (const [name, gate] of [...pending.entries()]) {
      if (gate.inputs.every((signal) => values.has(signal))) {
        const result = apply(gate.fn, gate.inputs.map((signal) => values.get(signal) === true));
        values.set(name, result);
        resolved[name] = result;
        pending.delete(name);
        progress = true;
      }
    }
  }

  if (pending.size) {
    return fail(`存在组合环路：${[...pending.keys()].join("、")}`);
  }

  for (const output of circuit.outputs) {
    resolved[output.name] = values.get(output.signal) === true;
  }
  return ok(resolved);
}

export interface LogicTable {
  inputs: string[];
  outputs: string[];
  rows: LogicRow[];
  /** True when 2^inputs was small enough to enumerate. */
  exhaustive: boolean;
  issues: string[];
}

/** Truth table over every input combination (capped at `limit` inputs). */
export function buildLogicTable(circuit: LogicCircuit, limit = 12): LogicTable {
  const names = circuit.inputs;
  const outputs = circuit.outputs.map((output) => output.name);
  const issues: string[] = [];

  if (names.length > limit) {
    return { inputs: names, outputs, rows: [], exhaustive: false, issues: [`输入超过 ${limit} 个，跳过穷举。`] };
  }

  const rows: LogicRow[] = [];
  const total = 2 ** names.length;
  for (let index = 0; index < total; index += 1) {
    const values: Record<string, boolean> = {};
    names.forEach((name, position) => {
      values[name] = ((index >> (names.length - 1 - position)) & 1) === 1;
    });
    const evaluated = evaluateLogic(circuit, values);
    if (!evaluated.ok) {
      issues.push(evaluated.issues[0].message);
      break;
    }
    rows.push({ values, results: evaluated.value });
  }

  return { inputs: names, outputs, rows, exhaustive: true, issues };
}

/** Tab-separated table, ready to paste into a spreadsheet. */
export function tableTsv(table: LogicTable): string {
  const head = [...table.inputs, ...table.outputs].join("\t");
  const body = table.rows.map((row) =>
    [...table.inputs.map((name) => (row.values[name] ? 1 : 0)), ...table.outputs.map((name) => (row.results[name] ? 1 : 0))].join("\t"),
  );
  return [head, ...body].join("\n");
}
