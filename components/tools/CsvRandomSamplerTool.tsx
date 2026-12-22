"use client";

/** Seeded CSV sampler — reproducible random rows out of a larger file. */

import { useState } from "react";
import { DualTextShell } from "@/components/tools/shells/DualTextShell";
import { DELIMITER_LABELS, formatCsvGrid, parseCsvGrid, sampleCsv, type CsvDelimiter } from "@/lib/tools-kit/csv-table";
import { fail, ok, type ToolOutcome } from "@/lib/tools-kit/types";

const SAMPLE = `id,email,plan,seats,mrr
1,ada@example.com,team,12,348
2,grace@example.com,pro,3,87
3,alan@example.com,team,8,232
4,edsger@example.com,free,1,0
5,barbara@example.com,pro,5,145
6,ken@example.com,enterprise,120,4800`;

export default function CsvRandomSamplerTool() {
  const [count, setCount] = useState("3");
  const [seed, setSeed] = useState("42");
  const [delimiter, setDelimiter] = useState<CsvDelimiter>(",");
  const [hasHeader, setHasHeader] = useState(true);

  const run = (input: string): ToolOutcome<string> => {
    if (!input.trim()) return ok("");
    const grid = parseCsvGrid(input, delimiter);
    const result = sampleCsv(grid, { count: Number(count || "1"), seed: Number(seed || "1"), hasHeader });
    if ("error" in result) return fail(result.error);
    const rows = hasHeader ? [result.header, ...result.rows] : result.rows;
    return ok(formatCsvGrid(rows, delimiter));
  };

  return (
    <DualTextShell
      inputLabel="CSV input"
      outputLabel="Sampled rows"
      initialInput={SAMPLE}
      onRun={run}
      runLabel="Sample"
      downloadName="sample.csv"
      downloadMime="text/csv;charset=utf-8"
      rows={12}
      options={
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <label className="space-y-1.5 text-sm font-medium">
            Rows to keep
            <input
              type="number"
              min={1}
              value={count}
              onChange={(event) => setCount(event.target.value)}
              className="h-9 w-full rounded-md border border-input bg-background px-3 text-sm"
            />
          </label>
          <label className="space-y-1.5 text-sm font-medium">
            Seed
            <input
              type="number"
              min={1}
              value={seed}
              onChange={(event) => setSeed(event.target.value)}
              className="h-9 w-full rounded-md border border-input bg-background px-3 text-sm"
            />
          </label>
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
          <label className="flex items-end gap-2 pb-2 text-sm font-medium">
            <input type="checkbox" checked={hasHeader} onChange={(event) => setHasHeader(event.target.checked)} />
            First row is a header
          </label>
        </div>
      }
      footer={(output) => {
        const rows = output.trim() ? output.trim().split("\n").length : 0;
        return (
          <p className="text-sm text-muted-foreground">
            {rows > 0 ? `${rows} output lines (header included when enabled). ` : ""}
            Sampling is without replacement and seeded, so the same seed returns the same rows in the same
            order — useful when two people need to review the same subset.
          </p>
        );
      }}
    />
  );
}
