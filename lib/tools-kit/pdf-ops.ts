/**
 * PDF operations that pdf-lib can do honestly — and only those.
 *
 * pdf-lib reads and writes document structure; it does not render or extract
 * text, so this module never pretends to. What it does provide: a real
 * inspection report, a crop-based tiler (each tile is an embedded page region,
 * so the vectors stay vectors), and a metadata stripper that rewrites the
 * document rather than blanking the info dictionary in place.
 */

import { PDFDocument } from "pdf-lib";

export interface PdfPageInfo {
  index: number;
  width: number;
  height: number;
  /** Common name when the size matches a standard sheet. */
  sizeLabel: string;
  rotation: number;
}

export interface PdfInfo {
  pageCount: number;
  pages: PdfPageInfo[];
  title: string;
  author: string;
  subject: string;
  keywords: string;
  creator: string;
  producer: string;
  creationDate: string | null;
  modificationDate: string | null;
  encrypted: boolean;
  warnings: string[];
}

const STANDARD: { label: string; width: number; height: number }[] = [
  { label: "A4", width: 595.28, height: 841.89 },
  { label: "A3", width: 841.89, height: 1190.55 },
  { label: "A5", width: 419.53, height: 595.28 },
  { label: "Letter", width: 612, height: 792 },
  { label: "Legal", width: 612, height: 1008 },
];

export function namePageSize(width: number, height: number): string {
  const rounded = (v: number) => Math.round(v * 10) / 10;
  for (const entry of STANDARD) {
    const portrait = rounded(width) === rounded(entry.width) && rounded(height) === rounded(entry.height);
    const landscape = rounded(width) === rounded(entry.height) && rounded(height) === rounded(entry.width);
    if (portrait) return entry.label;
    if (landscape) return `${entry.label} 横向`;
  }
  const mm = (v: number) => Math.round((v / 72) * 25.4);
  return `${mm(width)} × ${mm(height)} mm`;
}

export async function inspectPdf(bytes: Uint8Array): Promise<PdfInfo> {
  const warnings: string[] = [];
  let doc: PDFDocument;
  let encrypted = false;
  try {
    doc = await PDFDocument.load(bytes, { updateMetadata: false });
  } catch (error) {
    const message = (error as Error).message ?? "";
    if (!/encrypt/i.test(message)) throw new Error(`无法解析该 PDF：${message}`);
    // An encrypted file can sometimes be opened for reading; say so instead of
    // failing, because knowing it is encrypted is the useful part.
    doc = await PDFDocument.load(bytes, { ignoreEncryption: true, updateMetadata: false });
    encrypted = true;
    warnings.push("文件已加密：可以读取页面信息，但部分操作（如导出内容）可能被限制。");
  }

  const pages: PdfPageInfo[] = doc.getPages().map((page, index) => {
    const { width, height } = page.getSize();
    return {
      index: index + 1,
      width: Math.round(width * 100) / 100,
      height: Math.round(height * 100) / 100,
      sizeLabel: namePageSize(width, height),
      rotation: page.getRotation().angle,
    };
  });

  if (pages.length === 0) warnings.push("文档没有页面。");

  const date = (value: Date | undefined): string | null => (value ? value.toISOString() : null);

  return {
    pageCount: pages.length,
    pages,
    title: doc.getTitle() ?? "",
    author: doc.getAuthor() ?? "",
    subject: doc.getSubject() ?? "",
    keywords: doc.getKeywords() ?? "",
    creator: doc.getCreator() ?? "",
    producer: doc.getProducer() ?? "",
    creationDate: date(doc.getCreationDate()),
    modificationDate: date(doc.getModificationDate()),
    encrypted,
    warnings,
  };
}

