/**
 * Venn diagram kit — two or three sets, computed by membership mask rather than
 * by drawing overlapping shapes and hoping the counts match.
 *
 * Input is one set per line: `Name = item, item, item` (also accepts `:` and
 * a bare `Name` line whose items follow on the next lines). Items are compared
 * after trimming, case-sensitively, because "Apple" and "apple" are different
 * in most data sets.
 */

import { arrowMarker, escapeXml, rectNode, svgDoc, textNode, textWidth } from "./diagram-kit";
import { fail, ok, type ToolOutcome } from "./types";

export type VennSet = { name: string; items: string[] };

export type VennRegion = {
  /** Bitmask of the sets an item belongs to (bit 0 = first set). */
  mask: number;
  /** "A only", "A ∩ B", "A ∩ B ∩ C". */
  label: string;
  items: string[];
};

export type VennResult = {
  sets: VennSet[];
  regions: VennRegion[];
  /** Items listed in more than one set, by name. */
  shared: string[];
  /** Items that appear twice inside a single set. */
  duplicates: string[];
};

export const VENN_SAMPLE = `Frontend = HTML, CSS, JavaScript, Accessibility
Backend = JavaScript, SQL, Caching, Queues
Design = CSS, Prototyping, Accessibility`;

/** Parse the set DSL. Blank lines and `#` comments are ignored. */
export function parseSets(text: string): ToolOutcome<VennSet[]> {
  const sets: VennSet[] = [];
  let pending: VennSet | null = null;
  const problems: { message: string }[] = [];

  for (const [index, rawLine] of text.split(/\r?\n/).entries()) {
    const line = rawLine.trim();
    if (!line || line.startsWith("#")) continue;
    const split = line.match(/^([^=:]+)[=:](.*)$/);
    if (split) {
      const name = split[1].trim();
      if (!name) {
        problems.push({ message: `Line ${index + 1} has items but no set name.` });
        continue;
      }
      if (sets.some((set) => set.name.toLowerCase() === name.toLowerCase())) {
        problems.push({ message: `Set "${name}" is defined twice.` });
        continue;
      }
      const items = split[2]
        .split(",")
        .map((item) => item.trim())
        .filter(Boolean);
      pending = { name, items };
      sets.push(pending);
      continue;
    }
    const bareName = !line.includes(",") && /^[A-Za-z][\w \-]*$/.test(line);
    if (bareName && (!pending || pending.items.length > 0)) {
      if (sets.some((set) => set.name.toLowerCase() === line.toLowerCase())) {
        problems.push({ message: `Set "${line}" is defined twice.` });
      } else {
        pending = { name: line, items: [] };
        sets.push(pending);
      }
      continue;
    }
    if (pending) {
      for (const item of line.split(",").map((part) => part.trim()).filter(Boolean)) pending.items.push(item);
    } else {
      problems.push({ message: `Line ${index + 1} does not name a set — write "Name = item, item".` });
    }
  }

  if (problems.length > 0) return { ok: false, issues: problems } as ToolOutcome<VennSet[]>;
  if (sets.length < 2) {
    return fail("A Venn diagram needs at least two sets. Add another line such as \"Backend = SQL, Queues\".");
  }
  if (sets.length > 3) {
    return fail("This tool draws two or three sets. Three is the practical limit for a readable diagram.");
  }
  if (sets.every((set) => set.items.length === 0)) {
    return fail("Every set is empty. Add at least one item to a set.");
  }
  return ok(sets);
}

function regionLabel(sets: VennSet[], mask: number): string {
  const names = sets.filter((_, index) => (mask & (1 << index)) !== 0).map((set) => set.name);
  if (names.length === sets.length) return names.join(" ∩ ");
  if (names.length === 1) return `${names[0]} only`;
  return names.join(" ∩ ");
}

/** Group every distinct item by the set of sets that contain it. */
export function computeRegions(sets: VennSet[]): VennResult {
  const maskByItem = new Map<string, number>();
  const duplicates: string[] = [];
  sets.forEach((set, index) => {
    const seen = new Set<string>();
    for (const item of set.items) {
      if (seen.has(item)) {
        if (!duplicates.includes(`${item} (${set.name})`)) duplicates.push(`${item} (${set.name})`);
        continue;
      }
      seen.add(item);
      maskByItem.set(item, (maskByItem.get(item) ?? 0) | (1 << index));
    }
  });
  const byMask = new Map<number, string[]>();
  for (const [item, mask] of maskByItem) {
    const list = byMask.get(mask) ?? [];
    list.push(item);
    byMask.set(mask, list);
  }
  const regions: VennRegion[] = [...byMask.entries()]
    .map(([mask, items]) => ({ mask, label: regionLabel(sets, mask), items: items.sort() }))
    .sort((a, b) => b.mask - a.mask || a.label.localeCompare(b.label));
  const shared = [...maskByItem.entries()]
    .filter(([, mask]) => (mask & (mask - 1)) !== 0)
    .map(([item]) => item)
    .sort();
  return { sets, regions, shared, duplicates };
}

