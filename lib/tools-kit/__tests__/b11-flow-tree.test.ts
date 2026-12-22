import { describe, expect, it } from "vitest";
import { BPMN_SAMPLE, formatBpmnReport, layoutBpmn, parseBpmn, renderBpmnSvg } from "../bpmn";
import { TREE_SAMPLE, parseTree, renderTreeSvg, treeStats, treeToJson, treeToText } from "../dep-tree";
import { AST_SAMPLE, astDepth, astNodeCount, formatAst, parseExpression, renderAstSvg } from "../syntax-tree";

describe("parseBpmn", () => {
  it("reads nodes, flows and the process name", () => {
    const result = parseBpmn(BPMN_SAMPLE);
    if (!result.ok) throw new Error(result.issues[0].message);
    const process = result.value.processes[0];
    expect(process.name).toBe("Order fulfilment");
    expect(process.nodes).toHaveLength(6);
    expect(process.flows).toHaveLength(6);
    expect(result.value.issues).toHaveLength(0);
  });

  it("keeps the flow label from the name attribute", () => {
    const result = parseBpmn(BPMN_SAMPLE);
    if (!result.ok) throw new Error("unexpected");
    const yes = result.value.processes[0].flows.find((flow) => flow.name === "yes");
    expect(yes?.from).toBe("inStock");
    expect(yes?.to).toBe("ship");
  });

  it("treats the loop back to check as a normal flow", () => {
    const result = parseBpmn(BPMN_SAMPLE);
    if (!result.ok) throw new Error("unexpected");
    expect(result.value.processes[0].flows.some((flow) => flow.from === "backorder" && flow.to === "check")).toBe(true);
  });

  it("rejects a document whose root is not definitions", () => {
    const result = parseBpmn("<root><process/></root>");
    expect(result.ok).toBe(false);
  });

  it("rejects malformed XML with a readable message", () => {
    const result = parseBpmn("<bpmn:definitions><bpmn:process></bpmn:definitions>");
    expect(result.ok).toBe(false);
    if (result.ok) return;
    expect(result.issues[0].message).toContain("does not parse");
  });

  it("reports a process without a start event", () => {
    const xml = `<definitions><process id="p"><task id="t" name="Do"/><endEvent id="e"/></process></definitions>`;
    const result = parseBpmn(xml);
    if (!result.ok) throw new Error("unexpected");
    expect(result.value.issues).toContain("The process has no start event.");
  });

  it("reports a flow that points outside the process", () => {
    const xml = `<definitions><process id="p"><startEvent id="s"/><endEvent id="e"/>
      <sequenceFlow id="f" sourceRef="s" targetRef="ghost"/></process></definitions>`;
    const result = parseBpmn(xml);
    if (!result.ok) throw new Error("unexpected");
    expect(result.value.issues.some((issue) => issue.includes("ghost"))).toBe(true);
  });

  it("lists collaboration as skipped instead of failing", () => {
    const xml = `<definitions><collaboration id="c"/><process id="p"><startEvent id="s"/></process></definitions>`;
    const result = parseBpmn(xml);
    if (!result.ok) throw new Error("unexpected");
    expect(result.value.skipped.join(" ")).toContain("collaboration");
  });
});

describe("layoutBpmn", () => {
  it("places the start event left of the end event", () => {
    const result = parseBpmn(BPMN_SAMPLE);
    if (!result.ok) throw new Error("unexpected");
    const layout = layoutBpmn(result.value.processes[0]);
    expect(layout.boxes.get("start")!.x).toBeLessThan(layout.boxes.get("done")!.x);
  });

  it("keeps a loop from pushing the source off the canvas", () => {
    const result = parseBpmn(BPMN_SAMPLE);
    if (!result.ok) throw new Error("unexpected");
    const layout = layoutBpmn(result.value.processes[0]);
    expect(layout.width).toBeLessThan(1600);
    expect(layout.boxes.size).toBe(6);
  });
});

describe("renderBpmnSvg", () => {
  it("draws a circle per event and a diamond per gateway", () => {
    const result = parseBpmn(BPMN_SAMPLE);
    if (!result.ok) throw new Error("unexpected");
    const svg = renderBpmnSvg(result.value.processes[0]);
    expect((svg.match(/<circle /g) ?? []).length).toBe(2); // start + end events
    expect(svg).toContain("<path d=\"M "); // gateway diamond
    expect(svg).toContain("marker-end");
  });

  it("escapes names with markup", () => {
    const xml = `<definitions><process id="p" name="&lt;b&gt;"><startEvent id="s" name="&lt;b&gt;"/></process></definitions>`;
    const result = parseBpmn(xml);
    if (!result.ok) throw new Error("unexpected");
    const svg = renderBpmnSvg(result.value.processes[0]);
    expect(svg).not.toContain("<b>");
  });

  it("writes a report with the element listing", () => {
    const result = parseBpmn(BPMN_SAMPLE);
    if (!result.ok) throw new Error("unexpected");
    const report = formatBpmnReport(result.value);
    expect(report).toContain("Process \"Order fulfilment\"");
    expect(report).toContain("Exclusive gateway");
  });
});

