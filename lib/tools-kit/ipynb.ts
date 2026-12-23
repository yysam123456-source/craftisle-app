/**
 * Jupyter notebook → PDF.
 *
 * A notebook is JSON: a cell list where each cell's `source` may be a string or
 * an array of lines (both are legal, and exports use both). Rendering it means
 * laying out plain text with a monospace face for code and wrapping to the page
 * width, since PDF text does not wrap itself.
 */

export type CellType = "code" | "markdown" | "raw";

export interface NotebookCell {
  type: CellType;
  source: string;
  /** Short text of the execution outputs, joined. */
  outputs: string;
}

export interface Notebook {
  nbformat: number;
  cells: NotebookCell[];
  kernel: string;
}

export function parseNotebook(json: string): Notebook {
  let data: unknown;
  try {
    data = JSON.parse(json);
  } catch (error) {
    throw new Error(`不是合法的 JSON：${(error as Error).message}`);
  }
  const nb = data as { nbformat?: number; cells?: unknown[]; metadata?: { kernelspec?: { name?: string; display_name?: string } } };
  if (!Array.isArray(nb.cells)) {
    throw new Error("这个文件没有 cells 数组，看起来不是 .ipynb 笔记本。");
  }

  const cells: NotebookCell[] = nb.cells.map((raw, index) => {
    const cell = raw as { cell_type?: string; source?: unknown; outputs?: unknown[] };
    const type = cell.cell_type === "code" || cell.cell_type === "markdown" || cell.cell_type === "raw" ? cell.cell_type : "raw";
    return {
      type,
      source: joinSource(cell.source, index),
      outputs: joinOutputs(cell.outputs),
    };
  });

  return {
    nbformat: typeof nb.nbformat === "number" ? nb.nbformat : 0,
    cells,
    kernel: nb.metadata?.kernelspec?.display_name ?? nb.metadata?.kernelspec?.name ?? "unknown",
  };
}

/** `source` is either "text" or ["line", "line"]; both mean the same thing. */
function joinSource(source: unknown, index: number): string {
  if (typeof source === "string") return source;
  if (Array.isArray(source)) return source.map((line) => String(line)).join("");
  throw new Error(`第 ${index + 1} 个单元格没有可读的 source 字段。`);
}

function joinOutputs(outputs: unknown[] | undefined): string {
  if (!Array.isArray(outputs) || outputs.length === 0) return "";
  const chunks: string[] = [];
  for (const raw of outputs) {
    const output = raw as { text?: unknown; data?: Record<string, unknown> };
    if (output.text) {
      chunks.push(Array.isArray(output.text) ? output.text.join("") : String(output.text));
      continue;
    }
    const plain = output.data?.["text/plain"];
    if (plain) chunks.push(Array.isArray(plain) ? plain.join("") : String(plain));
  }
  return chunks.join("\n").replace(/\n{3,}/g, "\n\n").trim();
}

export function cellsToText(notebook: Notebook): string {
  return notebook.cells
    .map((cell, index) => {
      const heading = `[${cell.type}] cell ${index + 1}`;
      const body = cell.outputs ? `${cell.source}\n--- output ---\n${cell.outputs}` : cell.source;
      return `${heading}\n${body}`;
    })
    .join("\n\n");
}

/**
 * Wrap one logical line to a pixel width using the font's own measurements.
 * Breaks on spaces where possible and hard-splits a long token, because a URL
 * without spaces would otherwise run off the sheet.
 */
