"use client";

/** CSV → HTML table markup, with an optional class and caption. */

import { useState } from "react";
import { DualTextShell } from "@/components/tools/shells/DualTextShell";
import { DELIMITER_LABELS, parseCsvGrid, rowsToHtmlTable, type CsvDelimiter } from "@/lib/tools-kit/csv-table";
import { fail, ok, type ToolOutcome } from "@/lib/tools-kit/types";

const SAMPLE = `plan,seats,price,notes
Free,1,0,Personal projects
Pro,5,29,"Includes priority support"
Team,25,99,"SSO, audit log"
Enterprise,500,499,Custom terms`;

export default function CsvToHtmlTableTool() {
  const [delimiter, setDelimiter] = useState<CsvDelimiter>(",");
  const [hasHeader, setHasHeader] = useState(true);
  const [className, setClassName] = useState("table");
  const [caption, setCaption] = useState("");

  const run = (input: string): ToolOutcome<string> => {
    if (!input.trim()) return ok("");
    const grid = parseCsvGrid(input, delimiter);
    if (grid.length === 0) return fail("No rows were found in the CSV.");
    const width = grid[0].length;
    const ragged = grid.findIndex((row) => row.length !== width);
    if (ragged >= 0) {
      return fail(`Row ${ragged + 1} has ${grid[ragged].length} cells while the first row has ${width}.`, `row ${ragged + 1}`);
    }
    return ok(rowsToHtmlTable(grid, { hasHeader, className: className || undefined, caption: caption || undefined }));
  };

  return (
    <DualTextShell
      inputLabel="CSV input"
      outputLabel="HTML table"
      initialInput={SAMPLE}
      onRun={run}
      runLabel="Build table"
      downloadName="table.html"
      downloadMime="text/html;charset=utf-8"
      rows={14}
      options={
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <label className="space-y-1.5 text-sm font-medium">
            Delimiter
            <select
              value={delimiter}
              onChange={(event) => setDelimiter(event.target.value as CsvDelimiter)}
              className="h-9 w-full rounded-md border border-input bg-background px-3 text-sm"
            >
              {DELIMITER_LABELS.map((item) => (
                <option key={item.value} value={item.value}>
                  {item.label}
                </option>
              ))}
            </select>
          </label>
          <label className="space-y-1.5 text-sm font-medium">
            Class name
            <input
              value={className}
              onChange={(event) => setClassName(event.target.value)}
              placeholder="table"
              className="h-9 w-full rounded-md border border-input bg-background px-3 text-sm"
            />
          </label>
          <label className="space-y-1.5 text-sm font-medium">
            Caption
            <input
              value={caption}
              onChange={(event) => setCaption(event.target.value)}
              placeholder="Optional"
              className="h-9 w-full rounded-md border border-input bg-background px-3 text-sm"
            />
          </label>
          <label className="flex items-end gap-2 pb-2 text-sm font-medium">
            <input type="checkbox" checked={hasHeader} onChange={(event) => setHasHeader(event.target.checked)} />
            First row is a header
          </label>
        </div>
      }
      footer={() => (
        <p className="text-sm text-muted-foreground">
          Header cells get <code>scope="col"</code>, ragged rows are refused rather than padded silently, and
          cell text is escaped — the markup is safe to paste into a template.
        </p>
      )}
    />
  );
}
