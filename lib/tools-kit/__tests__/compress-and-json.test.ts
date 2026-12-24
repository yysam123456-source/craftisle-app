import { describe, expect, it } from "vitest";
import {
  COMPRESS_PRESETS,
  TEXT_PAGE_THRESHOLD,
  findCompressPreset,
  pickCompressRoute,
  savedPercent,
} from "@/lib/tools-kit/pdf-compress";
import { coerceCell, sheetToMatrix, sheetToRecords } from "@/lib/tools-kit/xlsx-json";
import { getInputTypes, inputKindsOf } from "@/lib/tool-input-types";

describe("compress PDF route", () => {
  it("never rasterises a text page on auto", () => {
    expect(pickCompressRoute("auto", 1200)).toBe("container");
    expect(pickCompressRoute("auto", TEXT_PAGE_THRESHOLD)).toBe("container");
  });

  it("rasterises a scan on auto", () => {
    expect(pickCompressRoute("auto", 0)).toBe("raster");
    expect(pickCompressRoute("auto", TEXT_PAGE_THRESHOLD - 1)).toBe("raster");
  });

  it("honours an explicit choice over the probe", () => {
    expect(pickCompressRoute("raster", 5000)).toBe("raster");
    expect(pickCompressRoute("container", 0)).toBe("container");
  });

  it("has presets that get bigger as they get sharper", () => {
    const [screen, balanced, print] = COMPRESS_PRESETS;
    expect(screen.dpi).toBeLessThan(balanced.dpi);
    expect(balanced.dpi).toBeLessThan(print.dpi);
    expect(findCompressPreset("nope")).toBe(balanced);
  });

  it("reports savings and treats growth as negative", () => {
    expect(savedPercent(1000, 700)).toBe(30);
    expect(savedPercent(1000, 1300)).toBe(-30);
    expect(savedPercent(0, 10)).toBe(0);
  });
});

describe("workbook to JSON", () => {
  const rows = [
    ["name", "qty", "active", "code"],
    ["Widget", "12", "true", "007"],
    ["Gadget", "", "false", "123"],
  ];

  it("uses the header row as keys", () => {
    expect(sheetToRecords(rows, true)).toEqual([
      { name: "Widget", qty: 12, active: true, code: "007" },
      { name: "Gadget", qty: "", active: false, code: 123 },
    ]);
  });

  it("keeps every cell a string when coercion is off", () => {
    expect(sheetToRecords(rows, false)[0]).toEqual({
      name: "Widget",
      qty: "12",
      active: "true",
      code: "007",
    });
  });

  it("coerces only whole-cell numerics, never leading zeros", () => {
    expect(coerceCell("12")).toBe(12);
    expect(coerceCell("-0.5")).toBe(-0.5);
    expect(coerceCell("007")).toBe("007");
    expect(coerceCell("1,200")).toBe("1,200");
    expect(coerceCell("")).toBe("");
  });

  it("gives blank headers unique keys", () => {
    expect(sheetToRecords([["a", ""], ["1", "2"]], false)).toEqual([{ a: "1", column_2: "2" }]);
  });

  it("keeps the matrix shape, header included", () => {
    expect(sheetToMatrix(rows, false)[0]).toEqual(["name", "qty", "active", "code"]);
  });
});

describe("input kinds", () => {
  it("reads kinds off held file names", () => {
    expect(inputKindsOf([{ name: "a.PDF" }, { name: "b.png" }])).toEqual(["PDF", "Image"]);
  });

  it("treats a gif as both image and video", () => {
    expect(inputKindsOf([{ name: "loop.gif" }])).toEqual(["Image", "Video"]);
  });

  it("ignores unknown extensions", () => {
    expect(inputKindsOf([{ name: "archive.xyz" }])).toEqual([]);
  });

  it("tags the three new tools with the right input", () => {
    expect(getInputTypes("compress-pdf", "Converters")).toContain("PDF");
    expect(getInputTypes("video-to-gif", "Converters")).toContain("Video");
    expect(getInputTypes("excel-to-json", "Converters")).toContain("JSON");
  });
});
