import { describe, expect, it } from "vitest";
import {
  axisLabel,
  buttonLabel,
  calibrationDrift,
  gamepadSummary,
  median,
  pollingStats,
  refreshStats,
  rulerScale,
  screenMetrics,
  touchSummary,
} from "../device-metrics";

describe("screenMetrics", () => {
  it("derives PPI and physical size from a 1920×1080 27-inch panel", () => {
    const m = screenMetrics(1920, 1080, 27)!;
    expect(m.ppi).toBe(81.6);
    expect(m.dotPitchMm).toBeCloseTo(0.3113, 4);
    expect(m.widthCm).toBeCloseTo(59.77, 2);
    expect(m.heightCm).toBeCloseTo(33.62, 2);
    expect(m.diagonalCm).toBe(68.58);
    expect(m.megapixels).toBe(2.07);
  });

  it("reduces the aspect ratio to small integers", () => {
    expect(screenMetrics(1920, 1080, 27)!.aspect).toBe("16:9");
    expect(screenMetrics(1920, 1200, 24)!.aspect).toBe("8:5");
    expect(screenMetrics(1080, 1920, 27)!.aspect).toBe("9:16");
  });

  it("returns null instead of NaN for missing or impossible input", () => {
    expect(screenMetrics(0, 1080, 27)).toBeNull();
    expect(screenMetrics(1920, 1080, Number.NaN)).toBeNull();
    expect(screenMetrics(1920, 1080, -1)).toBeNull();
  });

  it("treats a phone panel as a high-PPI screen", () => {
    const phone = screenMetrics(1179, 2556, 6.1)!;
    expect(phone.ppi).toBeGreaterThan(450);
    expect(phone.dotPitchMm).toBeLessThan(0.06);
  });
});

describe("median", () => {
  it("averages the middle pair for an even count and returns 0 when empty", () => {
    expect(median([16, 17, 33])).toBe(17);
    expect(median([16, 18])).toBe(17);
    expect(median([])).toBe(0);
  });
});

describe("refreshStats", () => {
  const steady = Array.from({ length: 120 }, () => 16.7);

  it("reads a steady 16.7 ms frame as 60 Hz with no jitter", () => {
    const stats = refreshStats(steady)!;
    expect(stats.fps).toBe(59.9);
    expect(stats.medianFrameMs).toBe(16.7);
    expect(stats.jitterMs).toBe(0);
    expect(stats.matchedTier).toBe(60);
    expect(stats.samples).toBe(120);
  });

  it("counts a long frame as a dropped frame", () => {
    const stats = refreshStats([...steady, 33.4])!;
    expect(stats.dropped).toBe(1);
    expect(stats.worstFrameMs).toBe(33.4);
  });

  it("matches a 144 Hz display", () => {
    const stats = refreshStats(Array.from({ length: 90 }, () => 6.94))!;
    expect(stats.matchedTier).toBe(144);
  });

  it("reports no tier when the rate is odd", () => {
    const stats = refreshStats(Array.from({ length: 30 }, () => 11.1))!;
    expect(stats.fps).toBe(90.1);
    expect(stats.matchedTier).toBe(90);
  });

  it("needs three frames and discards sub-millisecond artefacts", () => {
    expect(refreshStats([16.7, 16.7])).toBeNull();
    const stats = refreshStats([0.2, 0.4, 16.7, 16.7, 16.7, 16.7])!;
    expect(stats.samples).toBe(4);
  });
});

describe("pollingStats", () => {
  it("reads 1 ms intervals as 1000 Hz", () => {
    const stats = pollingStats(Array.from({ length: 60 }, () => 1))!;
    expect(stats.hz).toBe(1000);
    expect(stats.batched).toBe(0);
    expect(stats.jitterMs).toBe(0);
  });

  it("counts coalesced events reported under 1 ms", () => {
    const stats = pollingStats([0.3, 0.4, ...Array.from({ length: 40 }, () => 8.33)])!;
    expect(stats.batched).toBe(2);
    expect(stats.hz).toBe(120);
  });

  it("needs at least ten intervals", () => {
    expect(pollingStats([1, 1, 1, 1, 1])).toBeNull();
    expect(pollingStats([])).toBeNull();
  });

  it("ignores intervals longer than the window", () => {
    const stats = pollingStats([...Array.from({ length: 20 }, () => 1), 250])!;
    expect(stats.samples).toBe(20);
  });
});

describe("touchSummary", () => {
  it("finds the closest pair and the bounding box", () => {
    const summary = touchSummary([
      { x: 10, y: 10 },
      { x: 30, y: 10 },
      { x: 60, y: 40 },
    ]);
    expect(summary.count).toBe(3);
    expect(summary.closestPx).toBe(20);
    expect(summary.box).toEqual({ width: 50, height: 30 });
  });

  it("returns an empty summary for no touches", () => {
    expect(touchSummary([])).toEqual({ count: 0, closestPx: null, box: null });
  });

  it("has no closest distance with a single touch", () => {
    const summary = touchSummary([{ x: 5, y: 5 }]);
    expect(summary.count).toBe(1);
    expect(summary.closestPx).toBeNull();
    expect(summary.box).toEqual({ width: 0, height: 0 });
  });
});

describe("rulerScale", () => {
  it("calibrates from a bank card (85.6 mm) measured at 324 px", () => {
    const scale = rulerScale(85.6, 324)!;
    expect(scale.pxPerMm).toBeCloseTo(3.785, 3);
    expect(scale.pxPerCm).toBeCloseTo(37.85, 2);
    expect(scale.mmPerPx).toBeCloseTo(0.2642, 4);
  });

  it("refuses impossible calibration input", () => {
    expect(rulerScale(0, 324)).toBeNull();
    expect(rulerScale(85.6, 0)).toBeNull();
  });

  it("measures how far two calibrations disagree", () => {
    const a = rulerScale(85.6, 324)!;
    const b = rulerScale(85.6, 330)!;
    expect(calibrationDrift(a, b)).toBeCloseTo(0.0185, 3);
    expect(calibrationDrift(a, a)).toBe(0);
  });
});

describe("gamepadSummary", () => {
  const pad = {
    id: "Test Pad (Standard Controller)",
    mapping: "standard",
    buttons: [
      { pressed: true, value: 1 },
      { pressed: false, value: 0 },
      { pressed: false, value: 0 },
      { pressed: false, value: 0.42 },
    ],
    axes: [0.01, -0.02, 0.63, 0.5],
  };

  it("lists pressed buttons, analog values and drifting axes", () => {
    const summary = gamepadSummary(pad);
    expect(summary.pressed).toEqual([0]);
    expect(summary.analog.map((b) => b.index)).toEqual([0, 3]);
    expect(summary.driftingAxes).toEqual([
      { index: 2, value: 0.63 },
      { index: 3, value: 0.5 },
    ]);
    expect(summary.buttonCount).toBe(4);
    expect(summary.mapping).toBe("standard");
  });

  it("falls back to readable labels for unknown ids and mappings", () => {
    const summary = gamepadSummary({ id: "", buttons: [], axes: [] });
    expect(summary.id).toBe("Unnamed controller");
    expect(summary.mapping).toBe("non-standard");
    expect(summary.pressed).toEqual([]);
  });

  it("names standard buttons and axes", () => {
    expect(buttonLabel(0)).toBe("A / Cross");
    expect(buttonLabel(6)).toBe("LT");
    expect(buttonLabel(99)).toBe("Button 99");
    expect(axisLabel(2)).toBe("Right stick X");
    expect(axisLabel(9)).toBe("Axis 9");
  });
});
