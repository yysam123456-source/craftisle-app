/**
 * Colour-grid .xlsx writer: one filled cell per pixel, no text.
 *
 * Built on the same store-only ZIP writer as `xlsx.ts`, but with a fill per
 * distinct colour and a cell style table that points at them. Useful for
 * turning a small image into a pixel grid you can edit in a spreadsheet.
 */

import { buildZip } from "./zip";
import { columnName, sanitizeSheetName } from "./xlsx";
import { hexToRgb, rgbToHex } from "./pattern";

export interface ColorSheetSpec {
  name: string;
  columns: number;
  rows: number;
  /** Row-major "#rrggbb" values; empty string leaves the cell unstyled. */
  colors: string[];
}

export interface ColorSheetPlan {
  /** Distinct colours in first-seen order, normalised to lowercase hex. */
  palette: string[];
  /** Style index per cell (0 = no fill). */
  styles: number[];
}

/** First-seen colour order keeps the style table deterministic. */
export function planColorSheet(colors: string[]): ColorSheetPlan {
  const palette: string[] = [];
  const index = new Map<string, number>();
  const styles = colors.map((raw) => {
    if (!raw) return 0;
    const hex = rgbToHex(hexToRgb(raw)).toLowerCase();
    let slot = index.get(hex);
    if (slot === undefined) {
      palette.push(hex);
      slot = palette.length; // style 0 is "no fill"
      index.set(hex, slot);
    }
    return slot;
  });
  return { palette, styles };
}

const HEADER = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n';

function zipColorPart(hex: string): string {
  return hex.replace("#", "").toUpperCase().padStart(6, "0");
}

export function buildColorXlsx(spec: ColorSheetSpec): Uint8Array {
  const encoder = new TextEncoder();
  const part = (text: string) => encoder.encode(text);
  const sheetName = sanitizeSheetName(spec.name);
  const columns = Math.max(1, Math.min(256, Math.round(spec.columns)));
  const rows = Math.max(1, Math.min(4096, Math.round(spec.rows)));
  const plan = planColorSheet(spec.colors.slice(0, columns * rows));

  const parts = [
    { name: "[Content_Types].xml", data: part(contentTypes()) },
    { name: "_rels/.rels", data: part(rootRels()) },
    { name: "xl/workbook.xml", data: part(workbook(sheetName)) },
    { name: "xl/_rels/workbook.xml.rels", data: part(workbookRels()) },
    { name: "xl/styles.xml", data: part(styles(plan.palette)) },
    { name: "xl/worksheets/sheet1.xml", data: part(sheetXml(plan.styles, columns, rows)) },
  ];
  return buildZip(parts);
}

function cellXml(ref: string, style: number): string {
  return style === 0 ? `<c r="${ref}"/>` : `<c r="${ref}" s="${style}"/>`;
}

function sheetXml(styles: number[], columns: number, rows: number): string {
  const body: string[] = [];
  for (let row = 0; row < rows; row += 1) {
    const cells: string[] = [];
    for (let col = 0; col < columns; col += 1) {
      cells.push(cellXml(`${columnName(col)}${row + 1}`, styles[row * columns + col] ?? 0));
    }
    body.push(`<row r="${row + 1}" ht="15" customHeight="1">${cells.join("")}</row>`);
  }
  const cols = Array.from({ length: columns }, (_, index) => `<col min="${index + 1}" max="${index + 1}" width="2.6" customWidth="1"/>`).join("");
  return `${HEADER}<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><cols>${cols}</cols><sheetData>${body.join("")}</sheetData></worksheet>`;
}

function styles(palette: string[]): string {
  // fills[0] = none, fills[1] = gray125 (both required by Excel), then one solid
  // fill per palette colour. cellXfs[0] is the default, [n] is palette[n-1].
  const fills =
    '<fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill>' +
    palette.map((hex) => `<fill><patternFill patternType="solid"><fgColor rgb="FF${zipColorPart(hex)}"/><bgColor indexed="64"/></patternFill></fill>`).join("");
  const xfs =
    '<xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/>' +
    palette
      .map((_, index) => `<xf numFmtId="0" fontId="0" fillId="${index + 2}" borderId="0" xfId="0" applyFill="1"/>`)
      .join("");
  return `${HEADER}<styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><fonts count="1"><font><sz val="11"/><name val="Calibri"/></font></fonts><fills count="${palette.length + 2}">${fills}</fills><borders count="1"><border><left/><right/><top/><bottom/><diagonal/></border></borders><cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs><cellXfs count="${palette.length + 1}">${xfs}</cellXfs><cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>`;
}

function contentTypes(): string {
  return `${HEADER}<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/></Types>`;
}

function rootRels(): string {
  return `${HEADER}<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>`;
}

function workbook(sheetName: string): string {
  return `${HEADER}<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets><sheet name="${sheetName.replace(/&/g, "&amp;").replace(/</g, "&lt;")}" sheetId="1" r:id="rId1"/></sheets></workbook>`;
}

function workbookRels(): string {
  return `${HEADER}<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"/><Relationship Id="rId2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/></Relationships>`;
}
