import { describe, expect, it } from "vitest";
import {
  FLOSS_PALETTE,
  beadBoard,
  chartRows,
  flossEstimate,
  hexToRgb,
  knitRows,
  nearestSwatch,
  quantizeGrid,
  rgbDistance,
  rgbToHex,
  stitchTotal,
  swatchUsage,
} from "../pattern";

/** Build a solid-colour RGBA buffer. */
function solid(width: number, height: number, r: number, g: number, b: number, a = 255): Uint8ClampedArray {
  const data = new Uint8ClampedArray(width * height * 4);
  for (let i = 0; i < width * height; i += 1) {
    data[i * 4] = r;
    data[i * 4 + 1] = g;
    data[i * 4 + 2] = b;
    data[i * 4 + 3] = a;
  }
  return data;
}

describe("colour helpers", () => {
  it("parses short and long hex", () => {
    expect(hexToRgb("#fff")).toEqual({ r: 255, g: 255, b: 255 });
    expect(hexToRgb("#7b2f2f")).toEqual({ r: 123, g: 47, b: 47 });
  });

  it("round-trips through hex", () => {
    expect(rgbToHex({ r: 18, g: 52, b: 86 })).toBe("#123456");
  });

  it("reports zero distance for identical colours", () => {
    expect(rgbDistance({ r: 10, g: 20, b: 30 }, { r: 10, g: 20, b: 30 })).toBe(0);
  });

  it("picks the black swatch for near-black", () => {
    const index = nearestSwatch(FLOSS_PALETTE, { r: 6, g: 6, b: 8 });
    expect(FLOSS_PALETTE[index].name).toBe("Black");
  });
});

describe("quantizeGrid", () => {
  it("collapses a solid image to one swatch", () => {
    const chart = quantizeGrid(solid(40, 40, 255, 255, 255), 40, 40, 4, 4);
    expect(chart.cols).toBe(4);
    expect(chart.rows).toBe(4);
    expect(new Set(chart.cells).size).toBe(1);
    expect(chart.cells[0]).toBe(0);
  });

  it("leaves transparent cells blank", () => {
    const chart = quantizeGrid(solid(8, 8, 0, 0, 0, 0), 8, 8, 2, 2);
    expect(chart.cells).toEqual([-1, -1, -1, -1]);
  });

  it("averages a half-black half-white image into two swatches", () => {
    const width = 10;
    const height = 4;
    const data = solid(width, height, 255, 255, 255);
    for (let y = 0; y < height; y += 1) {
      for (let x = 0; x < 5; x += 1) {
        const i = (y * width + x) * 4;
        data[i] = 0;
        data[i + 1] = 0;
        data[i + 2] = 0;
      }
    }
    const chart = quantizeGrid(data, width, height, 2, 2);
    expect(chart.cells).toEqual([1, 0, 1, 0]);
  });

  it("never exceeds the source resolution", () => {
    const chart = quantizeGrid(solid(3, 2, 255, 255, 255), 3, 2, 99, 99);
    expect(chart.cols).toBe(3);
    expect(chart.rows).toBe(2);
  });
});

describe("swatchUsage and chart", () => {
  const chart = { cols: 3, rows: 2, cells: [0, 1, 1, 1, -1, 0] };

  it("counts stitches per swatch, most used first", () => {
    const usage = swatchUsage(chart);
    expect(usage[0]).toMatchObject({ index: 1, count: 3 });
    expect(usage[1]).toMatchObject({ index: 0, count: 2 });
    expect(usage[0].share).toBeCloseTo(0.6);
  });

  it("renders symbol rows and blanks", () => {
    expect(chartRows(chart)).toEqual(["·■■", "■ ·"]);
  });

  it("counts worked stitches only", () => {
    expect(stitchTotal(chart)).toBe(5);
  });
});

describe("flossEstimate", () => {
  it("scales with stitch count", () => {
    const one = flossEstimate(1000, { count: 14, strands: 2, waste: 0 });
    expect(one.inches).toBeCloseTo(1000 * (4 / 14) * 2, 4);
    expect(flossEstimate(2000, { count: 14, strands: 2, waste: 0 }).inches).toBeCloseTo(one.inches * 2, 4);
  });

  it("adds waste and converts to skeins", () => {
    const withWaste = flossEstimate(1000, { count: 14, strands: 2, waste: 15 });
    expect(withWaste.inches).toBeGreaterThan(flossEstimate(1000, { count: 14, strands: 2, waste: 0 }).inches);
    expect(withWaste.skeins).toBeCloseTo(withWaste.inches / 315, 6);
  });

  it("returns zero for no stitches", () => {
    expect(flossEstimate(0)).toEqual({ inches: 0, skeins: 0 });
  });
});

describe("beadBoard", () => {
  it("converts cells to millimetres at 5 mm pitch", () => {
    expect(beadBoard(20, 10)).toEqual({ widthMm: 100, heightMm: 50, boards: 1 });
  });

  it("counts 29-peg boards", () => {
    expect(beadBoard(58, 29).boards).toBe(2);
    expect(beadBoard(30, 30).boards).toBe(4);
  });
});

describe("knitRows", () => {
  it("lists rows bottom-up with stitch counts", () => {
    const rows = knitRows({ cols: 3, rows: 2, cells: [0, 0, 0, -1, 0, 0] });
    expect(rows[0]).toMatchObject({ row: 1, stitches: 2 });
    expect(rows[1]).toMatchObject({ row: 2, stitches: 3 });
    expect(rows[0].symbols).toBe(" ··");
  });
});
