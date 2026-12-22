/**
 * Dependency-tree kit — parses an indented tree or the box-drawing form that
 * `npm ls`, `tree` and most package managers print, then renders it as an SVG
 * and as JSON.
 *
 * Two input styles are accepted, mixed if needed:
 *   1. Box drawing:   root\n├── a\n│   └── a1\n└── b
 *   2. Indentation:   root\n  a\n    a1\n  b
 *
 * A node label may carry a version or note after a space (`react 18.2.0`); it is
 * kept as `meta` so the picture can show the name and the JSON keeps the rest.
 */

import { escapeXml, lineNode, n2, rectNode, svgDoc, textNode, textWidth } from "./diagram-kit";
import { fail, ok, type ToolOutcome } from "./types";

export type TreeNode = { name: string; meta?: string; children: TreeNode[] };

export const TREE_SAMPLE = `app
├── react 18.3.1
│   ├── scheduler 0.23.0
│   └── loose-envify 1.4.0
├── next 16.1.0
│   ├── react 18.3.1 (deduped)
│   └── styled-jsx 5.1.6
└── zod 3.23.8`;

const BOX_PREFIX = /^([│├└─\s]*)(.*)$/;

/** Strip the box-drawing prefix and report the depth it encoded. */
function boxDepth(line: string): { depth: number; label: string } | null {
  const match = BOX_PREFIX.exec(line);
  if (!match) return null;
  const prefix = match[1];
  const label = match[2].trim();
  if (!label) return null;
  const connector = prefix.lastIndexOf("├");
  const last = prefix.lastIndexOf("└");
  if (connector === -1 && last === -1) return null;
  const index = Math.max(connector, last);
  const depth = Math.floor((prefix.slice(0, index).replace(/[│\s]/g, "").length + index) / 4) + 1;
  return { depth, label };
}

function splitLabel(label: string): { name: string; meta?: string } {
  const trimmed = label.replace(/^[*+-]\s*/, "").trim();
  const space = trimmed.indexOf(" ");
  if (space === -1) return { name: trimmed };
  return { name: trimmed.slice(0, space), meta: trimmed.slice(space + 1) };
}

/** Parse the tree text into a list of roots. */
export function parseTree(text: string): ToolOutcome<TreeNode[]> {
  const rawLines = text.split(/\r?\n/).filter((line) => line.trim().length > 0);
  if (rawLines.length === 0) return fail("Paste a tree first, or load the sample.");

  const usesBoxes = rawLines.some((line) => /[├└]/.test(line));
  const roots: TreeNode[] = [];
  const stack: { node: TreeNode; depth: number }[] = [];
  let boxRoot: TreeNode | null = null;
  let boxBaseDepth = Infinity;

  for (const [index, line] of rawLines.entries()) {
    if (usesBoxes) {
      const box = boxDepth(line);
      if (box) {
        const { name, meta } = splitLabel(box.label);
        const node: TreeNode = { name, meta, children: [] };
        boxBaseDepth = Math.min(boxBaseDepth, box.depth);
        const depth = box.depth - boxBaseDepth;
        while (stack.length > 0 && stack[stack.length - 1].depth >= depth) stack.pop();
        if (stack.length === 0) {
          if (boxRoot) roots.push(boxRoot);
          boxRoot = node;
        } else {
          stack[stack.length - 1].node.children.push(node);
        }
        stack.push({ node, depth });
        continue;
      }
      // A line without a connector is the root line of a box tree.
      const { name, meta } = splitLabel(line);
      if (boxRoot) roots.push(boxRoot);
      boxRoot = { name, meta, children: [] };
      stack.length = 0;
      stack.push({ node: boxRoot, depth: -1 });
      boxBaseDepth = Infinity;
      continue;
    }

    const indent = line.match(/^[ \t]*/)?.[0].replace(/\t/g, "  ").length ?? 0;
    const { name, meta } = splitLabel(line);
    if (!name) continue;
    const node: TreeNode = { name, meta, children: [] };
    while (stack.length > 0 && stack[stack.length - 1].depth >= indent) stack.pop();
    if (stack.length === 0) roots.push(node);
    else stack[stack.length - 1].node.children.push(node);
    stack.push({ node, depth: indent });
    if (index === 0 && indent > 0) {
      // A first line that is already indented still becomes a root; nothing to do.
    }
  }
  if (boxRoot) roots.push(boxRoot);
  if (roots.length === 0) return fail("No tree nodes were recognised. Each line needs a name.");
  return ok(roots);
}

export type TreeStats = { nodes: number; leaves: number; depth: number; duplicates: string[] };

export function treeStats(roots: TreeNode[]): TreeStats {
  let nodes = 0;
  let leaves = 0;
  let depth = 0;
  const counts = new Map<string, number>();
  const walk = (node: TreeNode, level: number) => {
    nodes += 1;
    depth = Math.max(depth, level);
    if (node.children.length === 0) leaves += 1;
    const key = `${node.name}${node.meta ? ` ${node.meta}` : ""}`;
    counts.set(key, (counts.get(key) ?? 0) + 1);
    node.children.forEach((child) => walk(child, level + 1));
  };
  roots.forEach((root) => walk(root, 1));
  const duplicates = [...counts.entries()].filter(([, count]) => count > 1).map(([key]) => key).sort();
  return { nodes, leaves, depth, duplicates };
}

