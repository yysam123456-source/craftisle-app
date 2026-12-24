"use client";

/**
 * Excel → JSON.
 *
 * The workbook is parsed in the tab (a shared ZIP + XML reader, no SheetJS), then
 * flattened into JSON. Two shapes cover almost every real request:
 *   - records: header row becomes keys, one object per row — what an API wants;
 *   - matrix: the raw rows, header included — what a spreadsheet-shaped pipeline
 *     wants, and the only shape that survives duplicate or blank headers.
 *
 * Numbers are coerced only when the whole cell looks numeric and the user kept
 * the switch on: turning an account number into 1234567890123 loses its leading
 * zeros, and dates are stored as serial numbers in the file, so guessing there
 * would quietly rewrite them.
 */

import { useMemo, useState } from "react";
import { FileDropShell } from "@/components/tools/shells/FileDropShell";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { downloadBlob } from "@/lib/tools-kit/download";
import { readXlsx, type Workbook } from "@/lib/tools-kit/xlsx";
import { MAX_BYTES } from "@/lib/tools-kit/types";
import {
  coerceCell,
  sheetToMatrix,
  sheetToRecords,
  type JsonShape,
} from "@/lib/tools-kit/xlsx-json";

type Shape = JsonShape;

interface Parsed {
  workbook: Workbook;
  sheet: string;
}

export default function ExcelToJsonTool() {
  return (
    <FileDropShell
      accept=".xlsx,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
      maxBytes={MAX_BYTES.csv}
      maxFiles={1}
      instructions="Drop an .xlsx workbook and get JSON. Every sheet is read; pick one to convert, or take them all as an object keyed by sheet name."
      renderResult={(files, { clear }) => <Converter file={files[0]} clear={clear} />}
    />
  );
}

function Converter({ file, clear }: { file: File; clear: () => void }) {
  const [parsed, setParsed] = useState<Parsed | null>(null);
  const [sheetName, setSheetName] = useState<string>("__all");
  const [shape, setShape] = useState<Shape>("records");
  const [coerce, setCoerce] = useState(true);
  const [indent, setIndent] = useState(2);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function load() {
    setBusy(true);
    setError(null);
    try {
      const bytes = new Uint8Array(await file.arrayBuffer());
      const outcome = await readXlsx(bytes);
      if (!outcome.ok) {
        setError(outcome.issues[0]?.message ?? "This file could not be read as a workbook.");
        setParsed(null);
        return;
      }
      setParsed({ workbook: outcome.value, sheet: outcome.value.sheets[0]?.name ?? "" });
      setSheetName("__all");
    } catch (cause) {
      setError((cause as Error).message);
    } finally {
      setBusy(false);
    }
  }

  const json = useMemo(() => {
    if (!parsed) return "";
    const build = (rows: string[][]) =>
      shape === "records" ? sheetToRecords(rows, coerce) : sheetToMatrix(rows, coerce);

    if (sheetName !== "__all") {
      const sheet = parsed.workbook.sheets.find((item) => item.name === sheetName);
      return JSON.stringify(sheet ? build(sheet.rows) : [], null, indent);
    }
    const all: Record<string, unknown> = {};
    for (const sheet of parsed.workbook.sheets) all[sheet.name] = build(sheet.rows);
    return JSON.stringify(all, null, indent);
  }, [parsed, sheetName, shape, coerce, indent]);

  const rowCount = parsed
    ? sheetName === "__all"
      ? parsed.workbook.sheets.reduce((sum, sheet) => sum + Math.max(0, sheet.rows.length - 1), 0)
      : Math.max(0, (parsed.workbook.sheets.find((item) => item.name === sheetName)?.rows.length ?? 1) - 1)
    : 0;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-end gap-3">
        <div className="flex flex-col gap-1 text-sm">
          <Label htmlFor="sheet">Sheet</Label>
          <select
            id="sheet"
            value={sheetName}
            disabled={!parsed}
            onChange={(event) => setSheetName(event.target.value)}
            className="rounded-md border border-input bg-background px-2 py-1 text-sm"
          >
            <option value="__all">All sheets (object keyed by name)</option>
            {parsed?.workbook.sheets.map((sheet) => (
              <option key={sheet.name} value={sheet.name}>
                {sheet.name} ({Math.max(0, sheet.rows.length - 1)} rows)
              </option>
            ))}
          </select>
        </div>
        <div className="flex flex-col gap-1 text-sm">
          <Label htmlFor="shape">Shape</Label>
          <select
            id="shape"
            value={shape}
            onChange={(event) => setShape(event.target.value as Shape)}
            className="rounded-md border border-input bg-background px-2 py-1 text-sm"
          >
            <option value="records">Records — header row as keys</option>
            <option value="matrix">Matrix — raw rows</option>
          </select>
        </div>
        <label className="flex items-center gap-2 text-sm">
          <input type="checkbox" checked={coerce} onChange={(event) => setCoerce(event.target.checked)} />
          Numbers &amp; booleans
        </label>
        <Button onClick={load} disabled={busy}>
          {busy ? "Reading…" : parsed ? "Re-read the file" : "Read the workbook"}
        </Button>
        <Button variant="ghost" onClick={clear}>
          Choose another file
        </Button>
      </div>

      {error && (
        <p role="alert" className="text-sm text-destructive">
          {error}
        </p>
      )}

      {parsed && (
        <div className="space-y-3">
          <p className="text-sm">
            {parsed.workbook.sheets.length} sheet{parsed.workbook.sheets.length === 1 ? "" : "s"} ·{" "}
            {rowCount} data rows · {json.length.toLocaleString()} characters of JSON
          </p>
          <textarea
            readOnly
            value={json.slice(0, 200_000)}
            className="h-64 w-full rounded-md border border-input bg-muted/30 p-3 font-mono text-xs"
            aria-label="JSON output"
          />
          {json.length > 200_000 && (
            <p className="text-xs text-muted-foreground">
              Preview trimmed to the first 200,000 characters — the download has everything.
            </p>
          )}
          <Button
            size="sm"
            onClick={() =>
              downloadBlob(
                new Blob([json], { type: "application/json" }),
                `${file.name.replace(/\.xlsx$/i, "")}.json`,
              )
            }
          >
            Download JSON
          </Button>
        </div>
      )}

      <p className="text-xs text-muted-foreground">
        Dates stay as the serial numbers stored in the file rather than being guessed into ISO
        strings, and a cell with a leading zero (an account or a postcode) stays text. Turn off
        “Numbers &amp; booleans” to keep every cell as the string it displays.
      </p>
    </div>
  );
}
