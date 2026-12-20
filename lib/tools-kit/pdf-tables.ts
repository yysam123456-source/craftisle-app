/**
 * Heuristic table extraction from the PDF text layer.
 *
 * Honest framing (this is in the page copy too): this is LAYOUT HEURISTICS,
 * not table recognition. It clusters text items into lines by their y
 * position, splits each line into cells by horizontal gaps, and then aligns
 * those cells into columns. That works well for the classic "report table"
 * PDF that was exported from Excel or a CMS. It will get ruled-line boxes with
 * merged cells wrong, and a scanned page has no text layer at all — in that
 * case we say so instead of returning an empty table.
 *
 * Reuses `loadPdfjs()` from lib/pdf-workbench.ts, which already pins the worker
 * to /workers/pdf.worker.min.mjs. Never configure workerSrc anywhere else.
 */

import { loadPdfjs, type PdfjsTextItem } from "@/lib/pdf-workbench";
import { fail, ok, type ToolOutcome } from "./types";

export interface PdfTextBlock {
  x: number;
  y: number;
  width: number;
  height: number;
  text: string;
}

export interface PdfLine {
  page: number;
  y: number;
  /** Font height used for this line (max item height on the line). */
  height: number;
  cells: PdfTextBlock[];
}

export interface ExtractedTable {
  page: number;
  /** Row-major cell text; every row has `columns` entries. */
  rows: string[][];
  columns: number;
}

export interface PdfTableResult {
  tables: ExtractedTable[];
  pages: number;
  /** True when at least one page had no text layer (image-only / scanned). */
  scanned: boolean;
  warnings: string[];
}

/** Pull the text items of one page into positioned blocks. */
function itemsToBlocks(items: PdfjsTextItem[]): PdfTextBlock[] {
  const blocks: PdfTextBlock[] = [];
  for (const item of items) {
    const text = (item.str ?? "").replace(/\u00a0/g, " ");
    if (!text.trim()) continue;
    const transform = item.transform ?? [];
    const x = Number.isFinite(transform[4]) ? transform[4] : 0;
    const y = Number.isFinite(transform[5]) ? transform[5] : 0;
    const height = Math.abs(Number.isFinite(transform[3]) ? transform[3] : item.height ?? 10) || 10;
    const width = item.width ?? text.length * height * 0.5;
    blocks.push({ x, y, width, height, text });
  }
  return blocks;
}

/**
 * Group positioned blocks into lines: same page, y within ±2pt, ordered left
 * to right. Exported so the PDF→Markdown kit can reuse exactly the same rows.
 */
export function groupBlocksIntoLines(page: number, blocks: PdfTextBlock[]): PdfLine[] {
  const sorted = [...blocks].sort((a, b) => b.y - a.y || a.x - b.x);
  const lines: PdfLine[] = [];
  for (const block of sorted) {
    const last = lines[lines.length - 1];
    if (last && Math.abs(last.y - block.y) <= 2) {
      last.cells.push(block);
      last.height = Math.max(last.height, block.height);
      continue;
    }
    lines.push({ page, y: block.y, height: block.height, cells: [block] });
  }
  for (const line of lines) line.cells.sort((a, b) => a.x - b.x);
  return lines.sort((a, b) => b.y - a.y);
}

/** Split a line into cells wherever the horizontal gap is wide enough. */
function splitLineIntoCells(line: PdfLine): { x: number; text: string }[] {
  const gapThreshold = Math.max(4, line.height * 0.6);
  const cells: { x: number; text: string }[] = [];
  let current: { x: number; text: string } | null = null;
  let previousRight = Number.NEGATIVE_INFINITY;

  for (const cell of line.cells) {
    if (current === null) {
      current = { x: cell.x, text: cell.text };
      previousRight = cell.x + cell.width;
      continue;
    }
    const gap = cell.x - previousRight;
    if (gap > gapThreshold) {
      cells.push(current);
      current = { x: cell.x, text: cell.text };
    } else {
      current.text += ` ${cell.text}`;
    }
    previousRight = cell.x + cell.width;
  }
  if (current) cells.push(current);

  return cells
    .map((cell) => ({ x: cell.x, text: cell.text.trim() }))
    .filter((cell) => cell.text !== "");
}

/** Cluster cell start positions into a shared column layout. */
function clusterColumns(lines: { x: number }[][], tolerance: number): number[] {
  const starts: number[] = [];
  for (const line of lines) {
    for (const cell of line) {
      const hit = starts.find((start) => Math.abs(start - cell.x) <= tolerance);
      if (hit === undefined) starts.push(cell.x);
    }
  }
  return starts.sort((a, b) => a - b);
}

