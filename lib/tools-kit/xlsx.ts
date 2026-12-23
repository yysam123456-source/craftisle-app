/**
 * Single-sheet .xlsx writer.
 *
 * An xlsx is a ZIP of XML; with a store-only writer this needs no dependency.
 * Strings go in as inline strings rather than a shared-strings table — one part
 * fewer to get wrong, and Excel, Numbers and LibreOffice all read them.
 */

import { unzip } from "./apk";
import { fail, ok, type ToolOutcome } from "./types";
import { buildZip } from "./zip";

export interface SheetSpec {
  name: string;
  rows: string[][];
}

export function buildXlsx(sheet: SheetSpec): Uint8Array {
  const encoder = new TextEncoder();
  const part = (text: string) => encoder.encode(text);
  const sheetName = sanitizeSheetName(sheet.name);

  const parts = [
    { name: "[Content_Types].xml", data: part(contentTypes()) },
    { name: "_rels/.rels", data: part(rootRels()) },
    { name: "xl/workbook.xml", data: part(workbook(sheetName)) },
    { name: "xl/_rels/workbook.xml.rels", data: part(workbookRels()) },
    { name: "xl/styles.xml", data: part(styles()) },
    { name: "xl/worksheets/sheet1.xml", data: part(sheetXml(sheet.rows)) },
  ];
  return buildZip(parts);
}

/** Excel rejects : \ / ? * [ ] and caps the name at 31 characters. */
export function sanitizeSheetName(name: string): string {
  const cleaned = name.replace(/[:\\/?*[\]]/g, " ").trim();
  return (cleaned || "Sheet1").slice(0, 31);
}

/** Column letters: 0 → A, 25 → Z, 26 → AA. */
export function columnName(index: number): string {
  let out = "";
  let value = index;
  while (value >= 0) {
    out = String.fromCharCode((value % 26) + 65) + out;
    value = Math.floor(value / 26) - 1;
  }
  return out;
}

function escapeXml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

/** Excel caps a cell's text at 32767 characters. */
function cellXml(ref: string, value: string): string {
  if (value === "") return "";
  const text = escapeXml(value.slice(0, 32767));
  return `<c r="${ref}" t="inlineStr"><is><t xml:space="preserve">${text}</t></is></c>`;
}

function sheetXml(rows: string[][]): string {
  const body = rows
    .map((row, rowIndex) => {
      const cells = row.map((value, columnIndex) => cellXml(`${columnName(columnIndex)}${rowIndex + 1}`, value)).join("");
      return `<row r="${rowIndex + 1}">${cells}</row>`;
    })
    .join("");
  return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><sheetData>${body}</sheetData></worksheet>`;
}

function contentTypes(): string {
  return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/></Types>`;
}

function rootRels(): string {
  return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>`;
}

function workbook(sheetName: string): string {
  return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets><sheet name="${escapeXml(sheetName)}" sheetId="1" r:id="rId1"/></sheets></workbook>`;
}

function workbookRels(): string {
  return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"/><Relationship Id="rId2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/></Relationships>`;
}

function styles(): string {
  // One font, one fill, one border, two formats: plain and bold (header row).
  return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><fonts count="2"><font><sz val="11"/><name val="Calibri"/></font><font><b/><sz val="11"/><name val="Calibri"/></font></fonts><fills count="2"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill></fills><borders count="1"><border><left/><right/><top/><bottom/><diagonal/></border></borders><cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs><cellXfs count="2"><xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/><xf numFmtId="0" fontId="1" fillId="0" borderId="0" xfId="0" applyFont="1"/></cellXfs><cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>`;
}

/* ------------------------------------------------------------------ *
 * Reading
 * ------------------------------------------------------------------ */

export interface WorkbookSheet {
  name: string;
  /** Row-major cell text. Empty cells become "". */
  rows: string[][];
}

export interface Workbook {
  sheets: WorkbookSheet[];
}

