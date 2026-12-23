/**
 * Praat TextGrid: parse and write the long-text format used by phonetic
 * annotation. Interval tiers and point tiers, both directions.
 */

export interface Interval {
  xmin: number;
  xmax: number;
  text: string;
}

export interface Point {
  x: number;
  text: string;
}

export interface IntervalTier {
  kind: "IntervalTier";
  name: string;
  xmin: number;
  xmax: number;
  intervals: Interval[];
}

export interface PointTier {
  kind: "TextTier";
  name: string;
  xmin: number;
  xmax: number;
  points: Point[];
}

export type TextGridTier = IntervalTier | PointTier;

export interface TextGrid {
  xmin: number;
  xmax: number;
  tiers: TextGridTier[];
}

const FIELD = /^\s*([A-Za-z_ ]+?)\s*=\s*(.*)$/;

function number(word: string): number {
  const value = Number(word.trim());
  if (!Number.isFinite(value)) throw new Error(`Expected a number, found "${word}".`);
  return value;
}

function textValue(word: string): string {
  const trimmed = word.trim();
  if (trimmed.startsWith('"') && trimmed.endsWith('"') && trimmed.length >= 2) {
    return trimmed.slice(1, -1).replace(/""/g, '"');
  }
  return trimmed;
}

/** Parse a long-text TextGrid. Throws with a line hint on malformed input. */
export function parseTextGrid(source: string): TextGrid {
  const lines = source.split(/\r?\n/);
  if (!/TextGrid/i.test(source.slice(0, 400))) {
    throw new Error("This does not look like a TextGrid: the header must name the TextGrid class.");
  }
  const grid: TextGrid = { xmin: 0, xmax: 0, tiers: [] };
  let inTiers = false;
  let tier: TextGridTier | null = null;
  let pendingInterval: Partial<Interval> | null = null;
  let pendingPoint: Partial<Point> | null = null;

  const flushInterval = () => {
    if (pendingInterval && tier && tier.kind === "IntervalTier") {
      if (pendingInterval.xmin === undefined || pendingInterval.xmax === undefined) {
        throw new Error("An interval is missing xmin or xmax.");
      }
      tier.intervals.push({ xmin: pendingInterval.xmin, xmax: pendingInterval.xmax, text: pendingInterval.text ?? "" });
    }
    pendingInterval = null;
  };
  const flushPoint = () => {
    if (pendingPoint && tier && tier.kind === "TextTier") {
      if (pendingPoint.x === undefined) throw new Error("A point is missing its time.");
      tier.points.push({ x: pendingPoint.x, text: pendingPoint.text ?? "" });
    }
    pendingPoint = null;
  };
  const closeTier = () => {
    flushInterval();
    flushPoint();
    if (tier) grid.tiers.push(tier);
    tier = null;
  };

  lines.forEach((raw) => {
    const line = raw.trim();
    if (!line) return;
    if (/^item\s*\[\d+\]\s*:/i.test(line)) {
      closeTier();
      inTiers = true;
      tier = { kind: "IntervalTier", name: "", xmin: 0, xmax: 0, intervals: [] } as IntervalTier;
      return;
    }
    if (/^intervals\s*\[\d+\]\s*:/i.test(line)) {
      flushInterval();
      pendingInterval = {};
      return;
    }
    if (/^points\s*\[\d+\]\s*:/i.test(line)) {
      flushPoint();
      pendingPoint = {};
      return;
    }
    if (/^intervals:\s*size/i.test(line) || /^points:\s*size/i.test(line)) return;
    const match = FIELD.exec(line);
    if (!match) return;
    const key = match[1].trim().toLowerCase();
    const value = match[2];
    if (tier) {
      if (key === "class") {
        const name = textValue(value);
        if (/texttier|pointtier/i.test(name) && tier.kind === "IntervalTier" && tier.intervals.length === 0) {
          tier = { kind: "TextTier", name: tier.name, xmin: tier.xmin, xmax: tier.xmax, points: [] } as PointTier;
        }
        return;
      }
      if (key === "name") {
        tier.name = textValue(value);
        return;
      }
    }
    if (pendingInterval) {
      if (key === "xmin") pendingInterval.xmin = number(value);
      else if (key === "xmax") pendingInterval.xmax = number(value);
      else if (key === "text") pendingInterval.text = textValue(value);
      return;
    }
    if (pendingPoint) {
      if (key === "number") pendingPoint.x = number(value);
      else if (key === "mark") pendingPoint.text = textValue(value);
      return;
    }
    if (key === "xmin" && !inTiers) grid.xmin = number(value);
    else if (key === "xmax" && !inTiers) grid.xmax = number(value);
    else if (key === "xmin" && tier) tier.xmin = number(value);
    else if (key === "xmax" && tier) tier.xmax = number(value);
    // "size" after the tiers marker is the tier count; nothing to store.
  });
  closeTier();
  return grid;
}

