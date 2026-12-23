/**
 * Stamp text onto pages.
 *
 * Everything here is a drawing operation on the page, not an annotation object
 * in the PDF sense: a stamp that survives printing, flattening and every viewer
 * is ink, not a comment. It is deliberately one line of text per page — a
 * signature or a "CONFIDENTIAL" band — not a commenting tool.
 */

import { PDFDocument, StandardFonts, degrees, rgb } from "pdf-lib";

export type Anchor = "top-left" | "top-right" | "bottom-left" | "bottom-right" | "center" | "diagonal";

export const ANCHORS: { id: Anchor; label: string }[] = [
  { id: "top-right", label: "右上角" },
  { id: "top-left", label: "左上角" },
  { id: "bottom-right", label: "右下角" },
  { id: "bottom-left", label: "左下角" },
  { id: "center", label: "居中" },
  { id: "diagonal", label: "对角水印" },
];

/** "all" | "1" | "1-3,5" | "last" → 1-based page numbers within range. */
export function selectPages(spec: string, total: number): number[] {
  const trimmed = spec.trim().toLowerCase();
  if (trimmed === "" || trimmed === "all") return Array.from({ length: total }, (_, index) => index + 1);
  const pages = new Set<number>();
  for (const token of trimmed.split(/[,，]/)) {
    const part = token.trim();
    if (part === "last") {
      pages.add(total);
      continue;
    }
    const range = part.match(/^(\d+)\s*-\s*(\d*)$/);
    if (range) {
      const start = Number(range[1]);
      const end = range[2] === "" ? total : Number(range[2]);
      for (let page = Math.min(start, end); page <= Math.max(start, end); page += 1) {
        if (page >= 1 && page <= total) pages.add(page);
      }
      continue;
    }
    const single = Number(part);
    if (Number.isInteger(single) && single >= 1 && single <= total) pages.add(single);
  }
  return [...pages].sort((a, b) => a - b);
}

/** Where the text's baseline starts for a given anchor, in PDF points. */
export function anchorPoint(
  anchor: Anchor,
  pageWidth: number,
  pageHeight: number,
  textWidth: number,
  textHeight: number,
  margin = 36,
): { x: number; y: number; rotate: number } {
  switch (anchor) {
    case "top-left":
      return { x: margin, y: pageHeight - margin - textHeight, rotate: 0 };
    case "top-right":
      return { x: pageWidth - margin - textWidth, y: pageHeight - margin - textHeight, rotate: 0 };
    case "bottom-left":
      return { x: margin, y: margin, rotate: 0 };
    case "bottom-right":
      return { x: pageWidth - margin - textWidth, y: margin, rotate: 0 };
    case "center":
      return { x: (pageWidth - textWidth) / 2, y: (pageHeight - textHeight) / 2, rotate: 0 };
    case "diagonal":
    default:
      // A 45° band across the middle: rotation is about the text origin, so the
      // start point sits left and low enough that the string crosses the page.
      return { x: pageWidth * 0.18, y: pageHeight * 0.42, rotate: 45 };
  }
}

export interface AnnotateOptions {
  text: string;
  /** Page selector string; see selectPages. */
  pages: string;
  anchor: Anchor;
  sizePt: number;
  /** Grey level 0–255 for the ink. */
  ink: number;
  /** 0–1; below 1 the stamp reads as a watermark. */
  opacity: number;
}

export interface AnnotatedPdf {
  bytes: Uint8Array;
  pagesStamped: number[];
  total: number;
}

export async function annotatePdf(source: Uint8Array, options: AnnotateOptions): Promise<AnnotatedPdf> {
  const text = options.text.trim();
  if (text === "") throw new Error("先写要盖上去的文字。");

  const doc = await PDFDocument.load(source, { ignoreEncryption: true });
  const font = await doc.embedFont(StandardFonts.HelveticaBold);
  const size = clamp(options.sizePt, 6, 144);
  const opacity = clamp(options.opacity, 0.05, 1);

  let textWidth: number;
  try {
    textWidth = font.widthOfTextAtSize(text, size);
  } catch {
    throw new Error("内置字体只覆盖西文，这段文字包含无法打印的字符（例如中文）。请改用拉丁字母。");
  }

  const total = doc.getPageCount();
  const pagesStamped = selectPages(options.pages, total);
  if (pagesStamped.length === 0) throw new Error(`页码「${options.pages}」没有匹配到任何页（共 ${total} 页）。`);

  const grey = clamp(options.ink, 0, 255) / 255;
  for (const pageNumber of pagesStamped) {
    const page = doc.getPage(pageNumber - 1);
    const { width, height } = page.getSize();
    const point = anchorPoint(options.anchor, width, height, textWidth, size);
    page.drawText(text, {
      x: point.x,
      y: point.y,
      size,
      font,
      color: rgb(grey, grey, grey),
      opacity,
      rotate: degrees(point.rotate),
    });
  }

  return { bytes: new Uint8Array(await doc.save()), pagesStamped, total };
}

function clamp(value: number, min: number, max: number): number {
  if (Number.isNaN(value)) return min;
  return Math.min(max, Math.max(min, value));
}
