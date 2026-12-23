import { describe, expect, it } from "vitest";
import { dcReport, parseNetlist, parseSpiceValue, solveDc } from "../dc";
import { buildLogicTable, evaluateLogic, parseLogic, tableTsv } from "../logic";

describe("dc", () => {
  it("parses SPICE values", () => {
    expect(parseSpiceValue("1k")).toBe(1000);
    expect(parseSpiceValue("4.7k")).toBeCloseTo(4700);
    expect(parseSpiceValue("100n")).toBeCloseTo(1e-7);
    expect(parseSpiceValue("2.2Meg")).toBeCloseTo(2.2e6);
    expect(parseSpiceValue("5")).toBe(5);
    expect(Number.isNaN(parseSpiceValue("1x"))).toBe(true);
  });

  it("solves a two-resistor divider", () => {
    const net = parseNetlist("V1 1 0 10\nR1 1 2 1k\nR2 2 0 1k");
    if (!net.ok) throw new Error("parse failed");
    const solved = solveDc(net.value);
    if (!solved.ok) throw new Error(solved.issues[0].message);
    const volts = new Map(solved.value.voltages.map((node) => [node.node, node.volts]));
    expect(volts.get("1")).toBeCloseTo(10, 9);
    expect(volts.get("2")).toBeCloseTo(5, 9);
    const r1 = solved.value.currents.find((branch) => branch.name === "R1");
    expect(r1?.amps).toBeCloseTo(0.005, 9);
    const sourcePower = solved.value.power.find((item) => item.name === "V1");
    expect(sourcePower?.watts).toBeCloseTo(-0.05, 6);
    expect(dcReport(solved.value)).toContain("功率平衡");
  });

  it("handles a current source injection", () => {
    // 1 mA pushed from node 0 into node 1 across 1k gives 1 V.
    const net = parseNetlist("I1 0 1 1m\nR1 1 0 1k");
    if (!net.ok) throw new Error("parse failed");
    const solved = solveDc(net.value);
    if (!solved.ok) throw new Error(solved.issues[0].message);
    expect(solved.value.voltages.find((node) => node.node === "1")?.volts).toBeCloseTo(1, 9);
  });

  it("reports an inconsistent network as singular", () => {
    const net = parseNetlist("V1 1 0 5\nV2 1 0 3");
    if (!net.ok) throw new Error("parse failed");
    const solved = solveDc(net.value);
    expect(solved.ok).toBe(false);
  });

  it("rejects a netlist without ground and unknown parts", () => {
    expect(parseNetlist("R1 1 2 1k").ok).toBe(false);
    const bad = parseNetlist("Q1 1 0 5");
    expect(bad.ok).toBe(false);
    if (!bad.ok) expect(bad.issues[0].message).toContain("不认识元件");
  });
});

describe("logic", () => {
  const HALF_ADDER = `IN a b
XOR s a b
AND c a b
OUT sum s
OUT carry c`;

  it("evaluates a half adder for every input", () => {
    const parsed = parseLogic(HALF_ADDER);
    if (!parsed.ok) throw new Error("parse failed");
    const table = buildLogicTable(parsed.value);
    expect(table.exhaustive).toBe(true);
    expect(table.rows).toHaveLength(4);
    const sums = table.rows.map((row) => (row.results.sum ? 1 : 0));
    const carries = table.rows.map((row) => (row.results.carry ? 1 : 0));
    expect(sums).toEqual([0, 1, 1, 0]);
    expect(carries).toEqual([0, 0, 0, 1]);
    expect(tableTsv(table).split("\n")[0]).toBe("a\tb\tsum\tcarry");
  });

  it("supports NOT, NAND and multi-level nets", () => {
    const parsed = parseLogic("IN a b\nNAND n a b\nNOT y n\nOUT out y");
    if (!parsed.ok) throw new Error("parse failed");
    const result = evaluateLogic(parsed.value, { a: true, b: true });
    expect(result.ok && result.value.out).toBe(true);
    const other = evaluateLogic(parsed.value, { a: true, b: false });
    expect(other.ok && other.value.out).toBe(false);
  });

  it("rejects undefined signals and wrong arity", () => {
    const missing = parseLogic("IN a\nAND g a z");
    expect(missing.ok).toBe(false);
    if (!missing.ok) expect(missing.issues[0].message).toContain("未定义");
    const arity = parseLogic("IN a b\nNOT n a b");
    expect(arity.ok).toBe(false);
  });

  it("detects a combinational loop", () => {
    const parsed = parseLogic("IN a\nAND g1 a g2\nAND g2 g1 a\nOUT y g1");
    if (!parsed.ok) throw new Error("parse failed");
    const result = evaluateLogic(parsed.value, { a: true });
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.issues[0].message).toContain("组合环路");
  });
});
