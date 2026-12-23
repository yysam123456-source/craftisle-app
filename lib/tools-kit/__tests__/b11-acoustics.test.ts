import { describe, expect, it } from "vitest";
import {
  axialFundamentals,
  modeClashes,
  modeKind,
  modeStats,
  nearestRatio,
  roomModes,
  roomRatios,
  roomVolume,
  schroederFrequency,
  speedOfSound,
} from "../acoustics";

const cube = { length: 5, width: 5, height: 5 };

describe("speedOfSound", () => {
  it("is about 343 m/s at 20 °C", () => {
    expect(speedOfSound(20)).toBeCloseTo(343.2, 0);
  });

  it("rises with temperature", () => {
    expect(speedOfSound(30)).toBeGreaterThan(speedOfSound(10));
  });
});

describe("modeKind", () => {
  it("counts non-zero orders", () => {
    expect(modeKind(1, 0, 0)).toBe("axial");
    expect(modeKind(1, 1, 0)).toBe("tangential");
    expect(modeKind(1, 1, 1)).toBe("oblique");
  });
});

describe("roomModes", () => {
  it("starts with the three axial fundamentals of a cube", () => {
    const modes = roomModes(cube, 120);
    const first = modes.slice(0, 3);
    expect(first.every((mode) => mode.kind === "axial")).toBe(true);
    // A 5 m cube puts every axial fundamental at 343 / 10 Hz.
    expect(first[0].hz).toBeCloseTo(34.3, 1);
    expect(first[0].hz).toBeCloseTo(first[2].hz, 6);
  });

  it("never returns above the ceiling", () => {
    const modes = roomModes(cube, 80);
    expect(modes.every((mode) => mode.hz <= 80)).toBe(true);
    expect(modes.length).toBeGreaterThan(3);
  });

  it("skips the (0,0,0) mode and sorts ascending", () => {
    const modes = roomModes({ length: 6, width: 4, height: 2.5 }, 100);
    expect(modes[0].hz).toBeGreaterThan(0);
    for (let i = 1; i < modes.length; i += 1) expect(modes[i].hz).toBeGreaterThanOrEqual(modes[i - 1].hz);
  });

  it("computes the wavelength from the frequency", () => {
    const mode = roomModes(cube, 40)[0];
    expect(mode.wavelength).toBeCloseTo(343 / mode.hz, 6);
  });
});

describe("axialFundamentals", () => {
  it("matches the half-wavelength formula per axis", () => {
    const modes = axialFundamentals({ length: 8, width: 5, height: 3 });
    expect(modes[0]).toEqual({ axis: "length", hz: 343 / 16 });
    expect(modes[2]).toEqual({ axis: "height", hz: 343 / 6 });
  });
});

describe("modeClashes", () => {
  it("finds coincident modes in a cube", () => {
    const clashes = modeClashes(roomModes(cube, 120), 0.01);
    expect(clashes.length).toBeGreaterThan(0);
    expect(clashes[0].gap).toBeLessThan(0.01);
  });

  it("reports nothing when the ceiling is below the first mode", () => {
    expect(modeClashes(roomModes(cube, 100), 0.03, 1)).toEqual([]);
  });
});

describe("schroederFrequency", () => {
  it("rises for small volumes and falls with a longer reverb time", () => {
    expect(schroederFrequency(40)).toBeGreaterThan(0);
    const big = schroederFrequency(200, 0.4);
    const small = schroederFrequency(40, 0.4);
    expect(small).toBeGreaterThan(big);
    expect(schroederFrequency(100, 0.8)).toBeGreaterThan(schroederFrequency(100, 0.2));
  });

  it("returns zero for a degenerate room", () => {
    expect(schroederFrequency(0)).toBe(0);
  });
});

describe("room ratios", () => {
  it("normalises to height and reports volume", () => {
    const dims = { length: 8, width: 5, height: 4 };
    expect(roomRatios(dims)).toEqual({ length: 2, width: 1.25, height: 1 });
    expect(roomVolume(dims)).toBe(160);
  });

  it("finds the nearest Sepmeyer ratio", () => {
    const near = nearestRatio({ length: 6.95, width: 5.7, height: 5 });
    expect(near.label).toBe("1 : 1.14 : 1.39");
    expect(near.distance).toBeLessThan(0.01);
  });
});

describe("modeStats", () => {
  it("counts each mode type", () => {
    const stats = modeStats(roomModes(cube, 100));
    expect(stats.count).toBe(stats.axial + stats.tangential + stats.oblique);
    expect(stats.axial).toBeGreaterThan(0);
  });
});