function formatNumber(value: number): string {
  return Number.isInteger(value) ? String(value) : value.toFixed(6).replace(/0+$/, "").replace(/\.$/, "");
}

function quote(text: string): string {
  return `"${text.replace(/"/g, '""')}"`;
}

/** Write the long-text format back out, with Praat's own indentation. */
export function writeTextGrid(grid: TextGrid): string {
  const pad = (depth: number) => " ".repeat(depth);
  const lines: string[] = [
    'File type = "ooTextFile"',
    'Object class = "TextGrid"',
    "",
    `xmin = ${formatNumber(grid.xmin)}`,
    `xmax = ${formatNumber(grid.xmax)}`,
    "tiers? <exists>",
    `size = ${grid.tiers.length}`,
    "item []:",
  ];
  grid.tiers.forEach((tier, tierIndex) => {
    lines.push(`${pad(4)}item [${tierIndex + 1}]:`);
    lines.push(`${pad(8)}class = ${quote(tier.kind)}`);
    lines.push(`${pad(8)}name = ${quote(tier.name)}`);
    lines.push(`${pad(8)}xmin = ${formatNumber(tier.xmin)}`);
    lines.push(`${pad(8)}xmax = ${formatNumber(tier.xmax)}`);
    if (tier.kind === "IntervalTier") {
      lines.push(`${pad(8)}intervals: size = ${tier.intervals.length}`);
      tier.intervals.forEach((interval, index) => {
        lines.push(`${pad(8)}intervals [${index + 1}]:`);
        lines.push(`${pad(12)}xmin = ${formatNumber(interval.xmin)}`);
        lines.push(`${pad(12)}xmax = ${formatNumber(interval.xmax)}`);
        lines.push(`${pad(12)}text = ${quote(interval.text)}`);
      });
    } else {
      lines.push(`${pad(8)}points: size = ${tier.points.length}`);
      tier.points.forEach((point, index) => {
        lines.push(`${pad(8)}points [${index + 1}]:`);
        lines.push(`${pad(12)}number = ${formatNumber(point.x)}`);
        lines.push(`${pad(12)}mark = ${quote(point.text)}`);
      });
    }
  });
  return lines.join("\n") + "\n";
}

/** Split an interval at a time, keeping the left half's text. */
export function splitInterval(tier: IntervalTier, index: number, at: number): IntervalTier {
  const interval = tier.intervals[index];
  if (!interval) throw new Error("No interval at that index.");
  if (!(at > interval.xmin && at < interval.xmax)) {
    throw new Error("The split time must fall inside the interval.");
  }
  const left: Interval = { ...interval, xmax: at };
  const right: Interval = { xmin: at, xmax: interval.xmax, text: "" };
  const intervals = [...tier.intervals];
  intervals.splice(index, 1, left, right);
  return { ...tier, intervals };
}

/** Merge interval `index` into the next one. */
export function mergeInterval(tier: IntervalTier, index: number): IntervalTier {
  if (index < 0 || index >= tier.intervals.length - 1) {
    throw new Error("There is no following interval to merge with.");
  }
  const merged: Interval = {
    xmin: tier.intervals[index].xmin,
    xmax: tier.intervals[index + 1].xmax,
    text: [tier.intervals[index].text, tier.intervals[index + 1].text].filter(Boolean).join(" "),
  };
  const intervals = [...tier.intervals];
  intervals.splice(index, 2, merged);
  return { ...tier, intervals };
}

/** Fill the gaps between intervals with empty intervals, in order. */
export function fillGaps(tier: IntervalTier): IntervalTier {
  const sorted = [...tier.intervals].sort((a, b) => a.xmin - b.xmin);
  const intervals: Interval[] = [];
  let cursor = tier.xmin;
  for (const interval of sorted) {
    if (interval.xmin > cursor) intervals.push({ xmin: cursor, xmax: interval.xmin, text: "" });
    intervals.push(interval);
    cursor = Math.max(cursor, interval.xmax);
  }
  if (cursor < tier.xmax) intervals.push({ xmin: cursor, xmax: tier.xmax, text: "" });
  return { ...tier, intervals };
}

/** Plain-text table: tier, start, end, label — one row per interval. */
export function toTable(grid: TextGrid): string {
  const rows = ["tier,start,end,label"];
  for (const tier of grid.tiers) {
    if (tier.kind === "IntervalTier") {
      for (const interval of tier.intervals) {
        rows.push(`${tier.name},${interval.xmin},${interval.xmax},"${interval.text.replace(/"/g, '""')}"`);
      }
    } else {
      for (const point of tier.points) {
        rows.push(`${tier.name},${point.x},${point.x},"${point.text.replace(/"/g, '""')}"`);
      }
    }
  }
  return rows.join("\n");
}
