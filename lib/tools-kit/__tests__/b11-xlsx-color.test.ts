import { describe, expect, it } from "vitest";
import { readZip } from "../zip";
import { buildColorXlsx, planColorSheet } from "../xlsx-color";

function text(bytes: Uint8Array): string {
  return new TextDecoder().decode(bytes);
}

describe("planColorSheet", () => {
  it("assigns style 0 to blanks and 1..n to colours in first-seen order", () => {
    const plan = planColorSheet(["#ff0000", "", "#00FF00", "#ff0000"]);
    expect(plan.palette).toEqual(["#ff0000", "#00ff00"]);
    expect(plan.styles).toEqual([1, 0, 2, 1]);
  });

  it("normalises short hex", () => {
    const plan = planColorSheet(["#f00"]);
    expect(plan.palette).toEqual(["#ff0000"]);
  });
});

describe("buildColorXlsx", () => {
  const spec = { name: "Pixel art", columns: 3, rows: 2, colors: ["#ff0000", "#00ff00", "", "#0000ff", "#ff0000", "#00ff00"] };
  const bytes = buildColorXlsx(spec);
  const entries = readZip(bytes);

  it("writes the expected parts", () => {
    const names = entries.map((entry) => entry.name).sort();
    expect(names).toEqual(["[Content_Types].xml", "_rels/.rels", "xl/_rels/workbook.xml.rels", "xl/styles.xml", "xl/workbook.xml", "xl/worksheets/sheet1.xml"]);
  });

  it("declares one fill per distinct colour plus the two required ones", () => {
    const styles = text(entries.find((entry) => entry.name === "xl/styles.xml")!.data);
    expect(styles).toContain('<fills count="5">');
    expect(styles).toContain("FFFF0000");
    expect(styles).toContain("FF00FF00");
    expect(styles).toContain("FF0000FF");
    expect(styles).toContain('<cellXfs count="4">');
  });

  it("styles each cell by its palette slot and leaves blanks unstyled", () => {
    const sheet = text(entries.find((entry) => entry.name === "xl/worksheets/sheet1.xml")!.data);
    expect(sheet).toContain('<c r="A1" s="1"/>');
    expect(sheet).toContain('<c r="C1"/>');
    expect(sheet).toContain('<c r="A2" s="3"/>');
    expect(sheet).toContain('<col min="1" max="1" width="2.6"');
  });

  it("escapes the sheet name", () => {
    const workbook = text(readZip(buildColorXlsx({ ...spec, name: "a & b" })).find((entry) => entry.name === "xl/workbook.xml")!.data);
    expect(workbook).toContain('name="a &amp; b"');
  });

  it("clamps the grid to 256 columns", () => {
    const wide = buildColorXlsx({ name: "wide", columns: 999, rows: 1, colors: [] });
    const sheet = text(readZip(wide).find((entry) => entry.name === "xl/worksheets/sheet1.xml")!.data);
    expect(sheet).toContain('r="IV1"');
    expect(sheet).not.toContain('r="IW1"');
  });
});
