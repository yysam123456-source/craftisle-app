/**
 * Printable paper and press sheets — graph paper, ruled paper, a printer test
 * page and a tuck-end box dieline, all as vector SVG at real paper sizes.
 *
 * Paper is specified in points (1 pt = 1/72 in) because that is what a print
 * dialog means by "actual size"; the millimetre figures in the labels are only
 * for humans reading the sheet.
 */

import { escapeXml, svgDoc } from "./svg-chart";

export const PAPER_SIZES = {
  a4: { width: 595.28, height: 841.89, label: "A4 · 210 × 297 mm" },
  letter: { width: 612, height: 792, label: "Letter · 8.5 × 11 in" },
  a5: { width: 419.53, height: 595.28, label: "A5 · 148 × 210 mm" },
  a3: { width: 841.89, height: 1190.55, label: "A3 · 297 × 420 mm" },
} as const;

export type PaperSize = keyof typeof PAPER_SIZES;

export interface PaperSpec {
  size: PaperSize;
  /** Margin in points on all four sides. */
  margin: number;
}

const PT_PER_MM = 72 / 25.4;

export interface GraphPaperOptions extends PaperSpec {
  /** Grid pitch in millimetres. */
  pitchMm: number;
  /** Every Nth line is heavier; 0 disables the emphasis. */
  majorEvery: number;
  style: "lines" | "dots" | "isometric";
}

/**
 * A grid whose pitch is an exact multiple of a millimetre, so a printed sheet
 * measures true with a ruler. Emphasis lines use the same lattice, never a
 * separate offset grid, which is the mistake that makes printed paper drift.
 */
export function graphPaperSvg(options: GraphPaperOptions): string {
  const paper = PAPER_SIZES[options.size];
  const pitch = options.pitchMm * PT_PER_MM;
  const left = options.margin;
  const top = options.margin;
  const right = paper.width - options.margin;
  const bottom = paper.height - options.margin;
  const parts: string[] = [];

  if (options.style === "dots") {
    for (let x = left, i = 0; x <= right; x += pitch, i += 1) {
      for (let y = top; y <= bottom; y += pitch) {
        const major = options.majorEvery > 0 && i % options.majorEvery === 0;
        parts.push(`<circle cx="${x.toFixed(2)}" cy="${y.toFixed(2)}" r="${major ? 1.1 : 0.6}" fill="#9aa3af"/>`);
      }
    }
    return svgDoc(parts.join(""), { width: paper.width, height: paper.height, title: "Dot grid paper" });
  }

  if (options.style === "isometric") {
    // 30° lattice: three families of lines, no clipping maths needed because the
    // lines span the diagonal of the sheet.
    const span = Math.hypot(paper.width, paper.height);
    const step = pitch;
    const slope = Math.tan(Math.PI / 6);
    for (let offset = -span; offset <= span; offset += step) {
      for (const dir of [1, -1]) {
        const x1 = paper.width / 2 + offset - span;
        const y1 = paper.height / 2 + dir * (offset - span) * slope;
        const x2 = paper.width / 2 + offset + span;
        const y2 = paper.height / 2 + dir * (offset + span) * slope;
        parts.push(
          `<line x1="${x1.toFixed(1)}" y1="${y1.toFixed(1)}" x2="${x2.toFixed(1)}" y2="${y2.toFixed(1)}" stroke="#cbd5e1" stroke-width="0.5"/>`
        );
      }
    }
    parts.push(
      `<rect x="${left}" y="${top}" width="${(right - left).toFixed(1)}" height="${(bottom - top).toFixed(1)}" fill="none" stroke="#94a3b8" stroke-width="0.8"/>`
    );
    return svgDoc(parts.join(""), { width: paper.width, height: paper.height, title: "Isometric grid paper" });
  }

  let col = 0;
  for (let x = left; x <= right; x += pitch, col += 1) {
    const major = options.majorEvery > 0 && col % options.majorEvery === 0;
    parts.push(
      `<line x1="${x.toFixed(2)}" y1="${top}" x2="${x.toFixed(2)}" y2="${bottom}" stroke="${major ? "#94a3b8" : "#dbe1e8"}" stroke-width="${major ? 0.8 : 0.5}"/>`
    );
  }
  let row = 0;
  for (let y = top; y <= bottom; y += pitch, row += 1) {
    const major = options.majorEvery > 0 && row % options.majorEvery === 0;
    parts.push(
      `<line x1="${left}" y1="${y.toFixed(2)}" x2="${right}" y2="${y.toFixed(2)}" stroke="${major ? "#94a3b8" : "#dbe1e8"}" stroke-width="${major ? 0.8 : 0.5}"/>`
    );
  }
  return svgDoc(parts.join(""), { width: paper.width, height: paper.height, title: "Graph paper" });
}

