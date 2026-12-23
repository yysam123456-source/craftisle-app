import { describe, expect, it } from "vitest";
import { PDFDocument, StandardFonts } from "pdf-lib";
import { buildFillablePdf, fieldsToCsv, listFormFields, parseFieldSpec } from "../pdf-form";
import { cellsToText, notebookToPdf, parseNotebook, wrapText } from "../ipynb";
import { describeAttachments, extractAttachment, listAttachments } from "../pdf-attachments";

describe("field spec", () => {
  it("parses labels, kinds and choices", () => {
    const specs = parseFieldSpec("姓名 | text\n同意条款 | checkbox\n部门 | choice | 技术/销售/财务");
    expect(specs).toHaveLength(3);
    expect(specs[1].kind).toBe("checkbox");
    expect(specs[2].options).toEqual(["技术", "销售", "财务"]);
  });

  it("treats a bare label as a text field and skips comments", () => {
    const specs = parseFieldSpec("# 说明\n邮箱");
    expect(specs).toEqual([{ label: "邮箱", kind: "text", options: [] }]);
  });

  it("refuses duplicate names, because the name is the key", () => {
    expect(() => parseFieldSpec("年龄 | text\n年龄 | text")).toThrow(/重复/);
  });

  it("refuses a dropdown with no options", () => {
    expect(() => parseFieldSpec("城市 | choice")).toThrow(/没有给出选项/);
  });

  it("refuses an empty spec", () => {
    expect(() => parseFieldSpec("\n\n")).toThrow(/没有解析到/);
  });
});

describe("building a form", () => {
  it("places every field and reads them back with their types", async () => {
    const specs = parseFieldSpec("姓名 | text\n同意条款 | checkbox\n部门 | choice | 技术/销售");
    const built = await buildFillablePdf(specs, { title: "入职登记" });
    expect(built.fields).toBe(3);
    expect(built.pages).toBe(1);
    // The standard fonts are Latin-1 only, so CJK captions are reported.
    expect(built.unprintableLabels).toEqual(["标题：入职登记", "姓名", "同意条款", "部门"]);

    const fields = await listFormFields(built.bytes);
    expect(fields.map((field) => field.name)).toEqual(["姓名", "同意条款", "部门"]);
    expect(fields.map((field) => field.type)).toEqual(["TextField", "CheckBox", "Dropdown"]);
    expect(fields.every((field) => field.value === "")).toBe(true);
  });

  it("flows onto a second page when the fields run long", async () => {
    const specs = parseFieldSpec(Array.from({ length: 20 }, (_, i) => `字段${i + 1}`).join("\n"));
    const built = await buildFillablePdf(specs);
    expect(built.pages).toBeGreaterThan(1);
    expect(built.fields).toBe(20);
  });

  it("writes a CSV that quotes embedded commas and quotes", () => {
    const csv = fieldsToCsv([{ name: "备注", type: "TextField", value: 'a,b "c"' }]);
    expect(csv.split("\r\n")[0]).toBe("字段,类型,当前值");
    expect(csv).toContain('"a,b ""c"""');
  });
});

describe("notebook parsing", () => {
  const nb = JSON.stringify({
    nbformat: 4,
    metadata: { kernelspec: { display_name: "Python 3" } },
    cells: [
      { cell_type: "markdown", source: ["# Title\n", "Intro"] },
      { cell_type: "code", source: "print(1)", outputs: [{ text: ["1\n"] }] },
      { cell_type: "code", source: "2+2", outputs: [{ data: { "text/plain": "4" } }] },
    ],
  });

  it("joins array and string sources the same way", () => {
    const notebook = parseNotebook(nb);
    expect(notebook.cells[0].source).toBe("# Title\nIntro");
    expect(notebook.cells[1].source).toBe("print(1)");
    expect(notebook.kernel).toBe("Python 3");
  });

  it("collects stream and text/plain outputs", () => {
    const notebook = parseNotebook(nb);
    expect(notebook.cells[1].outputs).toBe("1");
    expect(notebook.cells[2].outputs).toBe("4");
  });

  it("rejects JSON that is not a notebook", () => {
    expect(() => parseNotebook("{")).toThrow(/JSON/);
    expect(() => parseNotebook('{"a":1}')).toThrow(/cells/);
  });

  it("produces a readable text dump", () => {
    const text = cellsToText(parseNotebook(nb));
    expect(text).toContain("[markdown] cell 1");
    expect(text).toContain("--- output ---");
  });
});

