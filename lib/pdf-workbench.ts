/**
 * PDF Workbench core — page operations, merge, Bates numbering, signature stamp
 * and TRUE redaction, executed entirely in the browser.
 *
 * Loaded lazily: pdf-lib and pdfjs-dist are only fetched when a user opens the
 * workbench and loads a file. Other tool pages never pay for this bundle.
 *
 * 🔴 Honest boundary on redaction:
 *   Drawing a black rectangle over text is NOT redaction — the text is still
 *   extractable underneath. This library implements true redaction by
 *   rasterizing the affected page (render → paint black boxes → JPEG), then
 *   rebuilding the PDF so the text objects no longer exist. `verifyRedaction`
 *   re-extracts text with pdf.js and fails if any text survives.
 *   Tradeoff: redacted pages become images (no selectable text, larger file).
 *
 * 🔴 Worker: pdf.js must use the local same-version worker at
 *   /workers/pdf.worker.min.mjs (modern build/pdf.mjs pairing). See
 *   components/convert/PdfConvertTool.tsx for the incident that caused this.
 */

import type { PDFDocument } from "pdf-lib";

let pdfLibPromise: Promise<typeof import("pdf-lib")> | null = null;
async function getPdfLib() {
  if (!pdfLibPromise) pdfLibPromise = import("pdf-lib");
  return pdfLibPromise;
}

// --- Minimal pdf.js type surface (avoid pulling full types for a dynamic import) ---
export interface PdfjsTextItem {
  str?: string;
  /**
   * pdf.js text-item geometry. Optional because the minimal type surface here
   * used to only declare `str`; layout heuristics (PDF table extraction and
   * PDF→Markdown) need x/y and font size. Type-only widening — no runtime
   * change, pdf.js has always returned these fields.
   */
  transform?: number[];
  width?: number;
  height?: number;
  hasEOL?: boolean;
}
export interface PdfjsPageLike {
  getViewport(opts: { scale: number }): { width: number; height: number };
  render(opts: {
    canvasContext: CanvasRenderingContext2D;
    viewport: { width: number; height: number };
  }): { promise: Promise<void> };
  getTextContent(): Promise<{ items: PdfjsTextItem[] }>;
}
export interface PdfjsDocLike {
  numPages: number;
  getPage(n: number): Promise<PdfjsPageLike>;
  destroy?(): Promise<void>;
}
export interface PdfjsModule {
  getDocument(opts: { data: ArrayBuffer }): { promise: Promise<PdfjsDocLike> };
  GlobalWorkerOptions: { workerSrc: string };
}

let pdfjsPromise: Promise<PdfjsModule> | null = null;
/** Load pdf.js with the local worker configured exactly once. */
export async function loadPdfjs(): Promise<PdfjsModule> {
  if (!pdfjsPromise) {
    pdfjsPromise = import("pdfjs-dist/build/pdf.mjs").then((mod: unknown) => {
      const candidate = mod as { default?: unknown };
      const pdfjs = (
        typeof candidate.default === "object" || typeof candidate.default === "function"
          ? candidate.default
          : mod
      ) as PdfjsModule;
      pdfjs.GlobalWorkerOptions.workerSrc = "/workers/pdf.worker.min.mjs";
      return pdfjs;
    });
  }
  return pdfjsPromise;
}

export interface PageInfo {
  index: number; // 0-based
  width: number; // points
  height: number; // points
  rotation: number; // degrees
  label: string; // 1-based display
}

/** Load a PDF. Password-protected files get an explicit, accurate error. */
export async function loadPdf(data: ArrayBuffer | Uint8Array): Promise<PDFDocument> {
  const { PDFDocument: PDF } = await getPdfLib();
  const bytes = data instanceof Uint8Array ? data : new Uint8Array(data);
  try {
    return await PDF.load(bytes, { ignoreEncryption: true });
  } catch (e) {
    const err = e as { message?: string };
    if (/encrypt|password/i.test(err?.message || "")) {
      throw new Error("This PDF is password-protected. Remove the password first, then try again.");
    }
    throw new Error(`Could not read this PDF: ${err?.message || "unknown error"}`);
  }
}