export interface LinedPaperOptions extends PaperSpec {
  /** Distance between baselines in millimetres. */
  lineMm: number;
  /** Ruled margin from the left edge in millimetres; 0 omits it. */
  ruleMarginMm: number;
  /** Also draw a mid-line (handwriting practice paper). */
  midline: boolean;
}

export function linedPaperSvg(options: LinedPaperOptions): string {
  const paper = PAPER_SIZES[options.size];
  const gap = options.lineMm * PT_PER_MM;
  const parts: string[] = [];
  const left = options.margin;
  const right = paper.width - options.margin;

  let y = options.margin + gap;
  let n = 0;
  for (; y <= paper.height - options.margin; y += gap, n += 1) {
    parts.push(
      `<line x1="${left}" y1="${y.toFixed(2)}" x2="${right}" y2="${y.toFixed(2)}" stroke="#b6c2cf" stroke-width="0.6"/>`
    );
    if (options.midline) {
      parts.push(
        `<line x1="${left}" y1="${(y - gap / 2).toFixed(2)}" x2="${right}" y2="${(y - gap / 2).toFixed(2)}" stroke="#dde4ea" stroke-width="0.4" stroke-dasharray="2 3"/>`
      );
    }
  }
  if (options.ruleMarginMm > 0) {
    const x = options.margin + options.ruleMarginMm * PT_PER_MM;
    parts.push(
      `<line x1="${x.toFixed(2)}" y1="${options.margin}" x2="${x.toFixed(2)}" y2="${paper.height - options.margin}" stroke="#f0a3a3" stroke-width="0.7"/>`
    );
  }
  if (n === 0) throw new Error("line spacing does not fit the page");
  return svgDoc(parts.join(""), { width: paper.width, height: paper.height, title: "Lined paper" });
}

/**
 * A printer test page: colour bars to judge ink, a step wedge to judge tone,
 * hairlines to judge resolution, and crosshairs to judge margins — one page
 * that answers "is this printer set up right?" without a vendor utility.
 */
export function printerTestPageSvg(size: PaperSize = "a4"): string {
  const paper = PAPER_SIZES[size];
  const parts: string[] = [];
  const barWidth = (paper.width - 80) / 6;
  const bars = ["#000000", "#00a0e9", "#e5007d", "#ffed00", "#00963f", "#e30613"];
  bars.forEach((colour, i) => {
    parts.push(
      `<rect x="${(40 + i * barWidth).toFixed(1)}" y="40" width="${barWidth.toFixed(1)}" height="46" fill="${colour}"/>`
    );
  });

  // Step wedge in 10% increments — the fastest way to see toner starvation.
  const steps = 10;
  for (let i = 0; i < steps; i += 1) {
    const level = Math.round((i / (steps - 1)) * 255);
    parts.push(
      `<rect x="${(40 + i * barWidth).toFixed(1)}" y="96" width="${barWidth.toFixed(1)}" height="30" fill="rgb(${level},${level},${level})"/>`
    );
  }

  for (let i = 0; i < 6; i += 1) {
    parts.push(
      `<line x1="40" y1="${(146 + i * 9).toFixed(1)}" x2="${(paper.width - 40).toFixed(1)}" y2="${(146 + i * 9).toFixed(1)}" stroke="#000" stroke-width="${(1.2 - i * 0.2).toFixed(2)}"/>`
    );
  }

  const cx = paper.width / 2;
  const cy = paper.height - 150;
  parts.push(`<circle cx="${cx}" cy="${cy}" r="34" fill="none" stroke="#000" stroke-width="0.5"/>`);
  parts.push(`<line x1="${cx - 52}" y1="${cy}" x2="${cx + 52}" y2="${cy}" stroke="#000" stroke-width="0.5"/>`);
  parts.push(`<line x1="${cx}" y1="${cy - 52}" x2="${cx}" y2="${cy + 52}" stroke="#000" stroke-width="0.5"/>`);

  const text = "对齐测试：这条文字左右边距应各为 40 pt，字号 12 pt，最小可读字 6 pt。";
  parts.push(`<text x="40" y="${(paper.height - 70).toFixed(1)}" font-size="12" fill="#000">${escapeXml(text)}</text>`);
  parts.push(`<text x="40" y="${(paper.height - 52).toFixed(1)}" font-size="6" fill="#000">${escapeXml("6 pt — 打印机最小可读字测试")}</text>`);
  parts.push(
    `<text x="${(paper.width - 40).toFixed(1)}" y="${(paper.height - 40).toFixed(1)}" text-anchor="end" font-size="8" fill="#555">${escapeXml(
      PAPER_SIZES[size].label
    )}</text>`
  );

  return svgDoc(parts.join(""), { width: paper.width, height: paper.height, title: "Printer test page" });
}