/** Build a rectangular table from a page's lines, or null when it is not tabular. */
export function linesToTable(page: number, lines: PdfLine[]): ExtractedTable | null {
  const split = lines.map((line) => splitLineIntoCells(line)).filter((cells) => cells.length > 0);
  if (split.length < 2) return null;

  const maxCells = split.reduce((max, cells) => Math.max(max, cells.length), 0);
  if (maxCells < 2) return null;

  const avgHeight = lines.reduce((sum, line) => sum + line.height, 0) / Math.max(1, lines.length);
  const columns = clusterColumns(split, Math.max(6, avgHeight * 0.8));
  if (columns.length < 2) return null;

  const rows = split.map((cells) => {
    const row = new Array<string>(columns.length).fill("");
    for (const cell of cells) {
      let best = 0;
      let bestDistance = Number.POSITIVE_INFINITY;
      columns.forEach((column, index) => {
        const distance = Math.abs(column - cell.x);
        if (distance < bestDistance) {
          bestDistance = distance;
          best = index;
        }
      });
      row[best] = row[best] ? `${row[best]} ${cell.text}` : cell.text;
    }
    return row;
  });

  return { page, rows, columns: columns.length };
}

export interface ExtractOptions {
  /** First page to read (1-based, inclusive). */
  firstPage?: number;
  /** Last page to read (1-based, inclusive). */
  lastPage?: number;
  /** Called with (pageNumber, totalPages) after each page. */
  onProgress?: (page: number, total: number) => void;
}

/** Extract candidate tables from a PDF. */
export async function extractPdfTables(
  data: ArrayBuffer,
  options: ExtractOptions = {}
): Promise<ToolOutcome<PdfTableResult>> {
  if (!data || data.byteLength === 0) {
    return fail("The file is empty — nothing to read.");
  }

  let pdfjs;
  try {
    pdfjs = await loadPdfjs();
  } catch {
    return fail("The PDF engine could not be loaded. Reload the page and try again.");
  }

  let doc;
  try {
    doc = await pdfjs.getDocument({ data }).promise;
  } catch (error) {
    const name = (error as { name?: string } | null)?.name ?? "";
    if (name === "PasswordException") {
      return fail("This PDF is password-protected. Remove the password first, then try again.");
    }
    return fail("This file could not be opened as a PDF. It may be damaged or not a PDF at all.");
  }

  const total = doc.numPages;
  const first = Math.max(1, options.firstPage ?? 1);
  const last = Math.min(total, options.lastPage ?? total);

  const tables: ExtractedTable[] = [];
  const warnings: string[] = [];
  let scanned = false;

  for (let pageNumber = first; pageNumber <= last; pageNumber += 1) {
    try {
      const page = await doc.getPage(pageNumber);
      const content = await page.getTextContent();
      const blocks = itemsToBlocks(content.items as PdfjsTextItem[]);
      if (blocks.length === 0) {
        scanned = true;
        continue;
      }
      const lines = groupBlocksIntoLines(pageNumber, blocks);
      const table = linesToTable(pageNumber, lines);
      if (table) tables.push(table);
    } catch {
      warnings.push(`Page ${pageNumber} could not be read and was skipped.`);
    }
    options.onProgress?.(pageNumber, total);
  }

  if (doc.destroy) await doc.destroy();

  if (scanned && tables.length === 0) {
    return fail(
      "This PDF has no text layer on the pages that were read — it is a scanned or image-only document. Extracting tables would need OCR, which this tool deliberately does not do."
    );
  }
  if (scanned) {
    warnings.push(
      "At least one page had no text layer (scanned image). Those pages were skipped — this tool does not run OCR."
    );
  }
  if (tables.length === 0) {
    return fail(
      "No tabular layout was detected. Text was found, but no page had two or more aligned columns of cells. Try the PDF to Markdown tool for plain text."
    );
  }

  return ok({ tables, pages: last - first + 1, scanned, warnings });
}

/** Serialise one table to CSV (RFC 4180 quoting). */
export function tableToCsv(table: ExtractedTable): string {
  const escape = (value: string) => (/[",\n\r]/.test(value) ? `"${value.replace(/"/g, '""')}"` : value);
  return table.rows.map((row) => row.map(escape).join(",")).join("\n");
}