/** Plain-text report, in the order someone reads it: size, pages, metadata. */
export function formatPdfInfo(info: PdfInfo): string {
  const lines = [
    `页数: ${info.pageCount}`,
    `页面: ${info.pages.map((p) => `#${p.index} ${p.sizeLabel}${p.rotation ? ` 旋转${p.rotation}°` : ""}`).join(" · ") || "无"}`,
    "",
    `标题: ${info.title || "（空）"}`,
    `作者: ${info.author || "（空）"}`,
    `主题: ${info.subject || "（空）"}`,
    `关键词: ${info.keywords || "（空）"}`,
    `创建工具: ${info.creator || "（空）"}`,
    `生成工具: ${info.producer || "（空）"}`,
    `创建时间: ${info.creationDate ?? "（空）"}`,
    `修改时间: ${info.modificationDate ?? "（空）"}`,
    "",
    ...info.warnings.map((w) => `注意: ${w}`),
  ];
  return lines.join("\n").trim();
}

export interface TileOptions {
  cols: number;
  rows: number;
  /** Overlap in points, so an edge is not lost between two tiles. */
  overlap?: number;
}

export interface TileResult {
  bytes: Uint8Array;
  sourcePages: number;
  pagesOut: number;
  tilesPerPage: number;
}

/**
 * Split every page into a cols × rows grid. Each tile is embedded from the
 * source page's crop region, so the output stays vector and selectable rather
 * than a rasterised screenshot.
 */
export async function tilePdf(bytes: Uint8Array, options: TileOptions): Promise<TileResult> {
  const cols = Math.max(1, Math.min(10, Math.floor(options.cols)));
  const rows = Math.max(1, Math.min(10, Math.floor(options.rows)));
  const overlap = Math.max(0, Math.min(36, options.overlap ?? 0));
  const src = await PDFDocument.load(bytes, { ignoreEncryption: true });
  const out = await PDFDocument.create();
  const sourcePages = src.getPages();

  for (const page of sourcePages) {
    const { width, height } = page.getSize();
    const tileW = width / cols;
    const tileH = height / rows;
    for (let row = 0; row < rows; row += 1) {
      for (let col = 0; col < cols; col += 1) {
        const left = Math.max(0, col * tileW - overlap / 2);
        const right = Math.min(width, (col + 1) * tileW + overlap / 2);
        const bottom = Math.max(0, height - (row + 1) * tileH - overlap / 2);
        const top = Math.min(height, height - row * tileH + overlap / 2);
        const embedded = await out.embedPage(page, { left, right, bottom, top });
        const outPage = out.addPage([right - left, top - bottom]);
        outPage.drawPage(embedded, { x: 0, y: 0, width: right - left, height: top - bottom });
      }
    }
  }

  const saved = await out.save();
  return {
    bytes: new Uint8Array(saved),
    sourcePages: sourcePages.length,
    pagesOut: out.getPageCount(),
    tilesPerPage: cols * rows,
  };
}

export interface StripOptions {
  keepPageSize?: boolean;
}

/**
 * Rewrite the document without its identifying metadata. Pages are copied into a
 * fresh document, which drops the original info dictionary, XMP packets and
 * per-object bookkeeping in one pass — blanking fields in place would leave both
 * the XMP copy and the producer string intact.
 */
export async function stripPdfMetadata(bytes: Uint8Array, _options: StripOptions = {}): Promise<Uint8Array> {
  const src = await PDFDocument.load(bytes, { ignoreEncryption: true });
  const out = await PDFDocument.create();
  const pages = await out.copyPages(src, src.getPageIndices());
  for (const page of pages) out.addPage(page);
  out.setTitle("");
  out.setAuthor("");
  out.setSubject("");
  out.setKeywords([]);
  out.setCreator("");
  out.setProducer("");
  const saved = await out.save();
  return new Uint8Array(saved);
}

/** Filename-safe stem, so downloads do not collide in the browser. */
export function pdfStem(name: string): string {
  const stem = name
    .replace(/\.pdf$/i, "")
    .replace(/[^\w\u4e00-\u9fa5.-]+/g, "_")
    .replace(/_+/g, "_")
    .replace(/^[-_.]+|[-_.]+$/g, "");
  return stem || "document";
}
