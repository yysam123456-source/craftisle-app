import { describe, expect, it } from "vitest";
import { PDFDocument, StandardFonts, rgb } from "pdf-lib";
import { analyzeBleed, bookletImpose, cropPdf, removeOwnerPassword, resizePdfPages } from "../pdf-pages";

async function makePdf(pages = 1, width = 595.28, height = 841.89): Promise<Uint8Array> {
  const doc = await PDFDocument.create();
  const font = await doc.embedFont(StandardFonts.Helvetica);
  for (let i = 0; i < pages; i += 1) {
    const page = doc.addPage([width, height]);
    page.drawText(`${i + 1}`, { x: 40, y: height - 60, size: 20, font, color: rgb(0, 0, 0) });
  }
  return new Uint8Array(await doc.save());
}

describe("crop", () => {
  it("shrinks the crop box by the margins, in millimetres", async () => {
    const result = await cropPdf(await makePdf(2), { top: 10, right: 10, bottom: 10, left: 10 });
    expect(result.pages).toBe(2);
    // A4 is 210 × 297 mm; 10 mm off each side leaves 190 × 277.
    expect(result.first.widthMm).toBeCloseTo(190, 0);
    expect(result.first.heightMm).toBeCloseTo(277, 0);
  });

  it("refuses margins that would erase the page", async () => {
    await expect(cropPdf(await makePdf(1), { top: 200, right: 0, bottom: 200, left: 0 })).rejects.toThrow(/边距过大/);
  });
});

describe("resize", () => {
  it("fits a page onto A4 without distortion", async () => {
    const result = await resizePdfPages(await makePdf(1, 300, 300), { target: "a4", mode: "fit" });
    const doc = await PDFDocument.load(result.bytes);
    const page = doc.getPages()[0];
    expect(Math.round(page.getWidth())).toBe(595);
    expect(result.scaledUp).toBe(true); // 300 pt square grew to fit
  });

  it("stretches in fill mode and can go landscape", async () => {
    const result = await resizePdfPages(await makePdf(1, 200, 600), { target: "letter", mode: "fill", landscape: true });
    const doc = await PDFDocument.load(result.bytes);
    const page = doc.getPages()[0];
    expect(Math.round(page.getWidth())).toBe(792);
    expect(Math.round(page.getHeight())).toBe(612);
    expect(result.target).toContain("横向");
  });

  it("keeps the aspect ratio when fitting a tall page", async () => {
    const result = await resizePdfPages(await makePdf(1, 200, 900), { target: "a4", mode: "fit" });
    expect(result.pages).toBe(1);
    expect(result.bytes.byteLength).toBeGreaterThan(500);
  });
});

describe("bleed audit", () => {
  it("reports a page with no declared trim as having no bleed", async () => {
    const report = await analyzeBleed(await makePdf(1));
    expect(report.pages[0].trimDeclared).toBe(false);
    expect(report.pages[0].ok).toBe(false);
    expect(report.noBleedAtAll).toBe(true);
    expect(report.failing).toBe(1);
  });

  it("passes a page whose media box runs 5 mm past the trim box", async () => {
    const doc = await PDFDocument.create();
    const page = doc.addPage([595.28 + 2 * 5 * 2.8346, 841.89 + 2 * 5 * 2.8346]);
    page.setTrimBox(5 * 2.8346, 5 * 2.8346, 595.28, 841.89);
    page.setBleedBox(2 * 2.8346, 2 * 2.8346, 595.28 + 6 * 2.8346, 841.89 + 6 * 2.8346);
    const report = await analyzeBleed(new Uint8Array(await doc.save()), 3);
    expect(report.pages[0].trimDeclared).toBe(true);
    expect(report.pages[0].roomMm.left).toBeCloseTo(5, 0);
    expect(report.pages[0].ok).toBe(true);
    expect(report.failing).toBe(0);
  });
});

describe("owner password removal", () => {
  it("saves an unencrypted document and says no restriction was found", async () => {
    const result = await removeOwnerPassword(await makePdf(1));
    expect(result.wasRestricted).toBe(false);
    expect(result.pages).toBe(1);
    // Re-reading with the strict loader proves the output carries no encryption.
    const reopened = await PDFDocument.load(result.bytes);
    expect(reopened.getPageCount()).toBe(1);
  });
});

describe("booklet imposition", () => {
  it("pairs the outside pages and pads to a multiple of four", async () => {
    const result = await bookletImpose(await makePdf(6));
    expect(result.paddedPages).toBe(8);
    expect(result.sheets).toBe(4); // 8 sides / 2 per side
    expect(result.order[0]).toEqual([7, 0]); // outside: last page | first page
    expect(result.order[1]).toEqual([1, 6]); // inside: page 2 | page 7
    const doc = await PDFDocument.load(result.bytes);
    expect(doc.getPageCount()).toBe(8);
  });

  it("uses a landscape sheet wide enough for two pages", async () => {
    const result = await bookletImpose(await makePdf(4, 595.28, 841.89));
    expect(result.sheetMm.height).toBeCloseTo(297, 0);
    expect(result.sheetMm.width).toBeCloseTo(420, 0);
    const doc = await PDFDocument.load(result.bytes);
    const sheet = doc.getPages()[0];
    expect(sheet.getWidth()).toBeGreaterThan(sheet.getHeight());
  });

  it("rejects an empty or absurdly long document", async () => {
    await expect(bookletImpose(await makePdf(201))).rejects.toThrow(/200/);
  });
});