export function wrapText(text: string, maxWidth: number, measure: (sample: string) => number): string[] {
  const out: string[] = [];
  for (const rawLine of text.replace(/\r\n?/g, "\n").split("\n")) {
    if (rawLine === "") {
      out.push("");
      continue;
    }
    if (measure(rawLine) <= maxWidth) {
      out.push(rawLine);
      continue;
    }
    let current = "";
    for (const word of rawLine.split(" ")) {
      const candidate = current === "" ? word : `${current} ${word}`;
      if (measure(candidate) <= maxWidth) {
        current = candidate;
        continue;
      }
      if (current !== "") {
        out.push(current);
        current = "";
      }
      if (measure(word) <= maxWidth) {
        current = word;
        continue;
      }
      // Hard split a token longer than the line.
      let chunk = "";
      for (const char of word) {
        if (measure(chunk + char) > maxWidth) {
          out.push(chunk);
          chunk = char;
        } else {
          chunk += char;
        }
      }
      current = chunk;
    }
    if (current !== "") out.push(current);
  }
  return out;
}

export interface NotebookPdfResult {
  bytes: Uint8Array;
  pages: number;
  codeCells: number;
  markdownCells: number;
  /** Cells whose text could not fit even one character per line at the chosen size. */
  skipped: number;
}

export async function notebookToPdf(
  notebook: Notebook,
  options: { title?: string; fontSize?: number } = {},
): Promise<NotebookPdfResult> {
  const { PDFDocument, StandardFonts, rgb } = await import("pdf-lib");
  const doc = await PDFDocument.create();
  const bodyFont = await doc.embedFont(StandardFonts.Helvetica);
  const monoFont = await doc.embedFont(StandardFonts.Courier);
  const size = Math.min(16, Math.max(7, options.fontSize ?? 9.5));

  const pageWidth = 595.28;
  const pageHeight = 841.89;
  const margin = 48;
  const usable = pageWidth - margin * 2;
  const lineHeight = Math.round(size * 1.45 * 100) / 100;

  let page = doc.addPage([pageWidth, pageHeight]);
  let y = pageHeight - margin;

  const title = options.title ?? "Notebook";
  page.drawText(trimToWidth(title, bodyFont, 14, usable), {
    x: margin,
    y: y - 14,
    size: 14,
    font: bodyFont,
    color: rgb(0.1, 0.1, 0.1),
  });
  y -= 28;

  const newPage = () => {
    page = doc.addPage([pageWidth, pageHeight]);
    y = pageHeight - margin;
  };

  const write = (text: string, mono: boolean, color = rgb(0.13, 0.13, 0.13)) => {
    const font = mono ? monoFont : bodyFont;
    const lines = wrapText(text, usable, (sample) => font.widthOfTextAtSize(sample, size));
    for (const line of lines) {
      if (y - lineHeight < margin) newPage();
      page.drawText(line, { x: margin, y: y - size, size, font, color });
      y -= lineHeight;
    }
  };

  let codeCells = 0;
  let markdownCells = 0;
  let skipped = 0;

  for (const [index, cell] of notebook.cells.entries()) {
    if (cell.source.trim() === "") {
      skipped += 1;
      continue;
    }
    if (cell.type === "code") {
      codeCells += 1;
      write(`In [${index + 1}]:`, false, rgb(0.45, 0.45, 0.45));
      write(cell.source, true, rgb(0.05, 0.15, 0.35));
    } else if (cell.type === "markdown") {
      markdownCells += 1;
      write(cell.source, false);
    } else {
      write(cell.source, false, rgb(0.25, 0.25, 0.25));
    }
    if (cell.outputs) {
      write("Out:", false, rgb(0.45, 0.45, 0.45));
      write(cell.outputs, true, rgb(0.2, 0.2, 0.2));
    }
    y -= lineHeight * 0.4;
  }

  if (y === pageHeight - margin) {
    write("（笔记本里没有可渲染的单元格）", false);
  }

  return {
    bytes: new Uint8Array(await doc.save()),
    pages: doc.getPageCount(),
    codeCells,
    markdownCells,
    skipped,
  };
}

function trimToWidth(text: string, font: { widthOfTextAtSize: (t: string, s: number) => number }, size: number, max: number): string {
  if (font.widthOfTextAtSize(text, size) <= max) return text;
  let out = text;
  while (out.length > 1 && font.widthOfTextAtSize(`${out}…`, size) > max) out = out.slice(0, -1);
  return `${out}…`;
}
