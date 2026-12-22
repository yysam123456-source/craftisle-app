import { describe, expect, it } from "vitest";
import { computeRegions, formatReport, parseSets, renderVennSvg } from "../venn";
import { describeGraph, layoutGraph, parseDot, renderDotSvg } from "../dot-graph";
import { formatEr, layoutEr, parseEr, renderErSvg } from "../er-diagram";

const SETS = `Frontend = HTML, CSS, JS
Backend = JS, SQL
Design = CSS, Figma`;

describe("parseSets", () => {
  it("parses three named sets", () => {
    const result = parseSets(SETS);
    if (!result.ok) throw new Error(result.issues[0].message);
    expect(result.value).toHaveLength(3);
    expect(result.value[0]).toEqual({ name: "Frontend", items: ["HTML", "CSS", "JS"] });
  });

  it("accepts a colon separator and a bare name line", () => {
    const result = parseSets("A: x, y\nB\nz, w");
    if (!result.ok) throw new Error(result.issues[0].message);
    expect(result.value[1]).toEqual({ name: "B", items: ["z", "w"] });
  });

  it("skips comments and blank lines", () => {
    const result = parseSets("# note\nA = x\n\nB = y");
    if (!result.ok) throw new Error(result.issues[0].message);
    expect(result.value.map((set) => set.name)).toEqual(["A", "B"]);
  });

  it("needs at least two sets", () => {
    expect(parseSets("A = x").ok).toBe(false);
  });

  it("refuses a fourth set", () => {
    expect(parseSets("A = x\nB = y\nC = z\nD = w").ok).toBe(false);
  });

  it("reports a duplicated set name", () => {
    const result = parseSets("A = x\nA = y");
    expect(result.ok).toBe(false);
    if (result.ok) return;
    expect(result.issues[0].message).toContain("twice");
  });

  it("reports a line that names no set", () => {
    const result = parseSets("x, y");
    expect(result.ok).toBe(false);
  });
});

describe("computeRegions", () => {
  const parsed = parseSets(SETS);
  const sets = parsed.ok ? parsed.value : [];

  it("groups items by membership mask", () => {
    const result = computeRegions(sets);
    const frontendOnly = result.regions.find((region) => region.mask === 1);
    expect(frontendOnly?.items).toEqual(["HTML"]);
  });

  it("counts a shared item once per region", () => {
    const result = computeRegions(sets);
    const total = result.regions.reduce((sum, region) => sum + region.items.length, 0);
    expect(total).toBe(5); // HTML, SQL, Figma, JS (F∩B), CSS (F∩D)
  });

  it("lists items that sit in two sets", () => {
    const result = computeRegions(sets);
    expect(result.shared).toEqual(["CSS", "JS"]);
  });

  it("tracks duplicates inside one set", () => {
    const withDup = parseSets("A = x, x\nB = y");
    if (!withDup.ok) throw new Error("unexpected");
    expect(computeRegions(withDup.value).duplicates).toEqual(["x (A)"]);
  });

  it("formats a readable report", () => {
    const report = formatReport(computeRegions(sets));
    expect(report).toContain("Frontend only: 1 (HTML)");
    expect(report).toContain("CSS");
  });
});

describe("renderVennSvg", () => {
  const parsed = parseSets(SETS);
  const sets = parsed.ok ? parsed.value : [];

  it("emits a complete svg with one circle per set", () => {
    const svg = renderVennSvg(computeRegions(sets));
    expect(svg.startsWith("<svg")).toBe(true);
    expect((svg.match(/<circle /g) ?? []).length).toBe(3);
    expect(svg).toContain("</svg>");
  });

  it("draws two circles for two sets", () => {
    const two = parseSets("A = x, y\nB = y, z");
    if (!two.ok) throw new Error("unexpected");
    const svg = renderVennSvg(computeRegions(two.value));
    expect((svg.match(/<circle /g) ?? []).length).toBe(2);
  });

  it("escapes set names", () => {
    const odd = parseSets('<Front> = x\nB = y');
    if (!odd.ok) throw new Error("unexpected");
    const svg = renderVennSvg(computeRegions(odd.value));
    expect(svg).toContain("&lt;Front&gt;");
    expect(svg).not.toContain("<Front>");
  });
});

describe("parseDot", () => {
  const okSample = `digraph build {
    rankdir=LR
    node [shape=box]
    a -> b -> c
    c -> d [label="done"]
    d [label="Deploy"]
  }`;

  it("parses nodes, edges, labels and rankdir", () => {
    const result = parseDot(okSample);
    if (!result.ok) throw new Error(result.issues[0].message);
    expect(result.value.directed).toBe(true);
    expect(result.value.rankdir).toBe("LR");
    expect(result.value.nodes).toHaveLength(4);
    expect(result.value.edges).toHaveLength(3);
    expect(result.value.nodes.find((node) => node.id === "d")?.label).toBe("Deploy");
    expect(result.value.edges[2].label).toBe("done");
  });

  it("accepts an undirected graph", () => {
    const result = parseDot("graph { a -- b }");
    if (!result.ok) throw new Error(result.issues[0].message);
    expect(result.value.directed).toBe(false);
  });

  it("applies node defaults declared in a node block", () => {
    const result = parseDot('digraph { node [shape=ellipse] a -> b }');
    if (!result.ok) throw new Error(result.issues[0].message);
    expect(result.value.nodes[0].shape).toBe("ellipse");
  });

  it("rejects input that does not start with digraph or graph", () => {
    expect(parseDot("a -> b").ok).toBe(false);
  });

  it("rejects an empty graph", () => {
    expect(parseDot("digraph {}").ok).toBe(false);
  });

  it("ignores comments", () => {
    const result = parseDot("digraph { // note\n a -> b }");
    if (!result.ok) throw new Error(result.issues[0].message);
    expect(result.value.edges).toHaveLength(1);
  });
});

