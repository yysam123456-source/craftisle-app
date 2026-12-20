/**
 * Merge several CSV files vertically, aligning them by the UNION of their
 * header rows (not by column position).
 *
 * Reuses `parseCsv` / `stringifyCsv` from lib/csv-studio.ts so a file that
 * works in CSV Studio behaves identically here.
 *
 * Aligning by header name rather than by index is the whole point: export
 * column order changes when someone adds a column in Excel, and a positional
 * merge silently mixes up values.
 */

import { parseCsv, stringifyCsv, type CsvData } from "@/lib/csv-studio";
import { fail, ok, type ToolOutcome } from "./types";

export interface CsvSource {
  name: string;
  text: string;
}

export interface MergeOptions {
  /** Add a `__source_file` column recording which file each row came from. */
  keepSourceColumn?: boolean;
  /** Drop rows that are completely empty. */
  dropEmptyRows?: boolean;
  /** Force a delimiter instead of auto-detecting per file. */
  delimiter?: string;
}

export interface MergeResult {
  csv: string;
  headers: string[];
  rowCount: number;
  warnings: string[];
  fileCount: number;
}

/** Merge files by header union. */
export function mergeCsvFiles(
  sources: CsvSource[],
  options: MergeOptions = {}
): ToolOutcome<MergeResult> {
  if (sources.length === 0) {
    return fail("Add at least one CSV file to merge.");
  }

  const parsed: { name: string; data: CsvData }[] = [];
  const warnings: string[] = [];

  for (const source of sources) {
    if (!source.text.trim()) {
      warnings.push(`"${source.name}" is empty and was skipped.`);
      continue;
    }
    const data = parseCsv(source.text, options.delimiter);
    if (data.headers.length === 0) {
      warnings.push(`"${source.name}" has no header row and was skipped.`);
      continue;
    }
    parsed.push({ name: source.name, data });
  }

  if (parsed.length === 0) {
    return fail("None of the files contained a readable header row.");
  }

  // Union of headers in first-seen order.
  const headers: string[] = [];
  const seen = new Set<string>();
  for (const { data } of parsed) {
    for (const header of data.headers) {
      const key = header.trim();
      if (!key || seen.has(key)) continue;
      seen.add(key);
      headers.push(key);
    }
  }

  // Warn about columns that are missing from some files — a silent blank
  // column is the usual reason a merged file looks wrong.
  for (const { name, data } of parsed) {
    const present = new Set(data.headers.map((header) => header.trim()));
    const missing = headers.filter((header) => !present.has(header));
    if (missing.length > 0 && missing.length < headers.length) {
      warnings.push(`"${name}" is missing the column(s): ${missing.join(", ")}.`);
    }
  }

  const outputHeaders = options.keepSourceColumn ? ["__source_file", ...headers] : [...headers];
  const rows: string[][] = [];

  for (const { name, data } of parsed) {
    const indexByHeader = new Map<string, number>();
    data.headers.forEach((header, index) => {
      const key = header.trim();
      if (!indexByHeader.has(key)) indexByHeader.set(key, index);
    });

    for (const row of data.rows) {
      if (options.dropEmptyRows !== false && row.every((cell) => cell.trim() === "")) continue;
      const aligned = headers.map((header) => {
        const index = indexByHeader.get(header);
        return index === undefined ? "" : (row[index] ?? "");
      });
      rows.push(options.keepSourceColumn ? [name, ...aligned] : aligned);
    }
  }

  if (rows.length === 0) {
    return fail("The files had headers but no data rows, so there is nothing to merge.");
  }

  const merged = stringifyCsv({ headers: outputHeaders, rows, delimiter: "," });

  return ok({
    csv: merged,
    headers: outputHeaders,
    rowCount: rows.length,
    warnings,
    fileCount: parsed.length,
  });
}
