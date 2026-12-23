import { describe, expect, it } from "vitest";
import { PDFDocument, StandardFonts } from "pdf-lib";
import { anchorPoint, annotatePdf, selectPages } from "../pdf-annotate";
import { GRAY_PRESETS, findPreset, grayscalePixels, thresholdPixels } from "../pdf-gray";

async function samplePdf(pages = 2): Promise<Uint8Array> {
  const doc = await PDFDocument.create();
  const font = await doc.embedFont(StandardFonts.Helvetica);
  for (let index = 0; index < pages; index += 1) {
    const page = doc.addPage([595.28, 841.89]);
    page.drawText(`page ${index + 1}`, { x: 40, y: 700, size: 12, font });
  }
  return new Uint8Array(await doc.save());
}

describe("page selection", () => {
  it("treats empty and all the same", () => {
    expect(selectPages("", 3)).toEqual([1, 2, 3]);
    expect(selectPages("all", 3)).toEqual([1, 2, 3]);
  });

  it("reads ranges, open ranges and last", () => {
    expect(selectPages("1-2,last", 5)).toEqual([1, 2, 5]);
    expect(selectPages("3-", 4)).toEqual([3, 4]);
    expect(selectPages("2-1", 3)).toEqual([1, 2]);
  });

  it("drops out-of-range pages instead of inventing them", () => {
    expect(selectPages("9", 3)).toEqual([]);
    expect(selectPages("2-9", 3)).toEqual([2, 3]);
  });

  it("accepts a full-width comma", () => {
    expect(selectPages("1，3", 3)).toEqual([1, 3]);
  });
});

describe("anchor math", () => {
  it("puts top-right inside the margin", () => {
    const point = anchorPoint("top-right", 600, 800, 100, 20, 30);
    expect(point).toEqual({ x: 470, y: 750, rotate: 0 });
  });

  it("centres both axes", () => {
    expect(anchorPoint("center", 600, 800, 100, 20)).toEqual({ x: 250, y: 390, rotate: 0 });
  });

  it("rotates the diagonal band", () => {
    const point = anchorPoint("diagonal", 600, 800, 100, 20);
    expect(point.rotate).toBe(45);
    expect(point.x).toBeCloseTo(108);
    expect(point.y).toBeCloseTo(336);
  });
});

describe("stamping", () => {
  it("keeps the page count and reports which pages were hit", async () => {
    const result = await annotatePdf(await samplePdf(3), {
      text: "CONFIDENTIAL",
      pages: "2",
      anchor: "diagonal",
      sizePt: 40,
      ink: 200,
      opacity: 0.3,
    });
    expect(result.total).toBe(3);
    expect(result.pagesStamped).toEqual([2]);
    const doc = await PDFDocument.load(result.bytes);
    expect(doc.getPageCount()).toBe(3);
  });

  it("clamps a silly font size instead of failing", async () => {
    const result = await annotatePdf(await samplePdf(1), {
      text: "DRAFT",
      pages: "all",
      anchor: "center",
      sizePt: 5000,
      ink: 999,
      opacity: 9,
    });
    expect(result.pagesStamped).toEqual([1]);
  });

  it("refuses empty text", async () => {
    await expect(
      annotatePdf(await samplePdf(1), { text: "  ", pages: "all", anchor: "center", sizePt: 12, ink: 0, opacity: 1 }),
    ).rejects.toThrow(/先写/);
  });

  it("names the font limit rather than failing obscurely on Chinese", async () => {
    await expect(
      annotatePdf(await samplePdf(1), { text: "机密", pages: "all", anchor: "center", sizePt: 12, ink: 0, opacity: 1 }),
    ).rejects.toThrow(/西文/);
  });
});

describe("grayscale", () => {
  it("uses luma, so red and blue do not collapse to the same grey", () => {
    // One red pixel then one blue pixel, opaque.
    const data = new Uint8ClampedArray([255, 0, 0, 255, 0, 0, 255, 255]);
    grayscalePixels(data);
    expect(data[0]).toBeCloseTo(54, 0);
    expect(data[4]).toBeCloseTo(18, 0);
    expect(data[0]).not.toBe(data[4]);
    expect(data[0]).toBe(data[1]);
  });

  it("leaves alpha alone", () => {
    const data = new Uint8ClampedArray([10, 20, 30, 128]);
    grayscalePixels(data);
    expect(data[3]).toBe(128);
  });

  it("binarises at the threshold", () => {
    const data = new Uint8ClampedArray([250, 250, 250, 255, 100, 100, 100, 255]);
    thresholdPixels(data, 200);
    expect(Array.from(data)).toEqual([255, 255, 255, 255, 0, 0, 0, 255]);
  });

  it("has presets with sane bounds and a fallback", () => {
    for (const preset of GRAY_PRESETS) {
      expect(preset.dpi).toBeGreaterThanOrEqual(72);
      expect(preset.quality).toBeGreaterThan(0);
      expect(preset.quality).toBeLessThanOrEqual(1);
    }
    expect(findPreset("nope").id).toBe("read");
  });
});