/** Readable table version — the accessible alternative for the picture. */
export function formatReport(result: VennResult): string {
  const lines = [`${result.sets.length} sets, ${result.regions.length} regions`];
  for (const region of result.regions) {
    lines.push(`${region.label}: ${region.items.length}${region.items.length ? ` (${region.items.join(", ")})` : ""}`);
  }
  if (result.shared.length) lines.push(`In more than one set: ${result.shared.join(", ")}`);
  if (result.duplicates.length) lines.push(`Repeated inside a set: ${result.duplicates.join(", ")}`);
  return lines.join("\n");
}

type Layout = { width: number; height: number; centers: [number, number][]; radius: number; anchors: Record<number, [number, number]> };

function layoutFor(count: 2 | 3): Layout {
  if (count === 2) {
    return {
      width: 720,
      height: 420,
      centers: [[290, 210], [430, 210]],
      radius: 125,
      anchors: { 1: [215, 210], 2: [505, 210], 3: [360, 210] },
    };
  }
  return {
    width: 720,
    height: 470,
    centers: [[360, 150], [275, 285], [445, 285]],
    radius: 122,
    anchors: {
      1: [360, 95],
      2: [225, 215],
      4: [495, 215],
      3: [360, 250],
      5: [300, 355],
      6: [420, 355],
      7: [360, 300],
    },
  };
}

/** Pick a fill from a short, colour-blind-safe palette. */
const FILLS = ["#93c5fd", "#fcd34d", "#f9a8d4"];
const FILL_OPACITY = 0.55;

export function renderVennSvg(result: VennResult, options: { title?: string; showItems?: boolean } = {}): string {
  const count = result.sets.length as 2 | 3;
  const layout = layoutFor(count);
  const title = options.title ?? "Venn diagram";
  const parts: string[] = [];
  layout.centers.forEach((center, index) => {
    parts.push(
      `<circle cx="${center[0]}" cy="${center[1]}" r="${layout.radius}" fill="${FILLS[index]}" fill-opacity="${FILL_OPACITY}" stroke="#374151" stroke-width="1.4"/>`,
    );
  });

  // Set names sit outside the shapes so they never collide with a count.
  const namePositions: [number, number, "middle" | "end" | "start"][] =
    count === 2 ? [[215, 66, "middle"], [505, 66, "middle"]] : [[360, 40, "middle"], [200, 200, "end"], [520, 200, "start"]];
  result.sets.forEach((set, index) => {
    const [x, y, anchor] = namePositions[index];
    parts.push(textNode(x, y, set.name, { size: 15, weight: 600, anchor }));
    parts.push(textNode(x, y + 16, `${set.items.length} items`, { size: 11, fill: "#4b5563", anchor }));
  });

  for (const region of result.regions) {
    const anchor = layout.anchors[region.mask];
    if (!anchor) continue;
    parts.push(textNode(anchor[0], anchor[1], String(region.items.length), { size: 22, weight: 700, anchor: "middle" }));
    if (options.showItems) {
      const preview = region.items.slice(0, 2).join(", ");
      if (preview) {
        parts.push(textNode(anchor[0], anchor[1] + 15, preview, { size: 10, fill: "#374151", anchor: "middle" }));
      }
    }
  }

  // Legend of the exclusive regions, which is what a reader usually needs.
  const exclusive = result.regions.filter((region) => region.mask === 1 || region.mask === 2 || region.mask === 4);
  let legendY = layout.height - 20 - exclusive.length * 16;
  for (const region of exclusive) {
    parts.push(textNode(24, legendY, `${region.label}: ${region.items.length}`, { size: 12, fill: "#374151" }));
    legendY += 16;
  }
  parts.push(arrowMarker("#6b7280"));

  return svgDoc(parts.join(""), { width: layout.width, height: layout.height, title });
}

/** A boxed caption for the exported sheet. */
export function vennCaption(result: VennResult): string {
  const shared = result.shared.length;
  return (
    `${result.sets.length} sets · ${result.regions.length} regions · ` +
    `${shared} shared item${shared === 1 ? "" : "s"}${result.duplicates.length ? ` · ${result.duplicates.length} repeated` : ""}`
  );
}

/** Re-exported so a caller can draw a legend swatch without importing the kit. */
export function setColor(index: number): string {
  return FILLS[index % FILLS.length];
}

export function labelBox(label: string, y: number): string {
  return rectNode(12, y, textWidth(label) + 16, 18, { fill: "#f9fafb", stroke: "#e5e7eb", radius: 3 }) +
    textNode(20, y + 13, label, { size: 11, fill: "#374151" });
}

export const VENN_NOTES =
  "Counts come from membership, so the numbers always add up: an item in two sets is counted once in each " +
  "exclusive region and once in the overlap, never twice in the total.";
