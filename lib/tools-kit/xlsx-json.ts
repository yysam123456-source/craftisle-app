/**
 * Workbook → JSON shapes.
 *
 * Pure so the coercion rules can be tested: "12" is a number, "012" is an account
 * number, and a date serial stays exactly as stored.
 */

export type JsonShape = "records" | "matrix";

/** Only whole-cell, unambiguous numerics: no dates, no leading zeros. */
export function coerceCell(raw: string): unknown {
  const text = raw.trim();
  if (text === "") return "";
  if (/^-?(0|[1-9]\d{0,14})(\.\d+)?$/.test(text)) return Number(text);
  if (text === "true") return true;
  if (text === "false") return false;
  return raw;
}

/** First row is the header; blank headers become column_N so keys stay unique. */
export function sheetToRecords(rows: string[][], coerce: boolean): Record<string, unknown>[] {
  if (rows.length === 0) return [];
  const header = rows[0].map((cell, index) => cell.trim() || `column_${index + 1}`);
  return rows.slice(1).map((row) => {
    const record: Record<string, unknown> = {};
    header.forEach((key, index) => {
      record[key] = coerce ? coerceCell(row[index] ?? "") : (row[index] ?? "");
    });
    return record;
  });
}

export function sheetToMatrix(rows: string[][], coerce: boolean): unknown[][] {
  return rows.map((row) => row.map((cell) => (coerce ? coerceCell(cell) : cell)));
}
