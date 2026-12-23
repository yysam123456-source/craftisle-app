import { describe, expect, it } from "vitest";
import { angleAtVertex, angleKind, depthOfField, histogramFromRgba, histogramPercent } from "../imaging";

describe("depthOfField", () => {
  it("matches a known 50mm f/2.8 case", () => {
    const result = depthOfField({ focal: 50, aperture: 2.8, distance: 2, coc: 0.03 });
    if (!result) throw new Error("expected a result");
    expect(result.hyperfocal).toBeCloseTo(29.79, 1);
    expect(result.near).toBeCloseTo(1.88, 2);
    expect(result.far).toBeCloseTo(2.15, 1);
    expect(result.total).toBeCloseTo(0.28, 1);
    expect(result.toInfinity).toBe(false);
  });

  it("runs to infinity past the hyperfocal distance", () => {
    const result = depthOfField({ focal: 24, aperture: 11, distance: 40, coc: 0.03 });
    if (!result) throw new Error("expected a result");
    expect(result.toInfinity).toBe(true);
    expect(result.far).toBe(Number.POSITIVE_INFINITY);
  });

  it("rejects nonsense input", () => {
    expect(depthOfField({ focal: 0, aperture: 2.8, distance: 1 })).toBeNull();
    expect(depthOfField({ focal: 50, aperture: 0, distance: 1 })).toBeNull();
    expect(depthOfField({ focal: 50, aperture: 2.8, distance: -2 })).toBeNull();
  });
});

describe("histogramFromRgba", () => {
  const pixels = [
    255, 255, 255, 255,
    0, 0, 0, 255,
    255, 0, 0, 255,
    128, 128, 128, 255,
  ];

  it("counts channels and clipping", () => {
    const hist = histogramFromRgba(pixels);
    expect(hist.pixels).toBe(4);
    expect(hist.red[255]).toBe(2);
    expect(hist.green[0]).toBe(2);
    expect(hist.blue[0]).toBe(2);
    expect(hist.clippedHighlights).toBeCloseTo(0.25, 2);
    expect(hist.clippedShadows).toBeCloseTo(0.25, 2);
    expect(hist.luma[255]).toBe(1);
  });

  it("normalises bars to the peak", () => {
    expect(histogramPercent([0, 4, 2])).toEqual([0, 100, 50]);
    expect(histogramPercent([0, 0])).toEqual([0, 0]);
  });
});

describe("angleAtVertex", () => {
  it("measures a right angle", () => {
    expect(angleAtVertex({ x: 0, y: 0 }, { x: 10, y: 0 }, { x: 0, y: 10 })).toBeCloseTo(90, 5);
  });

  it("measures an acute and an obtuse angle", () => {
    expect(angleAtVertex({ x: 0, y: 0 }, { x: 10, y: 0 }, { x: 10, y: 10 })).toBeCloseTo(45, 5);
    expect(angleAtVertex({ x: 0, y: 0 }, { x: 10, y: 0 }, { x: -10, y: 10 })).toBeCloseTo(135, 5);
  });

  it("handles degenerate arms", () => {
    expect(angleAtVertex({ x: 0, y: 0 }, { x: 0, y: 0 }, { x: 1, y: 1 })).toBe(0);
  });

  it("classifies angles", () => {
    expect(angleKind(45)).toBe("锐角");
    expect(angleKind(90)).toBe("直角");
    expect(angleKind(120)).toBe("钝角");
    expect(angleKind(180)).toBe("平角");
  });
});
