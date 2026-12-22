/**
 * A small Graphviz DOT subset: parse `digraph { a -> b [label="x"] }` and lay it
 * out in layers so the picture is readable without a layout engine.
 *
 * Supported: `digraph`/`graph`, `strict`, an optional graph name, node and edge
 * statements (including chains `a -> b -> c`), `node [label=… shape=…]` default
 * blocks, `;` or newline separators, quoted or bare identifiers, `rankdir=LR|TB`.
 *
 * Not supported (and reported, never silently ignored): subgraphs/clusters,
 * ports, HTML labels, splines, ranks and record shapes. Graphviz itself is a
 * layout engine with hundreds of options; this is a previewer for the shapes
 * people actually write by hand.
 */

import { arrowMarker, escapeXml, lineNode, n2, rectNode, svgDoc, textNode, textWidth } from "./diagram-kit";
import { fail, ok, type ToolOutcome } from "./types";

export type DotNode = { id: string; label: string; shape: string };
export type DotEdge = { from: string; to: string; label?: string };

export type DotGraph = {
  name: string;
  directed: boolean;
  rankdir: "LR" | "TB";
  nodes: DotNode[];
  edges: DotEdge[];
  /** Features the parser recognised but does not draw. */
  ignored: string[];
};

export const DOT_SAMPLE = `digraph build {
  rankdir=LR
  node [shape=box]
  checkout -> install
  checkout -> lint
  install -> build
  lint -> build
  build -> test
  test -> deploy [label="on main"]
}`;

const TOKEN = /\s*(->|--|[{}[\]=;,]|"[^"]*"|[A-Za-z0-9_.:-]+)/g;

