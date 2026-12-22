/**
 * Mailing labels and classroom seating — two printable grids from plain text.
 *
 * Both are "text in, sheet out" problems: addresses separated by blank lines,
 * or a class list, laid onto a fixed grid whose geometry has to match the paper
 * so the printed result lines up with a real label sheet.
 */

import { escapeXml, svgDoc } from "./svg-chart";

/* ---------------------------------------------------------------- labels -- */

export interface Address {
  /** Address lines, top to bottom; the first is usually the name. */
  lines: string[];
}

/** Blank line separates blocks; a `---` line does too, for people who prefer a marker. */
export function parseAddresses(text: string): Address[] {
  const out: Address[] = [];
  let current: string[] = [];
  const flush = () => {
    if (current.length) out.push({ lines: current });
    current = [];
  };
  for (const raw of text.split(/\r?\n/)) {
    const line = raw.trim();
    if (!line || line === "---") flush();
    else current.push(line);
  }
  flush();
  return out;
}

export interface LabelSheetSpec {
  /** Columns and rows of labels on the sheet (Avery 5160 is 3 × 10). */
  cols: number;
  rows: number;
  /** How many labels to skip at the start, for a part-used sheet. */
  skip: number;
  /** Page size in points, A4 by default. */
  pageWidth?: number;
  pageHeight?: number;
}

export const AVERY_5160: LabelSheetSpec = { cols: 3, rows: 10, skip: 0 };
export const AVERY_5163: LabelSheetSpec = { cols: 2, rows: 5, skip: 0 };

export interface LabelPage {
  /** Labels placed on this page, each with its grid slot. */
  slots: { col: number; row: number; address: Address }[];
  /** Addresses that did not fit on any page. */
  overflow: Address[];
}

/** Pages of placed labels; `skip` only applies to the first page. */
export function paginateLabels(addresses: readonly Address[], spec: LabelSheetSpec): LabelPage[] {
  const perPage = Math.max(1, spec.cols * spec.rows);
  const pages: LabelPage[] = [];
  let index = 0;
  let first = true;
  while (index < addresses.length) {
    const slots: LabelPage["slots"] = [];
    let slot = first ? Math.max(0, Math.min(perPage - 1, spec.skip)) : 0;
    while (slot < perPage && index < addresses.length) {
      slots.push({ col: slot % spec.cols, row: Math.floor(slot / spec.cols), address: addresses[index] });
      slot += 1;
      index += 1;
    }
    pages.push({ slots, overflow: [] });
    first = false;
  }
  if (pages.length === 0) pages.push({ slots: [], overflow: [] });
  return pages;
}

/** One page as SVG. Margins follow the Avery 5160 geometry closely enough to test-print. */
export function renderLabelPage(page: LabelPage, spec: LabelSheetSpec): string {
  const pw = spec.pageWidth ?? 595;
  const ph = spec.pageHeight ?? 842;
  const marginX = 21;
  const marginY = 36;
  const gap = 0;
  const width = (pw - marginX * 2 - gap * (spec.cols - 1)) / spec.cols;
  const height = (ph - marginY * 2 - gap * (spec.rows - 1)) / spec.rows;
  const parts: string[] = [];

  for (let r = 0; r < spec.rows; r += 1) {
    for (let c = 0; c < spec.cols; c += 1) {
      const x = marginX + c * (width + gap);
      const y = marginY + r * (height + gap);
      parts.push(
        `<rect x="${x.toFixed(1)}" y="${y.toFixed(1)}" width="${width.toFixed(1)}" height="${height.toFixed(1)}" fill="none" stroke="#e2e8f0" stroke-dasharray="3 3"/>`
      );
    }
  }

  for (const slot of page.slots) {
    const x = marginX + slot.col * (width + gap) + 10;
    const y = marginY + slot.row * (height + gap) + 18;
    slot.address.lines.slice(0, 5).forEach((line, i) => {
      parts.push(
        `<text x="${x.toFixed(1)}" y="${(y + i * 12).toFixed(1)}" font-size="9.5" fill="#0f172a">${escapeXml(line)}</text>`
      );
    });
  }

  return svgDoc(parts.join(""), { width: pw, height: ph, title: "Mailing labels" });
}

/* ------------------------------------------------------------- classroom -- */

export interface Desk {
  row: number;
  col: number;
  name: string | null;
}

export interface ClassroomPlan {
  rows: number;
  cols: number;
  desks: Desk[];
  /** Students with no desk, kept in input order. */
  unplaced: string[];
  capacity: number;
}

/**
 * Fill left to right, front row first — the order a teacher reads a roster.
 * An empty name leaves a gap so seats can be deliberately blank.
 */
export function planClassroom(students: readonly string[], rows: number, cols: number): ClassroomPlan {
  const r = Math.max(1, Math.min(20, Math.floor(rows)));
  const c = Math.max(1, Math.min(20, Math.floor(cols)));
  const capacity = r * c;
  const desks: Desk[] = [];
  let i = 0;
  for (let row = 0; row < r; row += 1) {
    for (let col = 0; col < c; col += 1) {
      const name = i < students.length ? students[i].trim() || null : null;
      desks.push({ row, col, name });
      i += 1;
    }
  }
  return { rows: r, cols: c, desks, unplaced: students.slice(capacity).map((s) => s.trim()).filter(Boolean), capacity };
}

export function renderClassroomSvg(plan: ClassroomPlan, title = "Classroom seating"): string {
  const CELL_W = 118;
  const CELL_H = 54;
  const PAD = 24;
  const width = plan.cols * CELL_W + PAD * 2;
  const height = plan.rows * CELL_H + PAD * 2 + 26;
  const parts: string[] = [
    `<text x="${PAD}" y="${PAD - 6}" font-size="11" fill="#64748b">讲台 / 前</text>`,
    `<rect x="${PAD}" y="${PAD + 2}" width="${(plan.cols * CELL_W).toFixed(0)}" height="8" fill="#cbd5e1" rx="3"/>`,
  ];
  for (const desk of plan.desks) {
    const x = PAD + desk.col * CELL_W + 8;
    const y = PAD + 22 + desk.row * CELL_H;
    parts.push(`<rect x="${x}" y="${y}" width="${CELL_W - 16}" height="${CELL_H - 12}" rx="6" fill="#f8fafc" stroke="#cbd5e1"/>`);
    if (desk.name) {
      parts.push(
        `<text x="${x + (CELL_W - 16) / 2}" y="${y + (CELL_H - 12) / 2 + 4}" text-anchor="middle" font-size="11" fill="#0f172a">${escapeXml(
          desk.name.length > 8 ? desk.name.slice(0, 7) + "…" : desk.name
        )}</text>`
      );
    } else {
      parts.push(
        `<text x="${x + (CELL_W - 16) / 2}" y="${y + (CELL_H - 12) / 2 + 4}" text-anchor="middle" font-size="10" fill="#cbd5e1">空位</text>`
      );
    }
  }
  return svgDoc(parts.join(""), { width, height, title });
}