/** JSON projection, keeping `meta` only when it exists. */
export function treeToJson(roots: TreeNode[]): string {
  const project = (node: TreeNode): Record<string, unknown> => {
    const out: Record<string, unknown> = { name: node.name };
    if (node.meta) out.meta = node.meta;
    if (node.children.length) out.children = node.children.map(project);
    return out;
  };
  const payload = roots.length === 1 ? project(roots[0]) : roots.map(project);
  return JSON.stringify(payload, null, 2);
}

type Positioned = { node: TreeNode; x: number; y: number; w: number; level: number };

/** Depth-first layout: leaves take consecutive columns, parents sit above them. */
export function layoutTree(roots: TreeNode[]): { boxes: Positioned[]; width: number; height: number } {
  const boxes: Positioned[] = [];
  const LEVEL_GAP = 68;
  const SIBLING_GAP = 14;
  let cursorX = 24;

  const visit = (node: TreeNode, level: number): Positioned => {
    const label = node.meta ? `${node.name} ${node.meta}` : node.name;
    const w = Math.max(74, textWidth(label, 12) + 22);
    if (node.children.length === 0) {
      const placed: Positioned = { node, x: cursorX, y: 28 + level * LEVEL_GAP, w, level };
      cursorX += w + SIBLING_GAP;
      boxes.push(placed);
      return placed;
    }
    const placedChildren = node.children.map((child) => visit(child, level + 1));
    const male = Math.min(...placedChildren.map((child) => child.x));
    const female = Math.max(...placedChildren.map((child) => child.x + child.w));
    const center = (male + female) / 2;
    const placed: Positioned = {
      node,
      x: Math.max(male, center - w / 2),
      y: 28 + level * LEVEL_GAP,
      w,
      level,
    };
    boxes.push(placed);
    return placed;
  };

  roots.forEach((root) => {
    visit(root, 0);
    cursorX += 26;
  });

  const width = Math.max(...boxes.map((box) => box.x + box.w), 320) + 30;
  const height = Math.max(...boxes.map((box) => box.y), 200) + 52;
  return { boxes, width, height };
}

export function renderTreeSvg(roots: TreeNode[], options: { title?: string } = {}): string {
  const { boxes, width, height } = layoutTree(roots);
  const parts: string[] = [];
  const byNode = new Map(boxes.map((box) => [box.node, box]));

  for (const box of boxes) {
    for (const child of box.node.children) {
      const target = byNode.get(child);
      if (!target) continue;
      const startX = box.x + box.w / 2;
      const startY = box.y + 24;
      const endX = target.x + target.w / 2;
      const endY = target.y;
      parts.push(
        `<path d="M ${n2(startX)} ${n2(startY)} L ${n2(startX)} ${n2((startY + endY) / 2)} L ${n2(endX)} ${n2((startY + endY) / 2)} L ${n2(endX)} ${n2(endY)}" fill="none" stroke="#94a3b8" stroke-width="1.2"/>`,
      );
    }
  }

  for (const box of boxes) {
    const duplicate = treeStats(roots).duplicates.includes(box.node.meta ? `${box.node.name} ${box.node.meta}` : box.node.name);
    parts.push(
      rectNode(box.x, box.y, box.w, 24, {
        fill: box.level === 0 ? "#1e293b" : duplicate ? "#fef3c7" : "#f8fafc",
        stroke: box.level === 0 ? "#0f172a" : "#94a3b8",
        radius: 5,
      }),
    );
    const label = box.node.meta ? `${box.node.name} ${box.node.meta}` : box.node.name;
    parts.push(
      textNode(box.x + box.w / 2, box.y + 16, label, {
        size: 12,
        anchor: "middle",
        fill: box.level === 0 ? "#f8fafc" : "#0f172a",
        weight: box.level === 0 ? 600 : 400,
      }),
    );
  }

  const stats = treeStats(roots);
  parts.push(
    textNode(16, height - 12, `${stats.nodes} nodes · ${stats.leaves} leaves · depth ${stats.depth}${stats.duplicates.length ? ` · ${stats.duplicates.length} repeated` : ""}`, {
      size: 10,
      fill: "#6b7280",
    }),
  );

  return svgDoc(parts.join(""), {
    width: Math.round(width),
    height: Math.round(height),
    title: options.title ?? "Dependency tree",
  });
}

/** The indented text form, which is also what the copy button gives. */
export function treeToText(roots: TreeNode[]): string {
  const lines: string[] = [];
  const walk = (node: TreeNode, prefix: string, last: boolean, isRoot: boolean) => {
    const label = node.meta ? `${node.name} ${node.meta}` : node.name;
    if (isRoot) lines.push(label);
    else lines.push(`${prefix}${last ? "└── " : "├── "}${label}`);
    const nextPrefix = isRoot ? "" : `${prefix}${last ? "    " : "│   "}`;
    node.children.forEach((child, index) => walk(child, nextPrefix, index === node.children.length - 1, false));
  };
  roots.forEach((root) => walk(root, "", true, true));
  return lines.join("\n");
}

export const TREE_NOTES =
  "Repeated subtrees are highlighted rather than collapsed: seeing that two branches depend on the same " +
  "package version is usually the reason for parsing the tree at all.";

export const treeEscape = (value: string) => escapeXml(value);
