/**
 * PDF → Markdown from the text layer.
 *
 * Same honest caveat as the table extractor: headings, lists and paragraphs are
 * inferred from font height and line gaps, not from the document's structure
 * tree. It is a good first pass for reports and exports, and it says so on the
 * page instead of pretending otherwise. Scanned PDFs have no text layer — the
 * caller gets a readable message, not an empty file.
 *
 * Shares line grouping with pdf-tables.ts so both tools see identical rows.
 */

import { loadPdfjs, type PdfjsTextItem } from "@/lib/pdf-workbench";
import { groupBlocksIntoLines, linesToTable, type PdfLine, type PdfTextBlock } from "./pdf-tables";
import { fail, ok, type ToolOutcome } from "./types";

export interface MarkdownResult {
  markdown: string;
  pages: number;
  headings: number;
  listItems: number;
  tables: number;
  scanned: boolean;
  warnings: string[];
}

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

/** Median of a numeric list (used as the body-text font height). */
function median(values: number[]): number {
  if (values.length === 0) return 10;
  const sorted = [...values].sort((a, b) => a - b);
  const middle = Math.floor(sorted.length / 2);
  return sorted.length % 2 === 0 ? (sorted[middle - 1] + sorted[middle]) / 2 : sorted[middle];
}

/** Convert one page's lines into Markdown blocks. */
function pageToMarkdown(
  lines: PdfLine[],
  bodyHeight: number
): { markdown: string[]; headings: number; listItems: number; tables: number } {
  const out: string[] = [];
  let headings = 0;
  let listItems = 0;
  let tables = 0;

  // If the page looks tabular, prefer a pipe table over scrambled paragraphs.
  const table = linesToTable(lines[0]?.page ?? 1, lines);
  if (table && table.rows.length >= 3) {
    const [header, ...rows] = table.rows;
    const escapeCell = (value: string) => value.replace(/\|/g, "\\|").replace(/\s+/g, " ").trim();
    out.push(`| ${header.map(escapeCell).join(" | ")} |`);
    out.push(`| ${header.map(() => "---").join(" | ")} |`);
    for (const row of rows) {
      out.push(`| ${row.map(escapeCell).join(" | ")} |`);
    }
    tables += 1;
    return { markdown: out, headings, listItems, tables };
  }

  let paragraph: string[] = [];
  let previousY: number | null = null;

  const flush = () => {
    if (paragraph.length === 0) return;
    out.push(paragraph.join(" ").replace(/\s+/g, " ").trim());
    paragraph = [];
  };

  for (const line of lines) {
    const text = line.cells
      .map((cell) => cell.text)
      .join(" ")
      .replace(/\s+/g, " ")
      .trim();
    if (!text) continue;

    // Vertical gap in multiples of the body font height: big gap = new block.
    if (previousY !== null) {
      const gap = previousY - line.y;
      if (gap > line.height * 2) flush();
    }
    previousY = line.y;

    const ratio = line.height / Math.max(1, bodyHeight);

    // Heading levels by font-size ratio.
    if (ratio >= 1.8) {
      flush();
      out.push(`# ${text}`);
      headings += 1;
      continue;
    }
    if (ratio >= 1.45) {
      flush();
      out.push(`## ${text}`);
      headings += 1;
      continue;
    }
    if (ratio >= 1.15) {
      flush();
      out.push(`### ${text}`);
      headings += 1;
      continue;
    }

    const bullet = /^[•·▪‣∙-]\s+(.+)$/.exec(text);
    if (bullet) {
      flush();
      out.push(`- ${bullet[1].trim()}`);
      listItems += 1;
      continue;
    }
    const numbered = /^(\d+)[.)]\s+(.+)$/.exec(text);
    if (numbered) {
      flush();
      out.push(`${numbered[1]}. ${numbered[2].trim()}`);
      listItems += 1;
      continue;
    }

    paragraph.push(text);
  }

  flush();
  return { markdown: out, headings, listItems, tables };
}

export interface PdfMarkdownOptions {
  firstPage?: number;
  lastPage?: number;
  onProgress?: (page: number, total: number) => void;
}

/** Convert the text layer of a PDF into Markdown. */
export async function pdfToMarkdown(
  data: ArrayBuffer,
  options: PdfMarkdownOptions = {}
): Promise<ToolOutcome<MarkdownResult>> {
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
  const pageLines: PdfLine[][] = [];
  const warnings: string[] = [];
  let scannedPages = 0;

  for (let pageNumber = first; pageNumber <= last; pageNumber += 1) {
    try {
      const page = await doc.getPage(pageNumber);
      const content = await page.getTextContent();
      const blocks = itemsToBlocks(content.items as PdfjsTextItem[]);
      if (blocks.length === 0) {
        scannedPages += 1;
        continue;
      }
      pageLines.push(groupBlocksIntoLines(pageNumber, blocks));
    } catch {
      warnings.push(`Page ${pageNumber} could not be read and was skipped.`);
    }
    options.onProgress?.(pageNumber, total);
  }

  if (doc.destroy) await doc.destroy();

  const allLines = pageLines.flat();
  if (allLines.length === 0) {
    return fail(
      "This PDF has no text layer — it is a scanned or image-only document. Turning it into Markdown would require OCR, which this tool deliberately does not do."
    );
  }

  const bodyHeight = median(allLines.map((line) => line.height));
  const blocks: string[] = [];
  let headings = 0;
  let listItems = 0;
  let tables = 0;

  pageLines.forEach((lines, index) => {
    const result = pageToMarkdown(lines, bodyHeight);
    headings += result.headings;
    listItems += result.listItems;
    tables += result.tables;
    if (result.markdown.length > 0) blocks.push(result.markdown.join("\n\n"));
    if (index < pageLines.length - 1) blocks.push("---");
  });

  if (scannedPages > 0) {
    warnings.push(
      `${scannedPages} page(s) had no text layer (scanned image) and were skipped — this tool does not run OCR.`
    );
  }

  return ok({
    markdown: `${blocks.join("\n\n")}\n`,
    pages: last - first + 1,
    headings,
    listItems,
    tables,
    scanned: scannedPages > 0,
    warnings,
  });
}
