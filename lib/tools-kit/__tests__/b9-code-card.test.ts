import { describe, expect, it } from "vitest";
import { DEFAULT_CARD, highlightLine, layoutCard, THEMES } from "../code-card";

const measure = (value: string, fontSize: number): number => value.length * fontSize * 0.6;

describe("code card", () => {
  it("splits keywords, strings, numbers and punctuation", () => {
    const tokens = highlightLine('const count = 42; const name = "widget";', "ts");
    expect(tokens.filter((token) => token.kind === "keyword").map((token) => token.text)).toEqual(["const", "const"]);
    expect(tokens.find((token) => token.kind === "number")?.text).toBe("42");
    expect(tokens.find((token) => token.kind === "string")?.text).toBe('"widget"');
    expect(tokens.some((token) => token.kind === "punct")).toBe(true);
  });

  it("keeps a comment to the end of the line", () => {
    const tokens = highlightLine("const a = 1; // trailing note", "ts");
    expect(tokens[tokens.length - 1]).toEqual({ text: "// trailing note", kind: "comment" });
  });

  it("colours hashes for python and bash, dashes for sql", () => {
    expect(highlightLine("# note", "python").at(-1)?.kind).toBe("comment");
    expect(highlightLine("echo hi # note", "bash").at(-1)?.kind).toBe("comment");
    expect(highlightLine("-- note", "sql").at(-1)?.kind).toBe("comment");
  });

  it("matches SQL keywords case-insensitively", () => {
    const tokens = highlightLine("SELECT id FROM users", "sql");
    expect(tokens.filter((token) => token.kind === "keyword").map((token) => token.text)).toEqual(["SELECT", "FROM"]);
  });

  it("does not treat a digit inside an identifier as a number", () => {
    const tokens = highlightLine("const util2 = 3;", "ts");
    expect(tokens.filter((token) => token.kind === "number").map((token) => token.text)).toEqual(["3"]);
  });

  it("sizes the card from the widest line and the line count", () => {
    const layout = layoutCard("a\nbbbbbbbbbb\nc", DEFAULT_CARD, measure);
    expect(layout.lines).toHaveLength(3);
    const expectedHeight = DEFAULT_CARD.padding * 2 + 34 + 3 * DEFAULT_CARD.lineHeight;
    expect(layout.height).toBe(expectedHeight);
    expect(layout.width).toBeGreaterThan(DEFAULT_CARD.padding * 2 + measure("bbbbbbbbbb", DEFAULT_CARD.fontSize));
  });

  it("grows the header when a title is present and expands tabs", () => {
    const plain = layoutCard("x", DEFAULT_CARD, measure);
    const titled = layoutCard("x", { ...DEFAULT_CARD, title: "app.ts" }, measure);
    expect(titled.headerHeight).toBeGreaterThan(plain.headerHeight);
    const tabs = layoutCard("\tx", DEFAULT_CARD, measure);
    expect(tabs.lines[0]).toBe("  x");
  });

  it("drops the gutter when line numbers are off", () => {
    const withNumbers = layoutCard("x", DEFAULT_CARD, measure);
    const without = layoutCard("x", { ...DEFAULT_CARD, lineNumbers: false }, measure);
    expect(without.textLeft).toBeLessThan(withNumbers.textLeft);
  });

  it("carries both themes", () => {
    expect(THEMES.dark.card).not.toBe(THEMES.light.card);
    expect(THEMES.dark.text).not.toBe(THEMES.light.text);
  });
});