describe("text wrapping", () => {
  const measure = (sample: string) => sample.length;

  it("keeps a short line intact", () => {
    expect(wrapText("hello", 20, measure)).toEqual(["hello"]);
  });

  it("breaks on spaces", () => {
    expect(wrapText("one two three", 8, measure)).toEqual(["one two", "three"]);
  });

  it("hard-splits a token longer than the line", () => {
    expect(wrapText("abcdefghij", 4, measure)).toEqual(["abcd", "efgh", "ij"]);
  });

  it("preserves blank lines as blank lines", () => {
    expect(wrapText("a\n\nb", 10, measure)).toEqual(["a", "", "b"]);
  });
});

describe("notebook to pdf", () => {
  it("renders cells into a real PDF and counts them", async () => {
    const notebook = parseNotebook(
      JSON.stringify({
        nbformat: 4,
        cells: [
          { cell_type: "markdown", source: "Intro" },
          { cell_type: "code", source: "x = 1" },
          { cell_type: "code", source: "   " },
        ],
      }),
    );
    const result = await notebookToPdf(notebook, { title: "Demo" });
    expect(result.codeCells).toBe(1);
    expect(result.markdownCells).toBe(1);
    expect(result.skipped).toBe(1);
    const reopened = await PDFDocument.load(result.bytes);
    expect(reopened.getPageCount()).toBe(result.pages);
    expect(reopened.getPageCount()).toBeGreaterThan(0);
  });

  it("paginates a long notebook", async () => {
    const notebook = parseNotebook(
      JSON.stringify({
        nbformat: 4,
        cells: Array.from({ length: 60 }, (_, i) => ({ cell_type: "code", source: `line ${i}\n`.repeat(3) })),
      }),
    );
    const result = await notebookToPdf(notebook);
    expect(result.pages).toBeGreaterThan(1);
  });
});

describe("attachments", () => {
  async function pdfWithAttachment(): Promise<Uint8Array> {
    const doc = await PDFDocument.create();
    const font = await doc.embedFont(StandardFonts.Helvetica);
    const page = doc.addPage();
    page.drawText("report", { x: 40, y: 700, size: 12, font });
    await doc.attach(new TextEncoder().encode("a,b\n1,2\n"), "data.csv", {
      mimeType: "text/csv",
      description: "source data",
    });
    return new Uint8Array(await doc.save());
  }

  it("finds an embedded file by name", async () => {
    const list = await listAttachments(await pdfWithAttachment());
    expect(list).toHaveLength(1);
    expect(list[0].name).toBe("data.csv");
    expect(list[0].size).toBeGreaterThan(0);
  });

  it("extracts its bytes unchanged", async () => {
    const bytes = await pdfWithAttachment();
    const extracted = await extractAttachment(bytes, "data.csv");
    expect(new TextDecoder().decode(extracted)).toBe("a,b\n1,2\n");
  });

  it("says plainly when there is nothing inside", async () => {
    const doc = await PDFDocument.create();
    doc.addPage();
    const list = await listAttachments(new Uint8Array(await doc.save()));
    expect(list).toEqual([]);
    expect(describeAttachments(list)).toContain("没有嵌入附件");
  });

  it("errors on a missing name instead of returning empty bytes", async () => {
    await expect(extractAttachment(await pdfWithAttachment(), "nope.txt")).rejects.toThrow(/没有名为/);
  });
});