describe("layoutGraph", () => {
  it("puts a chain in consecutive layers", () => {
    const parsed = parseDot("digraph { a -> b -> c }");
    if (!parsed.ok) throw new Error("unexpected");
    const { layout } = layoutGraph(parsed.value);
    const a = layout.positions.get("a")!;
    const c = layout.positions.get("c")!;
    expect(a.y).toBeLessThan(c.y);
  });

  it("detects a cycle instead of looping forever", () => {
    const parsed = parseDot("digraph { a -> b -> a }");
    if (!parsed.ok) throw new Error("unexpected");
    const { cyclic } = layoutGraph(parsed.value);
    expect(cyclic).toBe(true);
  });

  it("lays out left to right when asked", () => {
    const parsed = parseDot("digraph { rankdir=LR a -> b }");
    if (!parsed.ok) throw new Error("unexpected");
    const { layout } = layoutGraph(parsed.value);
    expect(layout.positions.get("a")!.x).toBeLessThan(layout.positions.get("b")!.x);
  });
});

describe("renderDotSvg", () => {
  it("emits one rect per node and one line per edge", () => {
    const parsed = parseDot("digraph { a -> b b -> c }");
    if (!parsed.ok) throw new Error("unexpected");
    const svg = renderDotSvg(parsed.value);
    expect((svg.match(/<line /g) ?? []).length).toBe(2);
    expect(svg).toContain("<rect");
  });

  it("describes the graph in words", () => {
    const parsed = parseDot("digraph { a -> b }");
    if (!parsed.ok) throw new Error("unexpected");
    expect(describeGraph(parsed.value)).toContain("2 nodes and 1 edges");
  });
});

describe("parseEr", () => {
  const sample = `table users {
  id int pk
  email varchar unique
  team_id int -> teams.id
}`;

  it("parses a table with flags and a reference", () => {
    const result = parseEr(sample);
    if (!result.ok) throw new Error(result.issues[0].message);
    const users = result.value.tables[0];
    expect(users.fields[0].pk).toBe(true);
    expect(users.fields[1].unique).toBe(true);
    expect(users.fields[2].references).toEqual({ table: "teams", field: "id" });
    expect(result.value.relations).toEqual([{ from: "users", fromField: "team_id", to: "teams", toField: "id" }]);
  });

  it("creates a stub table for an undeclared reference", () => {
    const result = parseEr(sample);
    if (!result.ok) throw new Error("unexpected");
    expect(result.value.tables.map((table) => table.name)).toEqual(["users", "teams"]);
    expect(result.value.tables[1].fields[0].name).toBe("id");
  });

  it("reports an unclosed table", () => {
    const result = parseEr("table a {\n  id int pk");
    expect(result.ok).toBe(false);
    if (result.ok) return;
    expect(result.issues.some((issue) => issue.message.includes("never closed"))).toBe(true);
  });

  it("reports a field outside a table", () => {
    const result = parseEr("id int pk");
    expect(result.ok).toBe(false);
  });

  it("needs at least one table", () => {
    expect(parseEr("").ok).toBe(false);
  });

  it("rejects a bad reference form", () => {
    const result = parseEr("table a {\n  id int -> b\n}");
    expect(result.ok).toBe(false);
  });
});

describe("renderErSvg", () => {
  it("draws a header and one row per field", () => {
    const parsed = parseEr("table a {\n  id int pk\n  name varchar\n}");
    if (!parsed.ok) throw new Error("unexpected");
    const svg = renderErSvg(parsed.value);
    expect(svg).toContain("a");
    expect(svg).toContain("PK");
    expect(svg).toContain("varchar");
  });

  it("puts tables in a two-column grid by default", () => {
    const parsed = parseEr("table a {\n  id int pk\n}\ntable b {\n  id int pk\n}\ntable c {\n  id int pk\n}");
    if (!parsed.ok) throw new Error("unexpected");
    const layout = layoutEr(parsed.value);
    expect(layout.positions.get("a")!.y).toBe(layout.positions.get("b")!.y);
    expect(layout.positions.get("c")!.y).toBeGreaterThan(layout.positions.get("a")!.y);
  });

  it("writes a text equivalent", () => {
    const parsed = parseEr("table a {\n  id int pk\n}");
    if (!parsed.ok) throw new Error("unexpected");
    expect(formatEr(parsed.value)).toContain("a (1 fields)");
  });
});