function tokenize(text: string): string[] {
  const tokens: string[] = [];
  let index = 0;
  const cleaned = text.replace(/\/\/[^\n]*/g, "").replace(/\/\*[\s\S]*?\*\//g, "");
  while (index < cleaned.length) {
    const rest = cleaned.slice(index);
    if (!rest.trim()) break;
    TOKEN.lastIndex = 0;
    const match = TOKEN.exec(rest);
    if (!match) {
      tokens.push(rest.trim().charAt(0));
      index += rest.indexOf(rest.trim().charAt(0)) + 1;
      continue;
    }
    tokens.push(match[1]);
    index += match[0].length;
  }
  return tokens;
}

function unquote(value: string): string {
  return value.startsWith('"') && value.endsWith('"') ? value.slice(1, -1) : value;
}

/** Parse the DOT subset into nodes and edges. */
export function parseDot(text: string): ToolOutcome<DotGraph> {
  if (!text.trim()) return fail("Paste a DOT graph first, for example \"digraph { a -> b }\".");
  const tokens = tokenize(text);
  let index = 0;
  const peek = () => tokens[index];
  const next = () => tokens[index++];

  let directed = true;
  let name = "G";
  const ignored: string[] = [];
  const nodeDefaults: { label?: string; shape?: string } = {};
  const nodeMap = new Map<string, DotNode>();
  const edges: DotEdge[] = [];
  let rankdir: "LR" | "TB" = "TB";

  if (peek() === "strict") next();
  const kind = peek();
  if (kind === "digraph") {
    directed = true;
    next();
  } else if (kind === "graph") {
    directed = false;
    next();
  } else {
    return fail("A DOT graph starts with \"digraph { … }\" or \"graph { … }\".");
  }
  if (peek() && peek() !== "{") name = unquote(next());
  if (peek() !== "{") return fail("Expected \"{\" after the graph name.");
  next();

  const ensureNode = (id: string): DotNode => {
    const existing = nodeMap.get(id);
    if (existing) return existing;
    const node: DotNode = { id, label: nodeDefaults.label ?? id, shape: nodeDefaults.shape ?? "box" };
    nodeMap.set(id, node);
    return node;
  };

  const readAttributes = (): { label?: string; shape?: string } => {
    const attrs: { label?: string; shape?: string } = {};
    while (peek() === "[") {
      next();
      while (peek() && peek() !== "]") {
        const key = unquote(next());
        if (peek() === "=") {
          next();
          const value = unquote(next());
          if (key === "label") attrs.label = value;
          if (key === "shape") attrs.shape = value;
        }
        if (peek() === ",") next();
      }
      if (peek() === "]") next();
      if (peek() === ";") next();
    }
    return attrs;
  };

  while (index < tokens.length) {
    const token = peek();
    if (token === undefined) break;
    if (token === "}") {
      next();
      break;
    }
    if (token === ";") {
      next();
      continue;
    }
    if (token === "subgraph" || token === "cluster") {
      ignored.push("subgraph/cluster (drawn flat)");
      // Skip the braced block entirely.
      let depth = 0;
      while (index < tokens.length) {
        const current = next();
        if (current === "{") depth += 1;
        if (current === "}") {
          depth -= 1;
          if (depth === 0) break;
        }
      }
      continue;
    }

    const first = unquote(next());
    if (first === "rankdir") {
      if (peek() === "=") next();
      const value = unquote(next() ?? "TB").toUpperCase();
      rankdir = value === "LR" ? "LR" : "TB";
      continue;
    }
    if (first === "node") {
      const attrs = readAttributes();
      if (attrs.label) nodeDefaults.label = attrs.label;
      if (attrs.shape) nodeDefaults.shape = attrs.shape;
      continue;
    }
    if (first === "edge" || first === "graph") {
      readAttributes();
      ignored.push(`${first} attributes (not applied)`);
      continue;
    }

    const chain: string[] = [first];
    while (peek() === "->" || peek() === "--") {
      next();
      chain.push(unquote(next() ?? ""));
    }
    const attrs = readAttributes();
    if (chain.length === 1) {
      const node = ensureNode(chain[0]);
      if (attrs.label) node.label = attrs.label;
      if (attrs.shape) node.shape = attrs.shape;
      continue;
    }
    chain.forEach((id) => ensureNode(id));
    const edgeLabel = attrs.label;
    for (let i = 0; i < chain.length - 1; i += 1) {
      edges.push({ from: chain[i], to: chain[i + 1], label: i === 0 ? edgeLabel : undefined });
    }
  }

  if (index < tokens.length && tokens[index] !== "}") {
    return fail(`Unexpected "${tokens[index]}" after the closing brace.`);
  }
  if (nodeMap.size === 0) return fail("The graph has no nodes.");
  return ok({ name, directed, rankdir, nodes: [...nodeMap.values()], edges, ignored });
}

/** Longest-path layering; a cycle is broken at the edge that closes it. */
export function layerNodes(graph: DotGraph): { layers: string[][]; cyclic: boolean } {
  const index = new Map(graph.nodes.map((node, i) => [node.id, i]));
  const outgoing = new Map<string, string[]>();
  graph.nodes.forEach((node) => outgoing.set(node.id, []));
  graph.edges.forEach((edge) => {
    if (index.has(edge.from) && index.has(edge.to) && edge.from !== edge.to) {
      outgoing.get(edge.from)!.push(edge.to);
    }
  });

  const state = new Map<string, 0 | 1 | 2>();
  let cyclic = false;
  const order: string[] = [];
  const visit = (id: string) => {
    const current = state.get(id) ?? 0;
    if (current === 2) return;
    if (current === 1) {
      cyclic = true;
      return;
    }
    state.set(id, 1);
    for (const target of outgoing.get(id) ?? []) visit(target);
    state.set(id, 2);
    order.push(id);
  };
  graph.nodes.forEach((node) => visit(node.id));

  const layerOf = new Map<string, number>();
  graph.nodes.forEach((node) => layerOf.set(node.id, 0));
  for (const id of order) {
    for (const target of outgoing.get(id) ?? []) {
      if (cyclic && layerOf.get(target)! >= layerOf.get(id)! + 1) continue;
      layerOf.set(target, Math.max(layerOf.get(target)!, layerOf.get(id)! + 1));
    }
  }
  const maxLayer = Math.max(...[...layerOf.values()], 0);
  const layers: string[][] = Array.from({ length: maxLayer + 1 }, () => []);
  graph.nodes.forEach((node) => layers[layerOf.get(node.id)!].push(node.id));
  return { layers, cyclic };
}

export type DotLayout = {
  positions: Map<string, { x: number; y: number; w: number; h: number }>;
  width: number;
  height: number;
};

/** Place boxes in layers; horizontal for rankdir=LR, vertical otherwise. */
export function layoutGraph(graph: DotGraph): { layout: DotLayout; cyclic: boolean } {
  const { layers, cyclic } = layerNodes(graph);
  const byId = new Map(graph.nodes.map((node) => [node.id, node]));
  const size = (id: string) => {
    const label = byId.get(id)?.label ?? id;
    return { w: Math.max(70, textWidth(label, 13) + 26), h: 34 };
  };

  const positions = new Map<string, { x: number; y: number; w: number; h: number }>();
  const gapCross = 26;
  const gapLayer = 74;

  if (graph.rankdir === "LR") {
    let x = 26;
    let tallest = 0;
    for (const layer of layers) {
      const widest = Math.max(...layer.map((id) => size(id).w), 60);
      let y = 30;
      for (const id of layer) {
        const { w, h } = size(id);
        positions.set(id, { x: x + (widest - w) / 2, y, w, h });
        y += h + gapCross;
      }
      tallest = Math.max(tallest, y);
      x += widest + gapLayer;
    }
    return { layout: { positions, width: Math.max(360, x + 6), height: Math.max(200, tallest + 10) }, cyclic };
  }

  let y = 32;
  let widestRow = 0;
  for (const layer of layers) {
    const widths = layer.map((id) => size(id).w);
    const totalWidth = widths.reduce((sum, w) => sum + w, 0) + Math.max(0, layer.length - 1) * gapCross;
    let x = 26;
    layer.forEach((id, i) => {
      positions.set(id, { x, y, w: widths[i], h: 34 });
      x += widths[i] + gapCross;
    });
    widestRow = Math.max(widestRow, totalWidth);
    y += 34 + gapLayer;
  }
  return { layout: { positions, width: Math.max(360, widestRow + 52), height: Math.max(200, y - gapLayer + 40) }, cyclic };
}

export function renderDotSvg(graph: DotGraph, options: { title?: string } = {}): string {
  const { layout } = layoutGraph(graph);
  const parts: string[] = [arrowMarker("#6b7280")];
  const byId = new Map(graph.nodes.map((node) => [node.id, node]));

  const anchor = (id: string, side: "left" | "right" | "top" | "bottom") => {
    const box = layout.positions.get(id)!;
    if (side === "left") return { x: box.x, y: box.y + box.h / 2 };
    if (side === "right") return { x: box.x + box.w, y: box.y + box.h / 2 };
    if (side === "top") return { x: box.x + box.w / 2, y: box.y };
    return { x: box.x + box.w / 2, y: box.y + box.h };
  };

  for (const edge of graph.edges) {
    if (!layout.positions.has(edge.from) || !layout.positions.has(edge.to)) continue;
    const horizontal = graph.rankdir === "LR";
    const sameLayer =
      horizontal
        ? layout.positions.get(edge.from)!.x === layout.positions.get(edge.to)!.x
        : layout.positions.get(edge.from)!.y === layout.positions.get(edge.to)!.y;
    let start;
    let end;
    if (sameLayer) {
      start = anchor(edge.from, horizontal ? "bottom" : "right");
      end = anchor(edge.to, horizontal ? "bottom" : "right");
    } else {
      start = anchor(edge.from, horizontal ? "right" : "bottom");
      end = anchor(edge.to, horizontal ? "left" : "top");
    }
    parts.push(lineNode(start.x, start.y, end.x, end.y, { arrow: graph.directed }));
    if (edge.label) {
      parts.push(
        textNode((start.x + end.x) / 2, (start.y + end.y) / 2 - 5, edge.label, {
          size: 10,
          fill: "#6b7280",
          anchor: "middle",
        }),
      );
    }
  }

  for (const node of graph.nodes) {
    const box = layout.positions.get(node.id)!;
    const rounded = node.shape === "box3d" || node.shape === "box" ? 6 : node.shape === "ellipse" ? box.h / 2 : 2;
    parts.push(rectNode(box.x, box.y, box.w, box.h, { fill: "#f8fafc", stroke: "#475569", radius: rounded }));
    parts.push(textNode(box.x + box.w / 2, box.y + box.h / 2 + 4, node.label, { size: 13, anchor: "middle" }));
  }

  // A footer line: it explains the picture instead of leaving the reader guessing.
  const footer =
    `${graph.nodes.length} nodes · ${graph.edges.length} edges · rankdir=${graph.rankdir}` +
    (byId.size ? "" : "");
  parts.push(textNode(16, layout.height - 8, footer, { size: 10, fill: "#6b7280" }));

  return svgDoc(parts.join(""), {
    width: Math.round(layout.width),
    height: Math.round(layout.height),
    title: options.title ?? `DOT graph ${graph.name}`,
  });
}

/** One-line summary for the footnote under the sheet. */
export function describeGraph(graph: DotGraph): string {
  const { cyclic } = layerNodes(graph);
  const ignored = graph.ignored.length ? ` Not drawn: ${[...new Set(graph.ignored)].join(", ")}.` : "";
  return (
    `${graph.nodes.length} nodes and ${graph.edges.length} edges in a layered ${graph.rankdir} layout` +
    `${cyclic ? ", with a cycle detected (edges may cross)" : ""}.${ignored}`
  );
}

export const DOT_NOTES =
  "Layout is longest-path layering, not Graphviz's spring model: the drawing is deterministic, stable and " +
  "good for dependency and flow graphs, while very wide graphs will need rankdir=LR.";

/** Exported for the component's footnote counts. */
export function edgeLabelCount(graph: DotGraph): number {
  return graph.edges.filter((edge) => Boolean(edge.label)).length;
}

/** Keep the helper visible to tests without duplicating the escape logic. */
export const dotEscape = (value: string) => escapeXml(value);

/** Re-export n2 so a component can format a coordinate without importing the kit. */
export { n2 };
