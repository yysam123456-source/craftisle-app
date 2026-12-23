import { describe, expect, it } from "vitest";
import {
  calibrateAxis,
  digitize,
  formatNumber,
  linearRegression,
  makeScale,
  pointsToCsv,
  sortByX,
} from "../digitize";

describe("makeScale", () => {
  it("maps two reference pixels onto their values", () => {
    const scale = makeScale({ p1: 100, v1: 0, p2: 300, v2: 50 });
    expect(scale).not.toBeNull();
    expect(scale!.toValue(100)).toBe(0);
    expect(scale!.toValue(300)).toBe(50);
    expect(scale!.toValue(200)).toBe(25);
  });

  it("inverts back to pixels", () => {
    const scale = makeScale({ p1: 100, v1: 0, p2: 300, v2: 50 })!;
    expect(scale.toPixel(25)).toBe(200);
  });

  it("rejects identical pixels", () => {
    expect(makeScale({ p1: 10, v1: 0, p2: 10, v2: 5 })).toBeNull();
  });

  it("handles a decreasing axis (screen y grows downward)", () => {
    const scale = makeScale({ p1: 0, v1: 100, p2: 200, v2: 0 })!;
    expect(scale.toValue(50)).toBe(75);
  });
});

describe("calibrateAxis and digitize", () => {
  it("picks the right pixel component per axis", () => {
    const x = calibrateAxis({ x: 10, y: 400 }, { x: 210, y: 380 }, 0, 10, "x")!;
    const y = calibrateAxis({ x: 10, y: 400 }, { x: 40, y: 200 }, 0, 10, "y")!;
    const point = digitize({ x: 110, y: 300 }, x, y);
    expect(point.x).toBeCloseTo(5, 6);
    expect(point.y).toBeCloseTo(5, 6);
  });
});

describe("linearRegression", () => {
  it("recovers a perfect line", () => {
    const fit = linearRegression([
      { x: 0, y: 1 },
      { x: 1, y: 3 },
      { x: 2, y: 5 },
    ])!;
    expect(fit.slope).toBeCloseTo(2, 8);
    expect(fit.intercept).toBeCloseTo(1, 8);
    expect(fit.r2).toBeCloseTo(1, 8);
  });

  it("returns null for a single point or no spread", () => {
    expect(linearRegression([{ x: 1, y: 1 }])).toBeNull();
    expect(
      linearRegression([
        { x: 5, y: 1 },
        { x: 5, y: 9 },
      ]),
    ).toBeNull();
  });
});

describe("formatNumber", () => {
  it("keeps zeros clean and trims places", () => {
    expect(formatNumber(0)).toBe("0");
    expect(formatNumber(12.3456789)).toBe("12.35");
    expect(formatNumber(0.00123456)).toBe("0.001235");
  });

  it("falls back to exponential for extremes", () => {
    expect(formatNumber(2500000)).toContain("e+");
  });
});

describe("pointsToCsv", () => {
  it("writes a header and one line per point", () => {
    const csv = pointsToCsv(
      [
        { x: 0, y: 1.5 },
        { x: 2, y: 3 },
      ],
      ["time", "temp"],
    );
    expect(csv.split("\n")).toEqual(["time,temp", "0,1.5", "2,3"]);
  });
});

describe("sortByX", () => {
  it("sorts without mutating the input", () => {
    const input = [
      { x: 3, y: 0 },
      { x: 1, y: 0 },
    ];
    expect(sortByX(input).map((p) => p.x)).toEqual([1, 3]);
    expect(input[0].x).toBe(3);
  });
});
