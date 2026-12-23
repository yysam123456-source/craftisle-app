import { describe, expect, it } from "vitest";
import { PDFDocument, StandardFonts } from "pdf-lib";
import { mergePdfs, moveItem } from "../pdf-merge";
import { parseSvgSize, planRaster } from "../svg-raster";

async function pdf(pages: number, label = "doc"): Promise<Uint8Array> {
  const doc = await PDFDocument.create();
  const font = await doc.embedFont(StandardFonts.Helvetica);
  for (let index = 0; index < pages; index += 1) {
    const page = doc.addPage([400, 400]);
    page.drawText(`${label} ${index + 1}`, { x: 20, y: 360, size: 12, font });
  }
  return new Uint8Array(await doc.save());
}

describe("merge", () => {
  it("adds up pages in the order given", async () => {
    const result = await mergePdfs([
      { name: "a.pdf", bytes: await pdf(2, "a") },
      { name: "b.pdf", bytes: await pdf(3, "b") },
    ]);
    expect(result.pages).toBe(5);
    expect(result.order).toEqual([{ name: "a.pdf", pages: 2 }, { name: "b.pdf", pages: 3 }]);
    expect(result.skipped).toEqual([]);
    const merged = await PDFDocument.load(result.bytes);
    expect(merged.getPageCount()).toBe(5);
  });

  it("keeps going when one file is unreadable", async () => {
    const result = await mergePdfs([
      { name: "good.pdf", bytes: await pdf(1) },
      { name: "broken.pdf", bytes: new TextEncoder().encode("not a pdf at all") },
    ]);
    expect(result.pages).toBe(1);
    expect(result.skipped).toHaveLength(1);
    expect(result.skipped[0].name).toBe("broken.pdf");
  });

  it("fails loudly when nothing can be read", async () => {
    await expect(
      mergePdfs([{ name: "x.pdf", bytes: new TextEncoder().encode("nope") }]),
    ).rejects.toThrow(/没有一份能读出来/);
  });

  it("refuses an empty list", async () => {
    await expect(mergePdfs([])).rejects.toThrow(/至少放一份/);
  });
});

describe("reordering", () => {
  it("moves an item up and down", () => {
    expect(moveItem(["a", "b", "c"], 2, 0)).toEqual(["c", "a", "b"]);
    expect(moveItem(["a", "b", "c"], 0, 2)).toEqual(["b", "c", "a"]);
  });

  it("ignores out-of-range and no-op moves", () => {
    const items = ["a", "b"];
    expect(moveItem(items, 0, 5)).toBe(items);
    expect(moveItem(items, 1, 1)).toBe(items);
  });
});

describe("svg sizing", () => {
  it("prefers width and height", () => {
    const size = parseSvgSize('<svg width="240" height="120"></svg>');
    expect(size).toEqual({ width: 240, height: 120, basis: "width-height" });
  });

  it("converts physical units at 96 dpi", () => {
    expect(parseSvgSize('<svg width="1in" height="2.54cm"></svg>').width).toBe(96);
    expect(parseSvgSize('<svg width="72pt" height="1in"></svg>').width).toBe(96);
  });

  it("falls back to the viewBox", () => {
    const size = parseSvgSize('<svg viewBox="0 0 32 16"></svg>');
    expect(size).toEqual({ width: 32, height: 16, basis: "viewBox" });
  });

  it("assumes a square when the file says nothing", () => {
    expect(parseSvgSize("<svg><rect/></svg>")).toEqual({ width: 1024, height: 1024, basis: "default" });
  });

  it("rejects something that is not an svg", () => {
    expect(() => parseSvgSize("<html></html>")).toThrow(/svg/i);
  });
});

describe("raster plan", () => {
  it("multiplies by the scale", () => {
    expect(planRaster({ width: 100, height: 50, basis: "width-height" }, 3)).toEqual({
      width: 300,
      height: 150,
      scale: 3,
      capped: false,
    });
  });

  it("caps total pixels and says so", () => {
    const plan = planRaster({ width: 4000, height: 4000, basis: "viewBox" }, 4);
    expect(plan.capped).toBe(true);
    expect(plan.width * plan.height).toBeLessThanOrEqual(36_000_000);
  });

  it("clamps a silly scale", () => {
    expect(planRaster({ width: 10, height: 10, basis: "default" }, 999).scale).toBe(16);
    expect(planRaster({ width: 10, height: 10, basis: "default" }, 0).scale).toBe(0.1);
  });
});