function decodeXml(text: string): string {
  return text
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&#(\d+);/g, (_, code: string) => String.fromCodePoint(Number(code)))
    .replace(/&#x([0-9a-fA-F]+);/g, (_, code: string) => String.fromCodePoint(parseInt(code, 16)))
    .replace(/&amp;/g, "&");
}

function textOfRuns(xml: string): string {
  const runs = xml.match(/<t(?:\s[^>]*)?>([\s\S]*?)<\/t>/g) ?? [];
  return runs.map((run) => decodeXml(run.replace(/<[^>]+>/g, ""))).join("");
}

/** "B12" → 1 (zero-based column). */
export function columnIndex(ref: string): number {
  const letters = /^[A-Z]+/i.exec(ref)?.[0]?.toUpperCase() ?? "A";
  let value = 0;
  for (const letter of letters) value = value * 26 + (letter.charCodeAt(0) - 64);
  return value - 1;
}

function parseSheetXml(xml: string, shared: string[]): string[][] {
  const rows: string[][] = [];
  const rowBlocks = xml.match(/<row\b[^>]*>[\s\S]*?<\/row>|<row\b[^>]*\/>/g) ?? [];

  rowBlocks.forEach((block, fallbackIndex) => {
    const rowNumber = Number(/\br="(\d+)"/.exec(block)?.[1] ?? fallbackIndex + 1) - 1;
    const cells: string[] = [];
    const cellRe = /<c\b([^>]*?)(?:\/>|>([\s\S]*?)<\/c>)/g;
    let match: RegExpExecArray | null;

    while ((match = cellRe.exec(block))) {
      const attrs = match[1] ?? "";
      const body = match[2] ?? "";
      const ref = /\br="([A-Z]+\d+)"/i.exec(attrs)?.[1];
      const column = ref ? columnIndex(ref) : cells.length;
      const type = /\bt="([^"]+)"/.exec(attrs)?.[1] ?? "";

      let value = "";
      if (type === "s") {
        const index = Number(/<v>([\s\S]*?)<\/v>/.exec(body)?.[1] ?? "");
        value = shared[index] ?? "";
      } else if (type === "inlineStr") {
        value = textOfRuns(/<is>([\s\S]*?)<\/is>/.exec(body)?.[1] ?? body);
      } else if (type === "b") {
        value = /<v>([\s\S]*?)<\/v>/.exec(body)?.[1] === "1" ? "1" : "0";
      } else if (type === "str" || type === "e" || type === "d") {
        value = decodeXml(/<v>([\s\S]*?)<\/v>/.exec(body)?.[1] ?? "");
      } else {
        value = decodeXml(/<v>([\s\S]*?)<\/v>/.exec(body)?.[1] ?? "");
      }

      while (cells.length < column) cells.push("");
      cells[column] = value;
    }

    while (rows.length < rowNumber) rows.push([]);
    rows[rowNumber] = cells;
  });

  return rows;
}

/** Read an .xlsx into sheets of cell text (shared strings and inline strings). */
export async function readXlsx(bytes: Uint8Array): Promise<ToolOutcome<Workbook>> {
  const archive = await unzip(bytes);
  if (!archive.ok) return { ok: false, issues: archive.issues.map((message) => ({ message })) };

  const files = new Map<string, Uint8Array>();
  for (const entry of archive.entries) files.set(entry.name.replace(/^\//, ""), entry.data);

  const decoder = new TextDecoder("utf-8");
  const readText = (name: string): string | null => {
    const data = files.get(name);
    return data ? decoder.decode(data) : null;
  };

  const workbookXml = readText("xl/workbook.xml");
  if (!workbookXml) return fail("不是 .xlsx：缺 xl/workbook.xml（旧版 .xls 或加密文件读不了）。");

  const shared: string[] = [];
  const sharedXml = readText("xl/sharedStrings.xml");
  if (sharedXml) {
    for (const block of sharedXml.match(/<si>[\s\S]*?<\/si>/g) ?? []) shared.push(textOfRuns(block));
  }

  const rels = new Map<string, string>();
  for (const rel of readText("xl/_rels/workbook.xml.rels")?.match(/<Relationship\b[^>]*\/?>/g) ?? []) {
    const id = /\bId="([^"]+)"/.exec(rel)?.[1];
    const target = /\bTarget="([^"]+)"/.exec(rel)?.[1];
    if (id && target) rels.set(id, target.replace(/^\.?\//, "").replace(/^xl\//, ""));
  }

  const sheets: WorkbookSheet[] = [];
  let position = 0;
  for (const tag of workbookXml.match(/<sheet\b[^>]*\/?>/g) ?? []) {
    position += 1;
    const name = decodeXml(/\bname="([^"]*)"/.exec(tag)?.[1] ?? `Sheet${position}`);
    const relId = /\br:id="([^"]+)"/.exec(tag)?.[1];
    const target = (relId ? rels.get(relId) : null) ?? `worksheets/sheet${position}.xml`;
    const xml = readText(`xl/${target}`) ?? readText(`xl/worksheets/sheet${position}.xml`);
    if (!xml) continue;
    sheets.push({ name, rows: parseSheetXml(xml, shared) });
  }

  if (!sheets.length) return fail("找到了工作簿结构，但没有任何可读的工作表。");
  return ok({ sheets });
}

/* ------------------------------------------------------------------ *
 * Comparing
 * ------------------------------------------------------------------ */

