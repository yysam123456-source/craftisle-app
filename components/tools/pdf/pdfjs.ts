"use client";

/**
 * One pdf.js loader for the PDF text and page tools.
 *
 * Bespoke types again, on purpose: importing the full pdfjs type surface for a
 * dynamic import pulls the whole package into the type graph and slows every
 * build for five methods.
 *
 * The worker comes from `public/workers/pdf.worker.min.mjs` — the modern build
 * matching `build/pdf.mjs`. Mixing legacy and modern pairs throws inside the
 * render step and the error looks like a password problem, so both halves are
 * pinned to the same package version here.
 */

export interface PdfTextItem {
  str: string;
  transform: number[];
  width: number;
  height: number;
}

export interface PdfPageProxy {
  getViewport(options: { scale: number }): { width: number; height: number };
  render(options: {
    canvasContext: CanvasRenderingContext2D;
    viewport: { width: number; height: number };
  }): { promise: Promise<void>; cancel(): void };
  getTextContent(): Promise<{ items: PdfTextItem[] }>;
  cleanup(): void;
}

export interface PdfDocumentProxy {
  numPages: number;
  getPage(pageNumber: number): Promise<PdfPageProxy>;
  destroy(): Promise<void>;
}

interface PdfjsModule {
  getDocument(options: { data: Uint8Array; isEvalSupported?: boolean }): { promise: Promise<PdfDocumentProxy> };
  GlobalWorkerOptions: { workerSrc: string };
}

let pdfjsPromise: Promise<PdfjsModule> | null = null;

export async function loadPdfjs(): Promise<PdfjsModule> {
  if (!pdfjsPromise) {
    pdfjsPromise = import("pdfjs-dist/build/pdf.mjs").then((mod: unknown) => {
      const candidate = mod as { default?: unknown };
      const pdfjs = (
        typeof candidate.default === "object" || typeof candidate.default === "function" ? candidate.default : mod
      ) as PdfjsModule;
      pdfjs.GlobalWorkerOptions.workerSrc = "/workers/pdf.worker.min.mjs";
      return pdfjs;
    });
  }
  return pdfjsPromise;
}

export async function openPdf(bytes: Uint8Array): Promise<PdfDocumentProxy> {
  const pdfjs = await loadPdfjs();
  try {
    return await pdfjs.getDocument({ data: bytes }).promise;
  } catch (error) {
    const name = (error as { name?: string }).name ?? "";
    if (name === "PasswordException") {
      throw new Error("这个 PDF 需要打开密码，浏览器里无法解析。请先用密码在阅读器里另存为无密码副本。");
    }
    throw new Error(`无法解析该 PDF：${(error as Error).message}`);
  }
}

/** Render one page into a canvas at the planned size. */
export async function renderPageToCanvas(
  doc: PdfDocumentProxy,
  pageNumber: number,
  scale: number,
  canvas: HTMLCanvasElement,
): Promise<void> {
  const page = await doc.getPage(pageNumber);
  const viewport = page.getViewport({ scale });
  canvas.width = Math.max(1, Math.floor(viewport.width));
  canvas.height = Math.max(1, Math.floor(viewport.height));
  const context = canvas.getContext("2d");
  if (!context) throw new Error("这台设备的浏览器没有可用的 2D 画布。");
  context.fillStyle = "#ffffff";
  context.fillRect(0, 0, canvas.width, canvas.height);
  await page.render({ canvasContext: context, viewport }).promise;
  page.cleanup();
}
