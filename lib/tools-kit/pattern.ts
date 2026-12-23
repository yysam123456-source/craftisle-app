/**
 * Craft pattern maths: turn a photograph into a chart of counted cells
 * (cross-stitch, fuse beads, knit). Pure functions; the components own the
 * canvas drawing.
 */

export interface Rgb {
  r: number;
  g: number;
  b: number;
}

export interface Swatch {
  hex: string;
  name: string;
  symbol: string;
}

export interface Chart {
  cols: number;
  rows: number;
  /** One palette index per cell, row-major from the top-left. */
  cells: number[];
}

export interface SwatchCount {
  index: number;
  swatch: Swatch;
  count: number;
  share: number;
}

/** A small, deliberately limited floss palette with readable chart symbols. */
export const FLOSS_PALETTE: Swatch[] = [
  { hex: "#ffffff", name: "White", symbol: "·" },
  { hex: "#000000", name: "Black", symbol: "■" },
  { hex: "#7b2f2f", name: "Garnet", symbol: "A" },
  { hex: "#c96a5a", name: "Terracotta", symbol: "B" },
  { hex: "#f0b8a8", name: "Blush", symbol: "C" },
  { hex: "#8a5a2b", name: "Chestnut", symbol: "D" },
  { hex: "#d9a05b", name: "Honey", symbol: "E" },
  { hex: "#f5e0a3", name: "Butter", symbol: "F" },
  { hex: "#6b7f3a", name: "Moss", symbol: "G" },
  { hex: "#9ec46a", name: "Apple", symbol: "H" },
  { hex: "#2f6b52", name: "Pine", symbol: "I" },
  { hex: "#7fc7b0", name: "Seafoam", symbol: "J" },
  { hex: "#1f4f7a", name: "Navy", symbol: "K" },
  { hex: "#4a8fc0", name: "Sky", symbol: "L" },
  { hex: "#a9d3e8", name: "Ice", symbol: "M" },
  { hex: "#4b3f72", name: "Plum", symbol: "N" },
  { hex: "#8f6aa8", name: "Lilac", symbol: "O" },
  { hex: "#d6a8c8", name: "Petal", symbol: "P" },
  { hex: "#b03060", name: "Rose", symbol: "Q" },
  { hex: "#8c8c8c", name: "Grey", symbol: "R" },
  { hex: "#c9c9c9", name: "Silver", symbol: "S" },
  { hex: "#3f3f3f", name: "Charcoal", symbol: "T" },
];

export function hexToRgb(hex: string): Rgb {
  const clean = hex.replace("#", "").trim();
  const full = clean.length === 3 ? clean.split("").map((c) => c + c).join("") : clean;
  const value = Number.parseInt(full.slice(0, 6), 16);
  if (Number.isNaN(value)) return { r: 0, g: 0, b: 0 };
  return { r: (value >> 16) & 255, g: (value >> 8) & 255, b: value & 255 };
}

export function rgbToHex(c: Rgb): string {
  const hex = (n: number) => Math.max(0, Math.min(255, Math.round(n))).toString(16).padStart(2, "0");
  return `#${hex(c.r)}${hex(c.g)}${hex(c.b)}`;
}

/** Redmean distance: closer to human perception than plain Euclidean, no tables. */
export function rgbDistance(a: Rgb, b: Rgb): number {
  const rMean = (a.r + b.r) / 2;
  const dr = a.r - b.r;
  const dg = a.g - b.g;
  const db = a.b - b.b;
  return Math.sqrt(
    (2 + rMean / 256) * dr * dr + 4 * dg * dg + (2 + (255 - rMean) / 256) * db * db,
  );
}

export function nearestSwatch(swatches: Swatch[], color: Rgb): number {
  let best = 0;
  let bestDistance = Number.POSITIVE_INFINITY;
  swatches.forEach((swatch, index) => {
    const distance = rgbDistance(color, hexToRgb(swatch.hex));
    if (distance < bestDistance) {
      bestDistance = distance;
      best = index;
    }
  });
  return best;
}

/**
 * Average each cell's pixel block, then snap it to the nearest swatch.
 * `alphaCutoff` lets a transparent background stay blank (`-1` cells).
 */
