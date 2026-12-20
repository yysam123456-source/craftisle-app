import { describe, expect, it } from "vitest";
import {
  clamp,
  ellipsis,
  fmt,
  fmtBytes,
  fmtGrouped,
  num,
  pad,
  plural,
  toIsoDate,
} from "../format";

describe("num", () => {
  it("parses plain and comma separated numbers", () => {
    expect(num("42")).toBe(42);
    expect(num(" 1,234.5 ")).toBe(1234.5);
    expect(num(7)).toBe(7);
  });

  it("returns the fallback for empty or invalid input", () => {
    expect(num("")).toBeNaN();
    expect(num("abc")).toBeNaN();
    expect(num(null, 0)).toBe(0);
    expect(num("x", 5)).toBe(5);
  });
});

describe("fmt", () => {
  it("rounds and drops trailing zeros", () => {
    expect(fmt(1.5, 2)).toBe("1.5");
    expect(fmt(1.005, 2)).toBe("1");
    expect(fmt(1234.5678, 2)).toBe("1234.57");
    expect(fmt(3, 0)).toBe("3");
  });

  it("returns an em dash for non-finite values", () => {
    expect(fmt(Number.NaN)).toBe("—");
    expect(fmt(Number.POSITIVE_INFINITY)).toBe("—");
  });
});

describe("fmtGrouped", () => {
  it("adds thousands separators and keeps the sign", () => {
    expect(fmtGrouped(1234567.891, 2)).toBe("1,234,567.89");
    expect(fmtGrouped(-1234.5, 1)).toBe("-1,234.5");
    expect(fmtGrouped(999, 0)).toBe("999");
  });
});

describe("fmtBytes", () => {
  it("scales through 1024-based units", () => {
    expect(fmtBytes(512)).toBe("512 B");
    expect(fmtBytes(1024)).toBe("1 KB");
    expect(fmtBytes(1536)).toBe("1.5 KB");
    expect(fmtBytes(5 * 1024 * 1024)).toBe("5 MB");
  });

  it("handles negative and invalid input", () => {
    expect(fmtBytes(-1)).toBe("—");
    expect(fmtBytes(Number.NaN)).toBe("—");
  });
});

describe("pad / clamp / plural / ellipsis", () => {
  it("zero pads", () => {
    expect(pad(7)).toBe("07");
    expect(pad(123, 4)).toBe("0123");
  });

  it("clamps into range", () => {
    expect(clamp(5, 0, 10)).toBe(5);
    expect(clamp(-3, 0, 10)).toBe(0);
    expect(clamp(99, 0, 10)).toBe(10);
    expect(clamp(Number.NaN, 2, 10)).toBe(2);
  });

  it("pluralises", () => {
    expect(plural(1, "day")).toBe("1 day");
    expect(plural(3, "day")).toBe("3 days");
    expect(plural(2, "entry", "entries")).toBe("2 entries");
  });

  it("truncates long text", () => {
    expect(ellipsis("short", 10)).toBe("short");
    expect(ellipsis("abcdefghijklmno", 10)).toBe("abcdefghi…");
  });
});

describe("toIsoDate", () => {
  it("formats using UTC calendar fields", () => {
    expect(toIsoDate(new Date(Date.UTC(2026, 0, 5)))).toBe("2026-01-05");
    expect(toIsoDate(new Date(Date.UTC(1999, 11, 31)))).toBe("1999-12-31");
  });
});
