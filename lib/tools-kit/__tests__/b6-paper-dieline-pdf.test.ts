import { describe, expect, it } from "vitest";
import { PDFDocument, StandardFonts, rgb } from "pdf-lib";
import { PAPER_SIZES, graphPaperSvg, linedPaperSvg, printerTestPageSvg } from "../paper";
import { tuckEndDieline } from "../dieline";
import { formatPdfInfo, inspectPdf, namePageSize, pdfStem, stripPdfMetadata, tilePdf } from "../pdf-ops";

async function samplePdf(pages = 2, width = 595.28, height = 841.89): Promise<Uint8Array> {
  const doc = await PDFDocument.create();
  const font = await doc.embedFont(StandardFonts.Helvetica);
  doc.setTitle("Quarterly report");
  doc.setAuthor("Craftisle");
  doc.setProducer("unit test");
  for (let i = 0; i < pages; i += 1) {
    const page = doc.addPage([width, height]);
    page.drawText(`page ${i + 1}`, { x: 40, y: height - 60, size: 18, font, color: rgb(0, 0, 0) });
  }
  return new Uint8Array(await doc.save());
}

describe("paper generators", () => {
  it("graph paper uses the page size and an exact pitch", () => {
    const svg = graphPaperSvg({ size: "a4", margin: 28, pitchMm: 5, majorEvery: 4, style: "lines" });
    expect(svg).toContain(`width="${PAPER_SIZES.a4.width}"`);
    // 5 mm at 72 dpi = 14.17 pt; the first line sits at the margin.
    expect(svg).toContain('<line x1="28.00"');
    expect((svg.match(/<line /g) ?? []).length).toBeGreaterThan(40);
  });

  it("dot and isometric styles produce dots and diagonals", () => {
    const dots = graphPaperSvg({ size: "a5", margin: 20, pitchMm: 5, majorEvery: 0, style: "dots" });
    expect((dots.match(/<circle /g) ?? []).length).toBeGreaterThan(100);
    const iso = graphPaperSvg({ size: "a4", margin: 20, pitchMm: 8, majorEvery: 0, style: "isometric" });
    expect(iso).toContain("<line ");
  });

  it("lined paper rules at the requested spacing and can add a margin", () => {
    const svg = linedPaperSvg({ size: "a4", margin: 40, lineMm: 8, ruleMarginMm: 25, midline: true });
    const horizontal = (svg.match(/stroke="#b6c2cf"/g) ?? []).length;
    // 761 pt of usable height / 22.7 pt per line ≈ 33 rules.
    expect(horizontal).toBeGreaterThan(30);
    expect(svg).toContain("#f0a3a3");
    expect(svg).toContain("stroke-dasharray");
  });

  it("throws when the spacing cannot fit the page", () => {
    expect(() => linedPaperSvg({ size: "a5", margin: 300, lineMm: 40, ruleMarginMm: 0, midline: false })).toThrow(/spacing/);
  });

  it("test page carries colour bars, a step wedge and crosshairs", () => {
    const svg = printerTestPageSvg("letter");
    expect(svg).toContain("#00a0e9");
    expect(svg).toContain("rgb(255,255,255)");
    expect(svg).toContain("rgb(0,0,0)");
    expect((svg.match(/<circle /g) ?? []).length).toBe(1); // the alignment circle; the background is a rect
    expect(svg).toContain("6 pt");
  });
});

describe("box dieline", () => {
  it("builds six panels and reports the flat sheet size", () => {
    const result = tuckEndDieline({ length: 200, width: 150, height: 80 });
    expect(result.panels).toHaveLength(6);
    expect(result.summary).toContain("200 × 150 × 80 mm");
    // Two lengths plus two widths, plus the 12 mm glue tab.
    expect(Math.round(result.sheet.width)).toBe(200 * 2 + 150 * 2 + 12);
    // Lid + tuck + body + base + tuck.
    expect(Math.round(result.sheet.height)).toBe(150 + 150 + 80 + 150 + 150);
  });

  it("scales the tuck flap with the box, not with a template", () => {
    const small = tuckEndDieline({ length: 60, width: 40, height: 20 });
    const large = tuckEndDieline({ length: 300, width: 260, height: 120 });
    const tuckOf = (svg: string) => svg.length;
    expect(tuckOf(small.svg)).toBeGreaterThan(200);
    expect(large.summary).toContain("插舌 20 mm"); // capped at 20
    expect(small.summary).toContain("插舌 10 mm"); // 40 × 0.25, above the 8 mm floor
  });

  it("rejects a zero dimension", () => {
    expect(() => tuckEndDieline({ length: 0, width: 10, height: 10 })).toThrow(/大于 0/);
  });
});

describe("pdf inspection", () => {
  it("reads page count, size names and metadata", async () => {
    const info = await inspectPdf(await samplePdf(3));
    expect(info.pageCount).toBe(3);
    expect(info.pages[0].sizeLabel).toBe("A4");
    expect(info.title).toBe("Quarterly report");
    expect(info.author).toBe("Craftisle");
    expect(info.encrypted).toBe(false);
    expect(formatPdfInfo(info)).toContain("页数: 3");
  });

  it("names landscape and non-standard sizes", () => {
    expect(namePageSize(841.89, 595.28)).toBe("A4 横向");
    expect(namePageSize(300, 300)).toBe("106 × 106 mm");
  });

  it("says so when the bytes are not a PDF", async () => {
    await expect(inspectPdf(new Uint8Array([1, 2, 3, 4]))).rejects.toThrow(/无法解析/);
  });
});

describe("pdf tiling", () => {
  it("produces one page per tile and keeps the crop size", async () => {
    const result = await tilePdf(await samplePdf(1), { cols: 2, rows: 2 });
    expect(result.pagesOut).toBe(4);
    expect(result.tilesPerPage).toBe(4);
    const check = await PDFDocument.load(result.bytes);
    const tile = check.getPages()[0];
    expect(Math.round(tile.getWidth())).toBe(298);
    expect(Math.round(tile.getHeight())).toBe(421);
  });

  it("clamps the grid to ten by ten", async () => {
    const result = await tilePdf(await samplePdf(1), { cols: 40, rows: 0 });
    expect(result.tilesPerPage).toBe(10);
    expect(result.pagesOut).toBe(10);
  });

  it("covers every source page", async () => {
    const result = await tilePdf(await samplePdf(2), { cols: 3, rows: 1 });
    expect(result.pagesOut).toBe(6);
  });
});

describe("metadata stripping", () => {
  it("drops the info dictionary but keeps the pages", async () => {
    const stripped = await stripPdfMetadata(await samplePdf(2));
    const info = await inspectPdf(stripped);
    expect(info.pageCount).toBe(2);
    expect(info.title).toBe("");
    expect(info.author).toBe("");
    expect(info.producer).not.toBe("unit test");
  });
});

describe("filenames", () => {
  it("keeps CJK and strips punctuation", () => {
    expect(pdfStem("2026 年报 (final).pdf")).toBe("2026_年报_final");
    expect(pdfStem("")).toBe("document");
  });
});
