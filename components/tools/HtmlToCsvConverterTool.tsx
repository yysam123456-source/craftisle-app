"use client";

/** HTML tables → CSV, with delimiter and table selection. */

import { useMemo, useState } from "react";
import { DualTextShell } from "@/components/tools/shells/DualTextShell";
import { HTML_TABLE_NOTES, extractTables, rowsToCsv } from "@/lib/tools-kit/html-tables";
import { fail, ok, type ToolOutcome } from "@/lib/tools-kit/types";

const SAMPLE_HTML = `<table>
  <caption>March 2026</caption>
  <tr><th>Plan</th><th>Seats</th><th>Price, USD</th></tr>
  <tr><td>Starter</td><td>1</td><td>9</td></tr>
  <tr><td>Team &amp; co</td><td colspan="2">Contact &quot;sales&quot;</td></tr>
  <tr><td rowspan="2">Enterprise</td><td>25</td><td>99</td></tr>
  <tr><td>100</td><td>299</td></tr>
</table>`;

const DELIMITERS = [
  { value: ",", label: "Comma" },
  { value: ";", label: "Semicolon" },
  { value: "\t", label: "Tab" },
];

export default function HtmlToCsvConverterTool() {
  const [delimiter, setDelimiter] = useState(",");
  const [which, setWhich] = useState("all");

  const tables = useMemo(() => extractTables(SAMPLE_HTML), []);

  const run = (input: string): ToolOutcome<string> => {
    if (!input.trim()) return ok("");
    const found = extractTables(input);
    if (found.length === 0) return fail("No <table> element was found in that markup.");
    const selected = which === "all" ? found : found.filter((table) => String(table.index) === which);
    if (selected.length === 0) return fail(`That markup has ${found.length} table(s), so table ${Number(which) + 1} does not exist.`);
    const blocks = selected.map((table) => {
      const header = table.caption ? `# ${table.caption} (table ${table.index + 1}, ${table.rows.length} rows × ${table.columns} columns)` : `# table ${table.index + 1} (${table.rows.length} rows × ${table.columns} columns)`;
      return `${header}\n${rowsToCsv(table.rows, delimiter)}`;
    });
    return ok(blocks.join("\n\n"));
  };

  return (
    <DualTextShell
      inputLabel="HTML"
      outputLabel="CSV"
      initialInput={SAMPLE_HTML}
      onRun={run}
      runLabel="Extract tables"
      downloadName="tables.csv"
      downloadMime="text/csv;charset=utf-8"
      rows={14}
      options={
        <div className="space-y-3">
          <div className="flex flex-wrap items-center gap-4">
            <div className="flex items-center gap-2">
              <span className="text-sm font-medium">Delimiter</span>
              {DELIMITERS.map((option) => (
                <button
                  key={option.value}
                  type="button"
                  onClick={() => setDelimiter(option.value)}
                  className={`rounded-full border px-2.5 py-1 text-xs ${
                    delimiter === option.value ? "border-primary text-primary" : "text-muted-foreground"
                  }`}
                >
                  {option.label}
                </button>
              ))}
            </div>
            <label className="flex items-center gap-2 text-sm">
              Table
              <select
                value={which}
                onChange={(event) => setWhich(event.target.value)}
                className="rounded-md border bg-background px-2 py-1 text-sm"
              >
                <option value="all">All tables</option>
                {tables.map((table) => (
                  <option key={table.index} value={String(table.index)}>
                    Table {table.index + 1}
                    {table.caption ? ` — ${table.caption}` : ""}
                  </option>
                ))}
              </select>
            </label>
          </div>
          <p className="text-xs text-muted-foreground">{HTML_TABLE_NOTES[1]}</p>
        </div>
      }
    />
  );
}
