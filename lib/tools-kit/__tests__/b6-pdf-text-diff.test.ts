import { describe, expect, it } from "vitest";
import { joinPages, layoutTextItems, parsePageRange, textStats, type TextItemLike } from "../pdf-text";
import { diffLines, toUnifiedDiff, withContext } from "../pdf-diff";
import { dpiToScale, pageImageName, planRender } from "../pdf-render";

const item = (str: string, x: number, y: number, height = 10, width = str.length * height * 0.5): TextItemLike => ({
  str,
  transform: [height, 0, 0, height, x, y],
  width,
  height,
});

describe("text layout", () => {
  it("orders by baseline, not by drawing order", () => {
    const lines = layoutTextItems([item("second", 0, 100), item("first", 0, 200)]);
    expect(lines.map((line) => line.text)).toEqual(["first", "second"]);
  });

  it("puts two items on one baseline into one line, left to right", () => {
    const lines = layoutTextItems([item("world", 60, 300), item("hello", 0, 300)]);
    expect(lines).toHaveLength(1);
    expect(lines[0].text).toBe("hello world");
  });

  it("keeps a wide gap as a space instead of glueing words", () => {
    const lines = layoutTextItems([item("colA", 0, 300), item("colB", 300, 300)]);
    expect(lines[0].text).toBe("colA colB");
  });

  it("does not invent spaces inside a word split across items", () => {
    // "hel" ends at x=15, "lo" starts at 15.5 — inside the 0.25 × height rule.
    const lines = layoutTextItems([item("hel", 0, 300, 10, 15), item("lo", 15.5, 300, 10, 10)]);
    expect(lines[0].text).toBe("hello");
  });

  it("returns nothing for an empty page", () => {
    expect(layoutTextItems([])).toEqual([]);
  });
});

describe("page ranges", () => {
  it("accepts mixed ranges and singles", () => {
    expect(parsePageRange("1-3,5,8", 10).pages).toEqual([1, 2, 3, 5, 8]);
  });

  it("treats a blank spec as every page", () => {
    expect(parsePageRange("", 4).pages).toEqual([1, 2, 3, 4]);
    expect(parsePageRange("all", 4).pages).toEqual([1, 2, 3, 4]);
  });

  it("handles an open-ended range", () => {
    expect(parsePageRange("3-", 5).pages).toEqual([3, 4, 5]);
  });

  it("reports pages beyond the document instead of dropping them silently", () => {
    const parsed = parsePageRange("2,20", 5);
    expect(parsed.pages).toEqual([2]);
    expect(parsed.ignored).toEqual(["20"]);
  });

  it("normalises a reversed range and de-duplicates", () => {
    expect(parsePageRange("5-3,3", 10).pages).toEqual([3, 4, 5]);
  });

  it("accepts a full-width comma", () => {
    expect(parsePageRange("1，4", 5).pages).toEqual([1, 4]);
  });
});

describe("extraction output", () => {
  it("separates pages with a form feed", () => {
    const text = joinPages([{ index: 1, text: "one" }, { index: 2, text: "two" }], false);
    expect(text).toContain("\f");
    expect(text.startsWith("one")).toBe(true);
  });

  it("adds headings only when asked", () => {
    const text = joinPages([{ index: 1, text: "one" }], true);
    expect(text).toContain("--- Page 1 ---");
  });

  it("counts words, lines and readable characters", () => {
    const stats = textStats("hello world\n第二行 文字");
    expect(stats.words).toBe(4);
    expect(stats.lines).toBe(2);
    expect(stats.readableRatio).toBeGreaterThan(0.8);
  });

  it("reports an empty extraction as empty, which is how a scan is detected", () => {
    expect(textStats("").characters).toBe(0);
  });
});

describe("line diff", () => {
  const left = "Title\nBody one\nBody two\nEnd";
  const right = "Title\nBody one\nBody TWO\nEnd\nAppendix";

  it("marks the changed and added lines", () => {
    const result = diffLines(left, right);
    expect(result.removed).toBe(1);
    expect(result.added).toBe(2);
    expect(result.unchanged).toBe(3);
    const changed = result.lines.filter((line) => line.type !== "same").map((line) => line.text);
    expect(changed).toContain("Body two");
    expect(changed).toContain("Appendix");
  });

  it("tracks line numbers on both sides", () => {
    const result = diffLines(left, right);
    const last = result.lines[result.lines.length - 1];
    expect(last.type).toBe("add");
    expect(last.right).toBe(5);
    expect(last.left).toBeNull();
  });

  it("says so when the input was capped", () => {
    const long = Array.from({ length: 10 }, (_, i) => `line ${i}`).join("\n");
    expect(diffLines(long, long, 5).truncated).toBe(true);
  });

  it("reports identical documents as unchanged", () => {
    const result = diffLines(left, left);
    expect(result.added).toBe(0);
    expect(result.removed).toBe(0);
    expect(result.unchanged).toBe(4);
  });

  it("collapses long identical runs into a gap when prepared for reading", () => {
    const a = ["a", "b", "c", "d", "e", "f", "g", "h"].join("\n");
    const b = ["a", "b", "c", "d", "e", "f", "g", "H"].join("\n");
    const collapsed = withContext(diffLines(a, b), 1);
    expect(collapsed.some((line) => line.type === "gap")).toBe(true);
    expect(collapsed.filter((line) => line.type === "del" || line.type === "add").length).toBe(2);
  });

  it("writes a unified diff with the counts in the header", () => {
    const text = toUnifiedDiff(diffLines(left, right), "old.pdf", "new.pdf");
    expect(text).toContain("--- old.pdf");
    expect(text).toContain("+Appendix");
    expect(text).toContain("-Body two");
  });
});

describe("render planning", () => {
  it("converts dpi to a pdf.js scale", () => {
    expect(dpiToScale(144)).toBeCloseTo(2, 5);
    expect(dpiToScale(72)).toBeCloseTo(1, 5);
  });

  it("clamps an absurd dpi", () => {
    expect(dpiToScale(5000)).toBeCloseTo(600 / 72, 5);
    expect(dpiToScale(1)).toBeCloseTo(36 / 72, 5);
  });

  it("keeps a normal A4 at 150 dpi under the cap", () => {
    const plan = planRender(595.28, 841.89, 150);
    expect(plan.capped).toBe(false);
    expect(plan.width).toBe(1241);
  });

  it("shrinks a huge page at high dpi and says it capped", () => {
    const plan = planRender(2384, 3370, 600); // A0
    expect(plan.capped).toBe(true);
    expect(plan.width * plan.height).toBeLessThanOrEqual(40_000_000);
  });

  it("zero-pads page numbers so files sort correctly", () => {
    expect(pageImageName("report", 2, 12, "png")).toBe("report-p02.png");
    expect(pageImageName("report", 10, 12, "jpg")).toBe("report-p10.jpg");
    expect(pageImageName("report", 1, 100, "png")).toBe("report-p001.png");
  });
});