export function pageInfo(doc: PDFDocument): PageInfo[] {
  return doc.getPageIndices().map((i) => {
    const p = doc.getPage(i);
    return {
      index: i,
      width: Math.round(p.getWidth()),
      height: Math.round(p.getHeight()),
      rotation: p.getRotation().angle,
      label: String(i + 1),
    };
  });
}

export async function savePdf(doc: PDFDocument): Promise<Uint8Array> {
  return doc.save({ useObjectStreams: true });
}

export function toBlob(bytes: Uint8Array): Blob {
  return new Blob([bytes as BlobPart], { type: "application/pdf" });
}

export function downloadPdf(bytes: Uint8Array, filename: string): void {
  const url = URL.createObjectURL(toBlob(bytes));
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

// ---------------------------------------------------------------------------
// Single-step page operations. Each call reloads the doc, so indices always
// refer to the CURRENT page order shown in the UI (no stale-index bugs).
// ---------------------------------------------------------------------------

export type PageOp =
  | { type: "delete"; indices: number[] }
  | { type: "rotate"; indices: number[]; by: 90 | 180 | 270 }
  | { type: "reorder"; order: number[] }
  | { type: "extract"; indices: number[] };

export async function applyPageOp(data: Uint8Array, op: PageOp): Promise<Uint8Array> {
  const doc = await loadPdf(data);
  const total = doc.getPageCount();
  const inRange = (i: number) => Number.isInteger(i) && i >= 0 && i < total;

  if (op.type === "rotate") {
    const { degrees } = await getPdfLib();
    for (const i of [...new Set(op.indices)].filter(inRange)) {
      const page = doc.getPage(i);
      page.setRotation(degrees((page.getRotation().angle + op.by) % 360));
    }
    return savePdf(doc);
  }

  if (op.type === "delete") {
    // Descending order keeps earlier indices valid while removing.
    for (const i of [...new Set(op.indices)].filter(inRange).sort((a, b) => b - a)) {
      doc.removePage(i);
    }
    return savePdf(doc);
  }

  // reorder / extract: rebuild in the requested order via copyPages
  const order = op.type === "reorder" ? op.order : op.indices;
  if (!order.length || order.length !== new Set(order).size || !order.every(inRange)) {
    throw new Error("Invalid page order — every page must appear exactly once.");
  }
  const { PDFDocument: PDF } = await getPdfLib();
  const out = await PDF.create();
  const copied = await out.copyPages(doc, order);
  copied.forEach((p) => out.addPage(p));
  return savePdf(out);
}

/** Merge several PDFs into one, preserving file order then page order. */
export async function mergePdfs(inputs: { bytes: Uint8Array; name: string }[]): Promise<Uint8Array> {
  const { PDFDocument: PDF } = await getPdfLib();
  const out = await PDF.create();
  for (const input of inputs) {
    const src = await PDF.load(input.bytes, { ignoreEncryption: true });
    const copied = await out.copyPages(src, src.getPageIndices());
    copied.forEach((p) => out.addPage(p));
  }
  return savePdf(out);
}

// ---------------------------------------------------------------------------
// Bates numbering
// ---------------------------------------------------------------------------

export type BatesPosition = "bottom-left" | "bottom-right" | "top-left" | "top-right";
export interface BatesOptions {
  prefix: string;
  start: number;
  digits: number;
  position: BatesPosition;
  fontSize: number;
  margin: number;
}

export async function addBates(data: Uint8Array, opts: BatesOptions): Promise<Uint8Array> {
  const { StandardFonts, rgb } = await getPdfLib();
  const doc = await loadPdf(data);
  const font = await doc.embedFont(StandardFonts.Helvetica);
  const digits = Math.max(1, Math.min(10, opts.digits || 5));
  const size = Math.max(6, Math.min(24, opts.fontSize || 10));
  const margin = Math.max(0, opts.margin || 24);

  doc.getPages().forEach((page, i) => {
    const label = `${opts.prefix || ""}${String(opts.start + i).padStart(digits, "0")}`;
    const textWidth = font.widthOfTextAtSize(label, size);
    const w = page.getWidth();
    const h = page.getHeight();
    const x = opts.position.includes("right") ? w - textWidth - margin : margin;
    const y = opts.position.includes("top") ? h - margin - size : margin;
    page.drawText(label, { x, y, size, font, color: rgb(0.1, 0.1, 0.1) });
  });
  return savePdf(doc);
}

// ---------------------------------------------------------------------------
// Signature / image stamp
// ---------------------------------------------------------------------------

export interface StampOptions {
  pageIndex: number;
  imageBytes: ArrayBuffer;
  isPng: boolean;
  x: number;
  y: number;
  width: number;
  height: number;
}

export async function stampImage(data: Uint8Array, opts: StampOptions): Promise<Uint8Array> {
  const doc = await loadPdf(data);
  const page = doc.getPage(opts.pageIndex);
  const img = opts.isPng
    ? await doc.embedPng(opts.imageBytes)
    : await doc.embedJpg(opts.imageBytes);
  page.drawImage(img, { x: opts.x, y: opts.y, width: opts.width, height: opts.height });
  return savePdf(doc);
}

// ---------------------------------------------------------------------------
// AcroForm fields — read and fill
// ---------------------------------------------------------------------------

export type FormFieldKind = "text" | "checkbox" | "dropdown" | "radio" | "optionlist" | "button" | "unknown";

export interface FormField {
  name: string;
  kind: FormFieldKind;
  value: string; // text value, "true"/"false" for checkbox, selected option otherwise
  options?: string[]; // for dropdown / radio / optionlist
  multiline?: boolean;
  readOnly?: boolean;
}

/** Enumerate AcroForm fields. Returns [] for documents without a form. */
export async function readFormFields(data: Uint8Array): Promise<FormField[]> {
  const doc = await loadPdf(data);
  const form = doc.getForm();
  const { PDFTextField, PDFCheckBox, PDFDropdown, PDFRadioGroup, PDFOptionList, PDFButton } = await getPdfLib();
  const out: FormField[] = [];

  for (const field of form.getFields()) {
    const name = field.getName();
    const base = {
      name,
      readOnly: field.isReadOnly?.() ?? false,
    };
    if (field instanceof PDFTextField) {
      out.push({ ...base, kind: "text", value: field.getText() || "", multiline: field.isMultiline() });
    } else if (field instanceof PDFCheckBox) {
      out.push({ ...base, kind: "checkbox", value: field.isChecked() ? "true" : "false" });
    } else if (field instanceof PDFDropdown) {
      out.push({ ...base, kind: "dropdown", value: field.getSelected()[0] || "", options: field.getOptions() });
    } else if (field instanceof PDFRadioGroup) {
      out.push({ ...base, kind: "radio", value: field.getSelected() || "", options: field.getOptions() });
    } else if (field instanceof PDFOptionList) {
      out.push({ ...base, kind: "optionlist", value: field.getSelected()[0] || "", options: field.getOptions() });
    } else if (field instanceof PDFButton) {
      out.push({ ...base, kind: "button", value: "" });
    } else {
      out.push({ ...base, kind: "unknown", value: "" });
    }
  }
  return out;
}

export interface FillOptions {
  /** Flatten the form after filling so values cannot be edited further. */
  flatten: boolean;
}

/**
 * Fill AcroForm fields by name.
 *
 * A single bad value must not lose the user's other inputs, so each field is
 * applied defensively and failures are reported per-field instead of throwing.
 */
export async function fillForm(
  data: Uint8Array,
  values: Record<string, string>,
  opts: FillOptions,
): Promise<{ bytes: Uint8Array; skipped: { name: string; reason: string }[] }> {
  const doc = await loadPdf(data);
  const form = doc.getForm();
  const { PDFTextField, PDFCheckBox, PDFDropdown, PDFRadioGroup, PDFOptionList } = await getPdfLib();
  const skipped: { name: string; reason: string }[] = [];

  for (const field of form.getFields()) {
    const name = field.getName();
    if (!(name in values)) continue;
    const value = values[name];
    try {
      if (field instanceof PDFTextField) {
        field.setText(value || undefined);
      } else if (field instanceof PDFCheckBox) {
        if (value === "true") field.check();
        else field.uncheck();
      } else if (field instanceof PDFDropdown) {
        if (value) field.select(value);
      } else if (field instanceof PDFRadioGroup) {
        if (value) field.select(value);
      } else if (field instanceof PDFOptionList) {
        if (value) field.select(value);
      }
    } catch (e) {
      skipped.push({ name, reason: (e as Error)?.message || "value rejected" });
    }
  }

  if (opts.flatten) {
    try {
      form.flatten();
    } catch (e) {
      skipped.push({ name: "(flatten)", reason: (e as Error)?.message || "flatten failed" });
    }
  }
  return { bytes: await savePdf(doc), skipped };
}


// ---------------------------------------------------------------------------
// TRUE redaction — rasterize affected pages, then verify text is gone.
// ---------------------------------------------------------------------------

/** A redacted page already painted with black boxes and exported as JPEG. */
export interface RasterPage {
  index: number; // 0-based page index in the original document
  jpegBytes: Uint8Array;
  width: number; // PDF page width in points (viewport.width / scale)
  height: number; // PDF page height in points
}

/**
 * Rebuild a PDF: redacted pages become image-only, all other pages are copied
 * unchanged. Page order is preserved.
 */
export async function buildRedactedPdf(
  original: Uint8Array,
  rasterPages: RasterPage[],
): Promise<Uint8Array> {
  if (!rasterPages.length) return original;
  const doc = await loadPdf(original);
  const { PDFDocument: PDF } = await getPdfLib();
  const out = await PDF.create();
  const rasterByIndex = new Map(rasterPages.map((p) => [p.index, p]));

  for (const pageIndex of doc.getPageIndices()) {
    const raster = rasterByIndex.get(pageIndex);
    if (raster) {
      const img = await out.embedJpg(raster.jpegBytes);
      const page = out.addPage([raster.width, raster.height]);
      page.drawImage(img, { x: 0, y: 0, width: raster.width, height: raster.height });
    } else {
      const [copied] = await out.copyPages(doc, [pageIndex]);
      out.addPage(copied);
    }
  }
  return savePdf(out);
}

/** Per-page extracted text, used to PROVE redaction removed the text objects. */
export async function pageTexts(bytes: Uint8Array): Promise<string[]> {
  const pdfjs = await loadPdfjs();
  const buffer = bytes.slice().buffer as ArrayBuffer;
  const doc = await pdfjs.getDocument({ data: buffer }).promise;
  const texts: string[] = [];
  for (let i = 1; i <= doc.numPages; i += 1) {
    const page = await doc.getPage(i);
    const content = await page.getTextContent();
    texts.push(content.items.map((item) => item.str || "").join(" "));
  }
  await doc.destroy?.();
  return texts;
}

export interface RedactionCheck {
  ok: boolean;
  survivors: number[]; // 0-based page indices where text survived
  texts: string[];
}

/**
 * Re-extract every page and assert the redacted pages contain no text.
 * Returns concrete evidence instead of a bare boolean so the UI can explain
 * exactly which page failed.
 */
export async function verifyRedaction(
  bytes: Uint8Array,
  redactedIndices: number[],
): Promise<RedactionCheck> {
  const texts = await pageTexts(bytes);
  const survivors = redactedIndices.filter((i) => (texts[i] || "").trim().length > 0);
  return { ok: survivors.length === 0, survivors, texts };
}