export function quantizeGrid(
  data: ArrayLike<number>,
  srcWidth: number,
  srcHeight: number,
  cols: number,
  rows: number,
  swatches: Swatch[] = FLOSS_PALETTE,
  alphaCutoff = 24,
): Chart {
  const width = Math.max(1, Math.min(cols, srcWidth));
  const height = Math.max(1, Math.min(rows, srcHeight));
  const cells: number[] = [];
  for (let row = 0; row < height; row += 1) {
    const y0 = Math.floor((row * srcHeight) / height);
    const y1 = Math.max(y0 + 1, Math.floor(((row + 1) * srcHeight) / height));
    for (let col = 0; col < width; col += 1) {
      const x0 = Math.floor((col * srcWidth) / width);
      const x1 = Math.max(x0 + 1, Math.floor(((col + 1) * srcWidth) / width));
      let r = 0;
      let g = 0;
      let b = 0;
      let a = 0;
      let n = 0;
      for (let y = y0; y < y1 && y < srcHeight; y += 1) {
        for (let x = x0; x < x1 && x < srcWidth; x += 1) {
          const i = (y * srcWidth + x) * 4;
          r += data[i] ?? 0;
          g += data[i + 1] ?? 0;
          b += data[i + 2] ?? 0;
          a += data[i + 3] ?? 255;
          n += 1;
        }
      }
      if (n === 0) {
        cells.push(-1);
        continue;
      }
      if (a / n < alphaCutoff) {
        cells.push(-1);
        continue;
      }
      cells.push(nearestSwatch(swatches, { r: r / n, g: g / n, b: b / n }));
    }
  }
  return { cols: width, rows: height, cells };
}

/** Per-swatch stitch counts, most-used first. Blank cells are skipped. */
export function swatchUsage(chart: Chart, swatches: Swatch[] = FLOSS_PALETTE): SwatchCount[] {
  const tally = new Map<number, number>();
  for (const cell of chart.cells) {
    if (cell < 0) continue;
    tally.set(cell, (tally.get(cell) ?? 0) + 1);
  }
  const total = [...tally.values()].reduce((sum, n) => sum + n, 0) || 1;
  return [...tally.entries()]
    .map(([index, count]) => ({
      index,
      swatch: swatches[index] ?? { hex: "#000000", name: `Colour ${index}`, symbol: "?" },
      count,
      share: count / total,
    }))
    .sort((a, b) => b.count - a.count);
}

/** Chart rendered as symbol rows, e.g. for printing a black-and-white key. */
export function chartRows(chart: Chart, swatches: Swatch[] = FLOSS_PALETTE, blank = " "): string[] {
  const rows: string[] = [];
  for (let row = 0; row < chart.rows; row += 1) {
    let line = "";
    for (let col = 0; col < chart.cols; col += 1) {
      const cell = chart.cells[row * chart.cols + col] ?? -1;
      line += cell < 0 ? blank : (swatches[cell]?.symbol ?? "?");
    }
    rows.push(line);
  }
  return rows;
}

export interface FlossOptions {
  /** Fabric count: stitches per inch (14 for Aida 14). */
  count?: number;
  /** Strands per stitch (2 is the usual for 14-count). */
  strands?: number;
  /** Percentage added for starting and finishing off. */
  waste?: number;
}

export interface FlossEstimate {
  /** Inches of floss, already multiplied by the strand count. */
  inches: number;
  /** Standard skeins are 8 m / 315 in. */
  skeins: number;
}

/** Rough floss length: four passes of the stitch length per strand, plus waste. */
export function flossEstimate(stitches: number, options: FlossOptions = {}): FlossEstimate {
  const { count = 14, strands = 2, waste = 15 } = options;
  if (stitches <= 0) return { inches: 0, skeins: 0 };
  const stitchInch = 1 / Math.max(1, count);
  const perStitch = stitchInch * 4 * Math.max(1, strands);
  const inches = stitches * perStitch * (1 + waste / 100);
  return { inches, skeins: inches / 315 };
}

export interface BeadBoard {
  widthMm: number;
  heightMm: number;
  /** Standard pegboards are 29 × 29 pegs. */
  boards: number;
}

/** Physical size of a fuse-bead grid, and how many square pegboards it needs. */
export function beadBoard(cols: number, rows: number, pitchMm = 5, boardSize = 29): BeadBoard {
  const safeCols = Math.max(0, Math.round(cols));
  const safeRows = Math.max(0, Math.round(rows));
  return {
    widthMm: safeCols * pitchMm,
    heightMm: safeRows * pitchMm,
    boards: Math.ceil(safeCols / boardSize) * Math.ceil(safeRows / boardSize),
  };
}

/**
 * Knit charts are read from the bottom row up, so the array is reversed and
 * each row reports how many worked stitches it contains.
 */
export function knitRows(chart: Chart): { row: number; stitches: number; symbols: string }[] {
  const lines = chartRows(chart);
  return lines
    .map((symbols, row) => ({
      row: chart.rows - row,
      stitches: symbols.replace(/\s/g, "").length,
      symbols,
    }))
    .reverse();
}

/** Total worked stitches in a chart, blank cells excluded. */
export function stitchTotal(chart: Chart): number {
  return chart.cells.reduce((sum, cell) => (cell < 0 ? sum : sum + 1), 0);
}
