/**
 * JSON Lines helpers: one JSON value per line, which is what log dumps, exports
 * and stream tools produce.
 *
 * Blank lines are skipped, each line is parsed on its own so a bad line gets a
 * line number instead of killing the file, and CSV output takes the union of the
 * keys in first-seen order — enough for spreadsheet tools, and predictable.
 */

import { fail, ok, type ToolOutcome } from "./types";

export type JsonlResult = {
  rows: unknown[];
  total: number;
};

export function parseJsonl(text: string): ToolOutcome<JsonlResult> {
  const lines = text.split(/\r?\n/);
  const rows: unknown[] = [];
  let total = 0;

  for (let index = 0; index < lines.length; index += 1) {
    const trimmed = lines[index].trim();
    if (trimmed === "") continue;
    total += 1;
    try {
      rows.push(JSON.parse(trimmed));
    } catch (error) {
      return fail(`Line ${index + 1} is not valid JSON: ${(error as Error).message}`);
    }
  }

  return ok({ rows, total });
}

export function toJsonl(value: unknown): ToolOutcome<string> {
  const rows = Array.isArray(value) ? value : [value];
  const lines: string[] = [];
  for (let index = 0; index < rows.length; index += 1) {
    try {
      lines.push(JSON.stringify(rows[index]));
    } catch {
      return fail(`Row ${index + 1} cannot be written as JSON: it probably contains a circular reference.`);
    }
  }
  return ok(lines.join("\n"));
}

const csvCell = (value: unknown): string => {
  if (value === null || value === undefined) return "";
  let text: string;
  if (typeof value === "object") text = JSON.stringify(value);
  else text = String(value);
  if (/[",\r\n]/.test(text)) return `"${text.replace(/"/g, "\"\"")}"`;
  return text;
};

/** Turn JSON Lines into CSV: header is the union of keys, in first-seen order. */
export function jsonlToCsv(text: string, delimiter = ","): ToolOutcome<{ csv: string; columns: string[]; rows: number }> {
  const parsed = parseJsonl(text);
  if (!parsed.ok) return parsed;

  const columns: string[] = [];
  const seen = new Set<string>();
  for (const row of parsed.value.rows) {
    if (row && typeof row === "object" && !Array.isArray(row)) {
      for (const key of Object.keys(row as Record<string, unknown>)) {
        if (!seen.has(key)) {
          seen.add(key);
          columns.push(key);
        }
      }
    }
  }

  if (columns.length === 0) {
    const lines = parsed.value.rows.map((row) => csvCell(row));
    return ok({ csv: lines.join("\n"), columns: [], rows: lines.length });
  }

  const escapeHeader = (name: string) => (/[",\r\n]/.test(name) ? `"${name.replace(/"/g, "\"\"")}"` : name);
  const lines = [columns.map(escapeHeader).join(delimiter)];
  for (const row of parsed.value.rows) {
    const record = (row && typeof row === "object" ? row : {}) as Record<string, unknown>;
    lines.push(columns.map((column) => csvCell(record[column])).join(delimiter));
  }
  return ok({ csv: lines.join("\r\n"), columns, rows: parsed.value.rows.length });
}

export const JSONL_NOTES = [
  "One value per line; blank lines are ignored.",
  "A malformed line fails with its line number instead of producing a half-converted file.",
  "For CSV, nested objects and arrays are written as compact JSON in a single cell.",
];
