import { describe, expect, it } from "vitest";
import { applyLutToRgba, describeCube, identityCube, isCube, nodeIndex, parseCube, sampleLut } from "../lut";
import { fillGaps, mergeInterval, parseTextGrid, splitInterval, toTable, writeTextGrid, type IntervalTier } from "../textgrid";

const identity2 = identityCube(2);

describe("parseCube", () => {
  it("reads size, title and data", () => {
    const lut = parseCube(identity2);
    expect(lut.size).toBe(2);
    expect(lut.title).toBe("Identity");
    expect(lut.data.length).toBe(2 * 2 * 2 * 3);
    expect(describeCube(lut)).toContain("8 nodes");
  });

  it("detects cube files", () => {
    expect(isCube(identity2)).toBe(true);
    expect(isCube("hello")).toBe(false);
  });

  it("rejects 1D LUTs and short tables", () => {
    expect(() => parseCube("LUT_1D_SIZE 4\n0 0 0")).toThrow(/1D LUT/);
    expect(() => parseCube("LUT_3D_SIZE 4\n0 0 0\n1 1 1")).toThrow(/needs 64/);
    expect(() => parseCube("TITLE \"x\"")).toThrow(/LUT_3D_SIZE/);
  });

  it("reads a custom domain", () => {
    const lut = parseCube("LUT_3D_SIZE 2\nDOMAIN_MIN 0 0 0\nDOMAIN_MAX 2 2 2\n" + identity2.split("\n").slice(2).join("\n"));
    expect(lut.domainMax).toEqual([2, 2, 2]);
  });
});

describe("sampleLut", () => {
  const lut = parseCube(identity2);

  it("orders nodes with red varying fastest", () => {
    expect(nodeIndex(2, 1, 0, 0)).toBe(3);
    expect(nodeIndex(2, 0, 1, 0)).toBe(6);
    expect(nodeIndex(2, 0, 0, 1)).toBe(12);
  });

  it("passes colours through an identity LUT", () => {
    const [r, g, b] = sampleLut(lut, 0.25, 0.5, 0.75);
    expect(r).toBeCloseTo(0.25, 5);
    expect(g).toBeCloseTo(0.5, 5);
    expect(b).toBeCloseTo(0.75, 5);
  });

  it("clamps out-of-range input", () => {
    expect(sampleLut(lut, -1, 2, 0.5)).toEqual([0, 1, 0.5]);
  });

  it("interpolates a mid-grey between the nodes", () => {
    const [r] = sampleLut(lut, 0.5, 0.5, 0.5);
    expect(r).toBeCloseTo(0.5, 5);
  });
});

describe("applyLutToRgba", () => {
  it("keeps alpha and honours strength", () => {
    const lut = parseCube(identity2);
    const data = new Uint8ClampedArray([255, 0, 0, 128]);
    applyLutToRgba(data, lut, 1);
    expect([...data]).toEqual([255, 0, 0, 128]);
    applyLutToRgba(data, lut, 0.5);
    expect(data[3]).toBe(128);
  });
});

const FIXTURE = `File type = "ooTextFile"
Object class = "TextGrid"

xmin = 0
xmax = 2
tiers? <exists>
size = 2
item []:
    item [1]:
        class = "IntervalTier"
        name = "words"
        xmin = 0
        xmax = 2
        intervals: size = 2
        intervals [1]:
            xmin = 0
            xmax = 0.5
            text = "hello"
        intervals [2]:
            xmin = 1
            xmax = 1.4
            text = "world"
    item [2]:
        class = "TextTier"
        name = "beats"
        xmin = 0
        xmax = 2
        points: size = 1
        points [1]:
            number = 0.75
            mark = "tick"
`;

describe("parseTextGrid", () => {
  const grid = parseTextGrid(FIXTURE);

  it("reads the bounds and both tiers", () => {
    expect(grid.xmax).toBe(2);
    expect(grid.tiers).toHaveLength(2);
    expect(grid.tiers[0].kind).toBe("IntervalTier");
    expect(grid.tiers[1].kind).toBe("TextTier");
  });

  it("reads intervals and points", () => {
    const words = grid.tiers[0] as IntervalTier;
    expect(words.name).toBe("words");
    expect(words.intervals[0]).toEqual({ xmin: 0, xmax: 0.5, text: "hello" });
    expect((grid.tiers[1] as { points: { x: number; text: string }[] }).points[0]).toEqual({ x: 0.75, text: "tick" });
  });

  it("rejects non-TextGrid text", () => {
    expect(() => parseTextGrid("some notes")).toThrow(/TextGrid/);
  });

  it("round-trips through the writer", () => {
    const again = parseTextGrid(writeTextGrid(grid));
    expect(again.tiers[0]).toEqual(grid.tiers[0]);
    expect(again.tiers[1]).toEqual(grid.tiers[1]);
  });

  it("escapes quotes in the writer", () => {
    const out = writeTextGrid({ xmin: 0, xmax: 1, tiers: [{ kind: "IntervalTier", name: "a", xmin: 0, xmax: 1, intervals: [{ xmin: 0, xmax: 1, text: 'say "hi"' }] }] });
    expect(out).toContain('text = "say ""hi"""');
  });
});

describe("tier editing", () => {
  const tier: IntervalTier = { kind: "IntervalTier", name: "words", xmin: 0, xmax: 2, intervals: [{ xmin: 0, xmax: 1, text: "abc" }] };

  it("splits an interval in two", () => {
    const split = splitInterval(tier, 0, 0.4);
    expect(split.intervals).toHaveLength(2);
    expect(split.intervals[0]).toEqual({ xmin: 0, xmax: 0.4, text: "abc" });
    expect(split.intervals[1]).toEqual({ xmin: 0.4, xmax: 1, text: "" });
  });

  it("refuses a split outside the interval", () => {
    expect(() => splitInterval(tier, 0, 1.5)).toThrow(/inside the interval/);
  });

  it("merges with the following interval", () => {
    const split = splitInterval(tier, 0, 0.4);
    const merged = mergeInterval(split, 0);
    expect(merged.intervals).toHaveLength(1);
    expect(merged.intervals[0]).toEqual({ xmin: 0, xmax: 1, text: "abc" });
  });

  it("refuses to merge the last interval", () => {
    expect(() => mergeInterval(tier, 0)).toThrow(/no following interval/);
  });

  it("fills gaps and trailing time", () => {
    const filled = fillGaps(tier);
    expect(filled.intervals.map((interval) => [interval.xmin, interval.xmax])).toEqual([
      [0, 1],
      [1, 2],
    ]);
  });
});

describe("toTable", () => {
  it("writes one CSV row per interval and point", () => {
    const rows = toTable(parseTextGrid(FIXTURE)).split("\n");
    expect(rows[0]).toBe("tier,start,end,label");
    expect(rows).toHaveLength(4);
    expect(rows[1]).toBe('words,0,0.5,"hello"');
    expect(rows[3]).toBe('beats,0.75,0.75,"tick"');
  });
});
