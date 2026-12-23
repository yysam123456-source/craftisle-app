import { describe, expect, it } from "vitest";
import { figurePanels, normalizeRect, planContactSheet, quiltLayout, scaleRect } from "../layout";

describe("planContactSheet", () => {
  it("counts rows and sizes the canvas", () => {
    const plan = planContactSheet({ count: 7, columns: 3, cellWidth: 200, cellHeight: 150, gap: 10, margin: 20 });
    expect(plan.rows).toBe(3);
    expect(plan.width).toBe(20 * 2 + 3 * 200 + 2 * 10);
    expect(plan.height).toBe(20 * 2 + 3 * 150 + 2 * 10);
    expect(plan.cells).toHaveLength(7);
  });

  it("positions the last cell in the third column", () => {
    const plan = planContactSheet({ count: 7, columns: 3, cellWidth: 100, cellHeight: 100, gap: 0, margin: 0 });
    expect(plan.cells[6]).toMatchObject({ x: 0, y: 200 });
  });

  it("clamps columns to the count", () => {
    const plan = planContactSheet({ count: 2, columns: 9, cellWidth: 10, cellHeight: 10, gap: 0, margin: 0 });
    expect(plan.columns).toBe(2);
    expect(plan.rows).toBe(1);
  });
});

describe("quiltLayout", () => {
  it("adds sashing and borders to the finished size", () => {
    const quilt = quiltLayout({ blockWidth: 12, blockHeight: 12, columns: 3, rows: 4, sashing: 2, border: 4 });
    expect(quilt.blockCount).toBe(12);
    expect(quilt.finishedWidth).toBe(8 + 36 + 4);
    expect(quilt.finishedHeight).toBe(8 + 48 + 6);
    expect(quilt.blocks[4]).toMatchObject({ row: 1, column: 1, x: 4 + 14, y: 4 + 14 });
    expect(quilt.stripInches).toBeGreaterThan(0);
  });

  it("handles a single block without sashing", () => {
    const quilt = quiltLayout({ blockWidth: 10, blockHeight: 10, columns: 1, rows: 1, sashing: 0, border: 0 });
    expect(quilt.finishedWidth).toBe(10);
    expect(quilt.stripInches).toBe(0);
  });
});

describe("figurePanels", () => {
  it("lays out four panels with labels", () => {
    const figure = figurePanels({ panels: 4, columns: 2, width: 600, height: 400, gap: 10, margin: 20 });
    expect(figure.panels.map((panel) => panel.label)).toEqual(["A", "B", "C", "D"]);
    expect(figure.panels[0].width).toBe((600 - 40 - 10) / 2);
    expect(figure.panels[2].y).toBeGreaterThan(figure.panels[0].y);
  });

  it("caps panels at eight", () => {
    const figure = figurePanels({ panels: 12, columns: 4, width: 800, height: 600, gap: 4, margin: 8 });
    expect(figure.panels).toHaveLength(8);
  });
});

describe("rectangles", () => {
  it("normalises a drag in any direction", () => {
    expect(normalizeRect({ x: 30, y: 40 }, { x: 10, y: 10 })).toEqual({ x: 10, y: 10, width: 20, height: 30 });
  });

  it("scales from preview to image pixels", () => {
    expect(scaleRect({ x: 10, y: 10, width: 20, height: 20 }, 2.5)).toEqual({ x: 25, y: 25, width: 50, height: 50 });
  });
});