export interface CellChange {
  sheet: string;
  ref: string;
  before: string;
  after: string;
}

export interface WorkbookDiff {
  changedCells: CellChange[];
  addedSheets: string[];
  removedSheets: string[];
  identical: boolean;
}

function cellRef(row: number, column: number): string {
  return `${columnName(column)}${row + 1}`;
}

/** Cell-by-cell comparison, sheet by sheet, trimmed of trailing empties. */
export function diffWorkbooks(before: Workbook, after: Workbook): WorkbookDiff {
  const beforeNames = new Set(before.sheets.map((sheet) => sheet.name));
  const afterNames = new Set(after.sheets.map((sheet) => sheet.name));
  const changedCells: CellChange[] = [];

  for (const sheet of before.sheets) {
    const counterpart = after.sheets.find((candidate) => candidate.name === sheet.name);
    if (!counterpart) continue;
    const height = Math.max(sheet.rows.length, counterpart.rows.length);
    for (let row = 0; row < height; row += 1) {
      const left = sheet.rows[row] ?? [];
      const right = counterpart.rows[row] ?? [];
      const width = Math.max(left.length, right.length);
      for (let column = 0; column < width; column += 1) {
        const a = (left[column] ?? "").trim();
        const b = (right[column] ?? "").trim();
        if (a !== b) changedCells.push({ sheet: sheet.name, ref: cellRef(row, column), before: a, after: b });
      }
    }
  }

  const addedSheets = after.sheets.filter((sheet) => !beforeNames.has(sheet.name)).map((sheet) => sheet.name);
  const removedSheets = before.sheets.filter((sheet) => !afterNames.has(sheet.name)).map((sheet) => sheet.name);

  return {
    changedCells,
    addedSheets,
    removedSheets,
    identical: !changedCells.length && !addedSheets.length && !removedSheets.length,
  };
}

/** Markdown summary of a workbook diff. */
export function diffWorkbookReport(diff: WorkbookDiff, beforeLabel: string, afterLabel: string): string {
  const lines = [
    "# 工作簿差异",
    "",
    `- 旧：${beforeLabel}`,
    `- 新：${afterLabel}`,
    `- 变化单元格 ${diff.changedCells.length} 个${diff.addedSheets.length ? ` · 新增表 ${diff.addedSheets.join("、")}` : ""}${diff.removedSheets.length ? ` · 删除表 ${diff.removedSheets.join("、")}` : ""}`,
  ];
  if (!diff.changedCells.length) {
    lines.push("", "没有单元格内容变化。");
  } else {
    lines.push("", "| 表 | 单元格 | 旧值 | 新值 |", "| --- | --- | --- | --- |");
    for (const change of diff.changedCells.slice(0, 500)) {
      const escape = (text: string) => text.replace(/\|/g, "\\|");
      lines.push(`| ${change.sheet} | ${change.ref} | ${escape(change.before)} | ${escape(change.after)} |`);
    }
    if (diff.changedCells.length > 500) lines.push(`| … | | 还有 ${diff.changedCells.length - 500} 处 | |`);
  }
  return lines.join("\n");
}

/* ------------------------------------------------------------------ *
 * Splitting
 * ------------------------------------------------------------------ */

export interface SplitGroup {
  /** Value of the key column, or "(空)" when it was blank. */
  key: string;
  /** Header row (when present) followed by the group's own rows. */
  rows: string[][];
}

/**
 * Group a sheet's rows by one column. Grouping is exact on the trimmed cell
 * text, and the header row is repeated in every group so each file stands alone.
 */
export function splitSheet(rows: string[][], column: number, hasHeader = true): SplitGroup[] {
  if (!rows.length) return [];
  const header = hasHeader ? rows[0] : null;
  const body = hasHeader ? rows.slice(1) : rows;
  const groups = new Map<string, string[][]>();

  for (const row of body) {
    if (!row.some((cell) => (cell ?? "").trim().length > 0)) continue;
    const raw = (row[column] ?? "").trim();
    const key = raw || "(空)";
    const bucket = groups.get(key) ?? [];
    bucket.push(row);
    groups.set(key, bucket);
  }

  return [...groups.entries()]
    .sort((a, b) => a[0].localeCompare(b[0], "zh-Hans-CN"))
    .map(([key, bucket]) => ({ key, rows: header ? [header, ...bucket] : bucket }));
}

/** A file name that survives every OS: no path separators, no reserved characters. */
export function safeFileName(text: string, fallback = "sheet"): string {
  const cleaned = text
    .replace(/[\\/:*?"<>|\u0000-\u001f]/g, "_")
    .replace(/^\.+/, "")
    .trim()
    .slice(0, 80);
  return cleaned || fallback;
}
