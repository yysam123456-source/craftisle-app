import { describe, expect, it } from "vitest";
import { buildZip, crc32, readZip } from "../zip";
import { buildXlsx, columnName, sanitizeSheetName } from "../xlsx";

describe("crc32", () => {
  it("matches the standard check value", () => {
    expect(crc32(new TextEncoder().encode("123456789"))).toBe(0xcbf43926);
  });

  it("is 0 for empty input", () => {
    expect(crc32(new Uint8Array())).toBe(0);
  });
});

describe("zip writer", () => {
  it("round-trips entries, including a non-ASCII name", () => {
    const zip = buildZip([
      { name: "a.txt", data: new TextEncoder().encode("hello") },
      { name: "目录/b.txt", data: new Uint8Array([1, 2, 3]) },
    ]);
    const entries = readZip(zip);
    expect(entries.map((entry) => entry.name)).toEqual(["a.txt", "目录/b.txt"]);
    expect(new TextDecoder().decode(entries[0].data)).toBe("hello");
    expect(Array.from(entries[1].data)).toEqual([1, 2, 3]);
  });

  it("starts with the local header and ends with the end record", () => {
    const zip = buildZip([{ name: "x", data: new Uint8Array([9]) }]);
    const view = new DataView(zip.buffer);
    expect(view.getUint32(0, true)).toBe(0x04034b50);
    expect(view.getUint32(zip.length - 22, true)).toBe(0x06054b50);
    expect(view.getUint16(zip.length - 14, true)).toBe(1); // entry count
  });

  it("refuses an empty archive", () => {
    expect(() => buildZip([])).toThrow(/至少要有一个/);
  });
});

describe("xlsx writer", () => {
  it("writes the six parts a reader needs", () => {
    const xlsx = buildXlsx({ name: "表单", rows: [["字段", "值"]] });
    const names = readZip(xlsx).map((entry) => entry.name);
    expect(names).toEqual([
      "[Content_Types].xml",
      "_rels/.rels",
      "xl/workbook.xml",
      "xl/_rels/workbook.xml.rels",
      "xl/styles.xml",
      "xl/worksheets/sheet1.xml",
    ]);
  });

  it("places strings in A1/B1 and escapes XML", () => {
    const xlsx = buildXlsx({ name: "S", rows: [["a&b", "<c>"]] });
    const sheet = readZip(xlsx).find((entry) => entry.name.endsWith("sheet1.xml"))!;
    const xml = new TextDecoder().decode(sheet.data);
    expect(xml).toContain('r="A1"');
    expect(xml).toContain('r="B1"');
    expect(xml).toContain("a&amp;b");
    expect(xml).toContain("&lt;c&gt;");
  });

  it("keeps the sheet name legal for Excel", () => {
    expect(sanitizeSheetName("a/b:c")).toBe("a b c");
    expect(sanitizeSheetName("")).toBe("Sheet1");
    expect(sanitizeSheetName("x".repeat(50))).toHaveLength(31);
  });

  it("maps column indexes past Z", () => {
    expect(columnName(0)).toBe("A");
    expect(columnName(25)).toBe("Z");
    expect(columnName(26)).toBe("AA");
    expect(columnName(701)).toBe("ZZ");
  });
});
