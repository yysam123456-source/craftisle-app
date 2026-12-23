/**
 * Page-level PDF work: crop boxes, page resizing, bleed audit, owner-password
 * removal and 2-up booklet imposition.
 *
 * Everything here is built on boxes and embedded pages, which is what pdf-lib
 * actually exposes. Nothing renders, so no tool in this module claims to change
 * ink or pixels — a crop changes the visible box, a resize scales the page,
 * and the bleed audit reports numbers rather than guessing at artwork.
 */

import { PDFDocument } from "pdf-lib";

const MM = 72 / 25.4;

export interface Box {
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface MarginsMm {
  top: number;
  right: number;
  bottom: number;
  left: number;
}

export interface CropResult {
  bytes: Uint8Array;
  pages: number;
  /** Crop size of the first page, so the caller can show what was left. */
  first: { widthMm: number; heightMm: number };
}

/**
 * Crop every page by the same margins. The crop box is the visible area, so the
 * margins are taken from it rather than from the media box — a page that was
 * already cropped should shrink further, not jump back to its full sheet.
 */
export async function cropPdf(bytes: Uint8Array, margins: MarginsMm): Promise<CropResult> {
  const doc = await PDFDocument.load(bytes, { ignoreEncryption: true });
  const pages = doc.getPages();
  if (pages.length === 0) throw new Error("文档没有页面，无法裁剪。");

  const left = Math.max(0, margins.left) * MM;
  const right = Math.max(0, margins.right) * MM;
  const top = Math.max(0, margins.top) * MM;
  const bottom = Math.max(0, margins.bottom) * MM;

  for (const page of pages) {
    const box = page.getCropBox();
    const width = box.width - left - right;
    const height = box.height - top - bottom;
    if (width < 18 || height < 18) {
      throw new Error(`边距过大：页面裁剪后仅剩 ${Math.round(width / MM)} × ${Math.round(height / MM)} mm，至少要留 6 mm。`);
    }
    page.setCropBox(box.x + left, box.y + bottom, width, height);
  }

  const first = pages[0].getCropBox();
  return {
    bytes: new Uint8Array(await doc.save()),
    pages: pages.length,
    first: { widthMm: round(first.width / MM), heightMm: round(first.height / MM) },
  };
}

const TARGETS: Record<string, { width: number; height: number }> = {
  a4: { width: 595.28, height: 841.89 },
  letter: { width: 612, height: 792 },
  a3: { width: 841.89, height: 1190.55 },
};

export type PageTarget = keyof typeof TARGETS;
export type FitMode = "fit" | "fill";

export interface ResizeResult {
  bytes: Uint8Array;
  pages: number;
  target: string;
  mode: FitMode;
  scaledUp: boolean;
}

/**
 * Put every page on a standard sheet. `fit` keeps the aspect ratio and may
 * leave margins; `fill` stretches, which distorts — offered because forms and
 * drawings sometimes want the page rectangle and nothing else.
 */
export async function resizePdfPages(
  bytes: Uint8Array,
  options: { target: PageTarget; mode?: FitMode; landscape?: boolean },
): Promise<ResizeResult> {
  const dims = TARGETS[options.target];
  if (!dims) throw new Error("未知的目标纸张。");
  const sheet = options.landscape
    ? { width: dims.height, height: dims.width }
    : { width: dims.width, height: dims.height };
  const mode = options.mode ?? "fit";

  const src = await PDFDocument.load(bytes, { ignoreEncryption: true });
  if (src.getPageCount() === 0) throw new Error("文档没有页面。");
  const out = await PDFDocument.create();

  let scaledUp = false;
  for (const page of src.getPages()) {
    const { width, height } = page.getSize();
    const embedded = await out.embedPage(page);
    const outPage = out.addPage([sheet.width, sheet.height]);
    const scaleX = sheet.width / width;
    const scaleY = sheet.height / height;
    let drawWidth: number;
    let drawHeight: number;
    if (mode === "fill") {
      drawWidth = sheet.width;
      drawHeight = sheet.height;
    } else {
      const scale = Math.min(scaleX, scaleY);
      drawWidth = width * scale;
      drawHeight = height * scale;
    }
    if (drawWidth > width + 0.5 || drawHeight > height + 0.5) scaledUp = true;
    outPage.drawPage(embedded, {
      x: (sheet.width - drawWidth) / 2,
      y: (sheet.height - drawHeight) / 2,
      width: drawWidth,
      height: drawHeight,
    });
  }

  return {
    bytes: new Uint8Array(await out.save()),
    pages: out.getPageCount(),
    target: options.landscape ? `${options.target} 横向` : options.target,
    mode,
    scaledUp,
  };
}

export interface BleedSide {
  top: number;
  right: number;
  bottom: number;
  left: number;
}

export interface BleedPageReport {
  index: number;
  mediaMm: { width: number; height: number };
  trimMm: { width: number; height: number };
  /** Trim → bleed box. Declared bleed, which may be absent in the file. */
  bleedMm: BleedSide;
  /** Trim → media box. The largest extent the artwork could physically reach. */
  roomMm: BleedSide;
  trimDeclared: boolean;
  ok: boolean;
  issues: string[];
}

export interface BleedReport {
  pages: BleedPageReport[];
  requiredMm: number;
  failing: number;
  /** True when neither a TrimBox nor extra room beyond the crop box exists. */
  noBleedAtAll: boolean;
}

/**
 * Report the bleed each page actually has. A printer needs artwork to run past
 * the trim line; a file whose trim box equals its media box has no bleed at all,
 * which is the commonest cause of a white sliver after trimming.
 */
export async function analyzeBleed(bytes: Uint8Array, requiredMm = 3): Promise<BleedReport> {
  const doc = await PDFDocument.load(bytes, { ignoreEncryption: true });
  const pages: BleedPageReport[] = [];

  for (const [i, page] of doc.getPages().entries()) {
    const media = page.getMediaBox();
    const trim = page.getTrimBox();
    const bleed = page.getBleedBox();
    // pdf-lib defaults these boxes to the crop box when the file has none, so a
    // box identical to the media box means "not declared".
    const trimDeclared = !sameBox(trim, media);
    const bleedBox = bleed;

    // Positive means "extends this far beyond the trim line", which is the way a
    // printer states bleed; a negative number means the box cuts inside the trim.
    const bleedMm: BleedSide = {
      top: round((bleedBox.y + bleedBox.height - (trim.y + trim.height)) / MM),
      right: round((bleedBox.x + bleedBox.width - (trim.x + trim.width)) / MM),
      bottom: round((trim.y - bleedBox.y) / MM),
      left: round((trim.x - bleedBox.x) / MM),
    };
    const roomMm: BleedSide = {
      top: round((media.y + media.height - (trim.y + trim.height)) / MM),
      right: round((media.x + media.width - (trim.x + trim.width)) / MM),
      bottom: round((trim.y - media.y) / MM),
      left: round((trim.x - media.x) / MM),
    };

    const issues: string[] = [];
    if (!trimDeclared) issues.push("文件没有声明 TrimBox，无法确认裁切线与出血区。");
    for (const side of ["top", "right", "bottom", "left"] as const) {
      const available = Math.max(bleedMm[side], roomMm[side]);
      if (available < requiredMm) {
        issues.push(`${side} 侧可用出血 ${available} mm，低于要求的 ${requiredMm} mm。`);
      }
    }

    pages.push({
      index: i + 1,
      mediaMm: { width: round(media.width / MM), height: round(media.height / MM) },
      trimMm: { width: round(trim.width / MM), height: round(trim.height / MM) },
      bleedMm,
      roomMm,
      trimDeclared,
      ok: issues.length === 0,
      issues,
    });
  }

  const failing = pages.filter((page) => !page.ok).length;
  return {
    pages,
    requiredMm,
    failing,
    noBleedAtAll: pages.every((page) => !page.trimDeclared),
  };
}

export interface UnlockResult {
  bytes: Uint8Array;
  wasRestricted: boolean;
  pages: number;
}

/**
 * Save the document without its encryption dictionary.
 *
 * This is honest about its scope: it works when the file opens without asking
 * for a password, which is the owner-password-only case — printing or copying
 * is blocked by flags, not by a secret. A file that demands a user password
 * cannot be opened here at all, and the error says so.
 */
export async function removeOwnerPassword(bytes: Uint8Array): Promise<UnlockResult> {
  let doc: PDFDocument;
  let wasRestricted = false;
  try {
    doc = await PDFDocument.load(bytes);
  } catch (error) {
    const message = (error as Error).message ?? "";
    if (!/encrypt/i.test(message)) throw new Error(`无法解析该 PDF：${message}`);
    wasRestricted = true;
    try {
      doc = await PDFDocument.load(bytes, { ignoreEncryption: true });
    } catch {
      throw new Error("该文件设置了打开密码（用户密码），没有密码无法解密；本工具只能解除「仅限制权限」的加密。");
    }
  }

  if (doc.getPageCount() === 0) throw new Error("文档没有页面。");
  const saved = await doc.save({ useObjectStreams: false });
  return { bytes: new Uint8Array(saved), wasRestricted, pages: doc.getPageCount() };
}

export interface BookletResult {
  bytes: Uint8Array;
  sheets: number;
  sourcePages: number;
  paddedPages: number;
  /** Imposition order actually used, one entry per printed side. */
  order: number[][];
  sheetMm: { width: number; height: number };
}

/**
 * Impose a saddle-stitch booklet: two pages per side, folded once.
 *
 * The order pairs the outside edges together — last with first — so the sheet
 * that ends up in the middle of the stack carries the middle of the document.
 * Pages are padded to a multiple of four with blanks, because a booklet cannot
 * fold otherwise.
 */
export async function bookletImpose(bytes: Uint8Array): Promise<BookletResult> {
  const src = await PDFDocument.load(bytes, { ignoreEncryption: true });
  const sourcePages = src.getPageCount();
  if (sourcePages === 0) throw new Error("文档没有页面。");
  if (sourcePages > 200) throw new Error("超过 200 页的文档请先拆分：一次拼版超过 50 张纸容易在打印时卡纸。");

  const padded = Math.ceil(sourcePages / 4) * 4;
  const sheetCount = padded / 2;

  // Landscape sheet sized from the largest page, so nothing is scaled down.
  const pageBoxes = src.getPages().map((page) => page.getSize());
  const halfWidth = Math.max(...pageBoxes.map((box) => Math.min(box.width, box.height)));
  const halfHeight = Math.max(...pageBoxes.map((box) => Math.max(box.width, box.height)));
  const sheet = { width: halfWidth * 2, height: halfHeight };

  const out = await PDFDocument.create();
  const order: number[][] = [];
  const embedded: (Awaited<ReturnType<typeof out.embedPage>> | null)[] = [];

  for (const page of src.getPages()) embedded.push(await out.embedPage(page));

  for (let sheetIndex = 0; sheetIndex < sheetCount; sheetIndex += 1) {
    const front = [padded - 1 - sheetIndex * 2, sheetIndex * 2];
    const back = [sheetIndex * 2 + 1, padded - 2 - sheetIndex * 2];
    order.push(front, back);
    for (const pair of [front, back]) {
      const outPage = out.addPage([sheet.width, sheet.height]);
      pair.forEach((pageIndex, slot) => {
        if (pageIndex >= sourcePages) return; // blank padding page
        const page = src.getPages()[pageIndex];
        const { width, height } = page.getSize();
        const scale = Math.min(halfWidth / width, halfHeight / height);
        const drawWidth = width * scale;
        const drawHeight = height * scale;
        const slotX = slot === 0 ? 0 : halfWidth;
        outPage.drawPage(embedded[pageIndex]!, {
          x: slotX + (halfWidth - drawWidth) / 2,
          y: (halfHeight - drawHeight) / 2,
          width: drawWidth,
          height: drawHeight,
        });
      });
    }
  }

  return {
    bytes: new Uint8Array(await out.save()),
    sheets: sheetCount,
    sourcePages,
    paddedPages: padded,
    order,
    sheetMm: { width: round(sheet.width / MM), height: round(sheet.height / MM) },
  };
}

function sameBox(a: Box, b: Box): boolean {
  return Math.abs(a.x - b.x) < 0.5 && Math.abs(a.y - b.y) < 0.5 && Math.abs(a.width - b.width) < 0.5 && Math.abs(a.height - b.height) < 0.5;
}

function round(value: number): number {
  return Math.round(value * 10) / 10;
}
