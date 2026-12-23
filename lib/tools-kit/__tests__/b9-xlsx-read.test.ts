import { describe, expect, it } from "vitest";
import { buildXlsx, diffWorkbooks, diffWorkbookReport, readXlsx, safeFileName, splitSheet, type Workbook } from "../xlsx";
import { buildZip } from "../zip";

function sheetXml(rows: string[][], shared: boolean): string {
  const body = rows
    .map((row, rowIndex) => {
      const cells = row
        .map((cell, columnIndex) => {
          const ref = `${String.fromCharCode(65 + columnIndex)}${rowIndex + 1}`;
          if (shared) return `<c r="${ref}" t="s"><v>${cell}</v></c>`;
          return `<c r="${ref}" t="inlineStr"><is><t>${cell}</t></is></c>`;
        })
        .join("");
      return `<row r="${rowIndex + 1}">${cells}</row>`;
    })
    .join("");
  return `<?xml version="1.0"?><worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><sheetData>${body}</sheetData></worksheet>`;
}

describe("xlsx reading", () => {
  it("round-trips a workbook written by buildXlsx", async () => {
    const rows = [
      ["名称", "数量", "单价"],
      ["螺丝", "12", "0.35"],
      ["垫片", "40", "0.02"],
    ];
    const bytes = buildXlsx({ name: "库存", rows });
    const read = await readXlsx(bytes);
    if (!read.ok) throw new Error(read.issues[0].message);
    expect(read.value.sheets).toHaveLength(1);
    expect(read.value.sheets[0].name).toBe("库存");
    expect(read.value.sheets[0].rows).toEqual(rows);
  });

  it("reads shared strings", async () => {
    const shared = `<sst xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><si><t>苹果</t></si><si><t>香蕉</t></si></sst>`;
    const xml = `<?xml version="1.0"?><worksheet><sheetData><row r="1"><c r="A1" t="s"><v>0</v></c><c r="B1" t="s"><v>1</v></c></row><row r="2"><c r="A2"><v>3</v></c><c r="C2" t="s"><v>1</v></c></row></sheetData></worksheet>`;
    const workbook = `<?xml version="1.0"?><workbook xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets><sheet name="水果" sheetId="1" r:id="rId1"/></sheets></workbook>`;
    const rels = `<?xml version="1.0"?><Relationships><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"/></Relationships>`;
    const encoder = new TextEncoder();
    const bytes = buildZip([
      { name: "xl/workbook.xml", data: encoder.encode(workbook) },
      { name: "xl/_rels/workbook.xml.rels", data: encoder.encode(rels) },
      { name: "xl/sharedStrings.xml", data: encoder.encode(shared) },
      { name: "xl/worksheets/sheet1.xml", data: encoder.encode(xml) },
    ]);

    const read = await readXlsx(bytes);
    if (!read.ok) throw new Error(read.issues[0].message);
    expect(read.value.sheets[0].rows[0]).toEqual(["苹果", "香蕉"]);
    expect(read.value.sheets[0].rows[1]).toEqual(["3", "", "香蕉"]);
  });

  it("rejects files that are not xlsx", async () => {
    const encoder = new TextEncoder();
    const bytes = buildZip([{ name: "readme.txt", data: encoder.encode("hi") }]);
    const read = await readXlsx(bytes);
    expect(read.ok).toBe(false);
    if (!read.ok) expect(read.issues[0].message).toContain("不是 .xlsx");
  });
});

describe("xlsx diff", () => {
  const before: Workbook = {
    sheets: [{ name: "合同", rows: [["编号", "金额"], ["A-1", "1000"], ["A-2", "2000"]] }],
  };
  const after: Workbook = {
    sheets: [
      { name: "合同", rows: [["编号", "金额"], ["A-1", "1200"], ["A-3", "2000"]] },
      { name: "附件", rows: [["x"]] },
    ],
  };

  it("reports changed cells and sheet additions", () => {
    const diff = diffWorkbooks(before, after);
    expect(diff.addedSheets).toEqual(["附件"]);
    expect(diff.removedSheets).toEqual([]);
    expect(diff.changedCells).toEqual([
      { sheet: "合同", ref: "B2", before: "1000", after: "1200" },
      { sheet: "合同", ref: "A3", before: "A-2", after: "A-3" },
    ]);
    expect(diff.identical).toBe(false);
    const report = diffWorkbookReport(diff, "旧.xlsx", "新.xlsx");
    expect(report).toContain("变化单元格 2 个");
    expect(report).toContain("| 合同 | B2 | 1000 | 1200 |");
  });

  it("treats identical workbooks as identical", () => {
    const diff = diffWorkbooks(before, before);
    expect(diff.identical).toBe(true);
    expect(diffWorkbookReport(diff, "a", "b")).toContain("没有单元格内容变化");
  });
});

describe("xlsx split", () => {
  it("groups by a column and repeats the header", () => {
    const rows = [
      ["区域", "客户"],
      ["华东", "甲"],
      ["华北", "乙"],
      ["华东", "丙"],
      ["", "丁"],
    ];
    const groups = splitSheet(rows, 0);
    expect(groups.map((group) => group.key)).toEqual(["(空)", "华北", "华东"]);
    expect(groups[2].rows).toEqual([["区域", "客户"], ["华东", "甲"], ["华东", "丙"]]);
  });

  it("can split without a header", () => {
    const groups = splitSheet([["a", "1"], ["b", "2"], ["a", "3"]], 0, false);
    expect(groups.find((group) => group.key === "a")?.rows).toEqual([["a", "1"], ["a", "3"]]);
  });

  it("sanitises file names", () => {
    expect(safeFileName("华东/客户:甲")).toBe("华东_客户_甲");
    expect(safeFileName("   ")).toBe("sheet");
  });
});