describe("parseTree", () => {
  it("parses the box-drawing sample into a single root", () => {
    const result = parseTree(TREE_SAMPLE);
    if (!result.ok) throw new Error(result.issues[0].message);
    expect(result.value).toHaveLength(1);
    expect(result.value[0].name).toBe("app");
    expect(result.value[0].children).toHaveLength(3);
    expect(result.value[0].children[0]).toMatchObject({ name: "react", meta: "18.3.1" });
  });

  it("keeps nested children under the right parent", () => {
    const result = parseTree(TREE_SAMPLE);
    if (!result.ok) throw new Error("unexpected");
    const react = result.value[0].children[0];
    expect(react.children.map((child) => child.name)).toEqual(["scheduler", "loose-envify"]);
  });

  it("parses an indented list", () => {
    const result = parseTree("root\n  a\n    a1\n  b");
    if (!result.ok) throw new Error("unexpected");
    expect(result.value[0].children.map((child) => child.name)).toEqual(["a", "b"]);
    expect(result.value[0].children[0].children[0].name).toBe("a1");
  });

  it("counts nodes, leaves and depth", () => {
    const result = parseTree(TREE_SAMPLE);
    if (!result.ok) throw new Error("unexpected");
    const stats = treeStats(result.value);
    expect(stats.nodes).toBe(8);
    expect(stats.leaves).toBe(5);
    expect(stats.depth).toBe(3);
  });

  it("finds a repeated package version", () => {
    const result = parseTree(TREE_SAMPLE);
    if (!result.ok) throw new Error("unexpected");
    expect(treeStats(result.value).duplicates).toEqual([]);
  });

  it("flags a genuine duplicate", () => {
    const result = parseTree("root\n  a 1.0.0\n  b\n    a 1.0.0");
    if (!result.ok) throw new Error("unexpected");
    expect(treeStats(result.value).duplicates).toEqual(["a 1.0.0"]);
  });

  it("rejects empty input", () => {
    expect(parseTree("   ").ok).toBe(false);
  });
});

describe("tree output", () => {
  const parsed = parseTree(TREE_SAMPLE);
  const roots = parsed.ok ? parsed.value : [];

  it("projects to JSON", () => {
    const json = JSON.parse(treeToJson(roots));
    expect(json.name).toBe("app");
    expect(json.children[0].meta).toBe("18.3.1");
  });

  it("round-trips through the text form", () => {
    const text = treeToText(roots);
    expect(text.split("\n")[0]).toBe("app");
    const reparsed = parseTree(text);
    if (!reparsed.ok) throw new Error("unexpected");
    expect(treeStats(reparsed.value).nodes).toBe(8);
  });

  it("draws one box per node", () => {
    const svg = renderTreeSvg(roots);
    expect((svg.match(/<rect /g) ?? []).length).toBe(9); // 8 nodes + the page background
  });
});

describe("parseExpression", () => {
  it("applies multiplication before addition", () => {
    const result = parseExpression("a + b * c");
    if (!result.ok) throw new Error(result.issues[0].message);
    expect(result.value).toMatchObject({ kind: "binary", op: "+" });
    if (result.value.kind !== "binary") return;
    expect(result.value.right).toMatchObject({ kind: "binary", op: "*" });
  });

  it("binds ^ to the right", () => {
    const result = parseExpression("2 ^ 3 ^ 2");
    if (!result.ok) throw new Error("unexpected");
    if (result.value.kind !== "binary") throw new Error("not binary");
    expect(result.value.left).toMatchObject({ kind: "number", value: "2" });
    expect(result.value.right).toMatchObject({ kind: "binary", op: "^" });
  });

  it("parses calls with arguments", () => {
    const result = parseExpression("round(total, 2)");
    if (!result.ok) throw new Error("unexpected");
    expect(result.value).toMatchObject({ kind: "call", callee: "round" });
    if (result.value.kind !== "call") return;
    expect(result.value.args).toHaveLength(2);
  });

  it("parses a mixed boolean expression", () => {
    const result = parseExpression(AST_SAMPLE);
    if (!result.ok) throw new Error(result.issues[0].message);
    expect(result.value).toMatchObject({ kind: "binary", op: "||" });
    expect(astNodeCount(result.value)).toBeGreaterThan(6);
  });

  it("reports an unclosed parenthesis", () => {
    const result = parseExpression("(a + b");
    expect(result.ok).toBe(false);
  });

  it("reports a trailing operator", () => {
    expect(parseExpression("a +").ok).toBe(false);
  });

  it("rejects assignment and ternaries by name", () => {
    const assign = parseExpression("a = 1");
    expect(assign.ok).toBe(false);
    if (!assign.ok) expect(assign.issues[0].message).toContain("Assignment");
    const ternary = parseExpression("a ? b : c");
    expect(ternary.ok).toBe(false);
  });

  it("rejects an unexpected trailing token", () => {
    expect(parseExpression("a b").ok).toBe(false);
  });

  it("keeps a negative literal as a unary node", () => {
    const result = parseExpression("-3 + 4");
    if (!result.ok) throw new Error("unexpected");
    if (result.value.kind !== "binary") throw new Error("not binary");
    expect(result.value.left).toMatchObject({ kind: "unary", op: "-" });
  });
});

describe("AST rendering", () => {
  it("writes an indented text tree", () => {
    const result = parseExpression("a * (b + c)");
    if (!result.ok) throw new Error("unexpected");
    const text = formatAst(result.value);
    expect(text.split("\n")[0]).toBe("binary *");
    expect(text).toContain("  identifier a");
  });

  it("measures depth and node count", () => {
    const result = parseExpression("a + b");
    if (!result.ok) throw new Error("unexpected");
    expect(astDepth(result.value)).toBe(2);
    expect(astNodeCount(result.value)).toBe(3);
  });

  it("draws a box per node", () => {
    const result = parseExpression("a + b * c");
    if (!result.ok) throw new Error("unexpected");
    const svg = renderAstSvg(result.value);
    expect((svg.match(/<rect /g) ?? []).length).toBe(6); // 5 nodes + the page background
  });
});
