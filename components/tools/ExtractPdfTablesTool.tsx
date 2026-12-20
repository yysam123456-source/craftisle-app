"use client";

/**
 * Extract PDF Tables — pull candidate tables out of the PDF text layer and
 * export them as CSV. Heuristic layout detection, stated as such on the page.
 */

import { useEffect, useState } from "react";
import { FileDropShell } from "@/components/tools/shells/FileDropShell";
import { Button } from "@/components/ui/button";
import { downloadText } from "@/lib/tools-kit/download";
import { readBytes } from "@/lib/tools-kit/files";
import { fmt } from "@/lib/tools-kit/format";
import {
  extractPdfTables,
  tableToCsv,
  type ExtractedTable,
} from "@/lib/tools-kit/pdf-tables";
import { MAX_BYTES } from "@/lib/tools-kit/types";

function TablesRunner({ files, clear }: { files: File[]; clear: () => void }) {
  const file = files[0];
  const [status, setStatus] = useState<"reading" | "done" | "error">("reading");
  const [message, setMessage] = useState<string | null>(null);
  const [tables, setTables] = useState<ExtractedTable[]>([]);
  const [warnings, setWarnings] = useState<string[]>([]);
  const [selected, setSelected] = useState<Set<number>>(new Set());
  const [progress, setProgress] = useState<{ page: number; total: number } | null>(null);

  useEffect(() => {
    let cancelled = false;

    const run = async () => {
      if (!file) return;
      setStatus("reading");
      setMessage(null);
      setTables([]);
      setWarnings([]);
      setSelected(new Set());
      setProgress(null);

      const bytes = await readBytes(file);
      if (cancelled) return;
      if (!bytes.ok) {
        setStatus("error");
        setMessage(bytes.issues[0].message);
        return;
      }

      const result = await extractPdfTables(bytes.value, {
        onProgress: (page, total) => {
          if (!cancelled) setProgress({ page, total });
        },
      });
      if (cancelled) return;

      if (!result.ok) {
        setStatus("error");
        setMessage(result.issues[0].message);
        return;
      }

      setTables(result.value.tables);
      setWarnings(result.value.warnings);
      setSelected(new Set(result.value.tables.map((_, index) => index)));
      setStatus("done");
    };

    void run();
    return () => {
      cancelled = true;
    };
  }, [file]);

  const toggle = (index: number) => {
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(index)) next.delete(index);
      else next.add(index);
      return next;
    });
  };

  const exportOne = (table: ExtractedTable, index: number) => {
    downloadText(
      tableToCsv(table),
      `${(file?.name ?? "tables").replace(/\.pdf$/i, "")}-page${table.page}-table${index + 1}.csv`,
      "text/csv;charset=utf-8"
    );
  };

  const exportSelected = () => {
    const picked = tables.map((table, index) => ({ table, index })).filter(({ index }) => selected.has(index));
    if (picked.length === 0) return;
    const body = picked
      .map(({ table }) => `# Page ${table.page}\n${tableToCsv(table)}`)
      .join("\n\n");
    downloadText(
      `${(file?.name ?? "tables").replace(/\.pdf$/i, "")}-tables.csv`,
      body,
      "text/csv;charset=utf-8"
    );
  };

  return (
    <div className="space-y-4" aria-live="polite">
      {status === "reading" && (
        <p className="text-sm text-muted-foreground">
          Reading{" "}
          {progress ? `page ${progress.page} of ${progress.total}…` : "the text layer…"}
        </p>
      )}

      {message && (
        <p className="rounded-md border border-amber-300 bg-amber-50 px-3 py-2 text-sm text-amber-900 dark:border-amber-800 dark:bg-amber-950/40 dark:text-amber-200">
          {message}
        </p>
      )}

      {warnings.map((warning, index) => (
        <p
          key={index}
          className="rounded-md border border-dashed px-3 py-2 text-sm text-muted-foreground"
        >
          {warning}
        </p>
      ))}

      {status === "done" && tables.length > 0 && (
        <>
          <div className="flex flex-wrap items-center gap-2">
            <Button type="button" onClick={exportSelected} disabled={selected.size === 0}>
              Export {selected.size} selected table{selected.size === 1 ? "" : "s"} as CSV
            </Button>
            <Button type="button" variant="ghost" onClick={clear}>
              Start over
            </Button>
            <span className="text-sm text-muted-foreground">
              {tables.length} table candidate{tables.length === 1 ? "" : "s"} found.
            </span>
          </div>

          {tables.map((table, index) => (
            <div key={`${table.page}-${index}`} className="rounded-xl border bg-card p-3">
              <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                <label className="flex items-center gap-2 text-sm font-medium">
                  <input
                    type="checkbox"
                    checked={selected.has(index)}
                    onChange={() => toggle(index)}
                  />
                  Page {table.page} · {table.rows.length} rows × {table.columns} columns
                </label>
                <Button type="button" variant="outline" size="sm" onClick={() => exportOne(table, index)}>
                  Download CSV
                </Button>
              </div>
              <div className="overflow-auto">
                <table className="w-full text-left text-xs">
                  <tbody>
                    {table.rows.slice(0, 12).map((row, rowIndex) => (
                      <tr key={rowIndex} className="border-b last:border-b-0">
                        {row.map((cell, cellIndex) => (
                          <td key={cellIndex} className="px-2 py-1 align-top font-mono">
                            {cell || "—"}
                          </td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              {table.rows.length > 12 && (
                <p className="mt-2 text-xs text-muted-foreground">
                  Preview shows the first 12 of {table.rows.length} rows.
                </p>
              )}
            </div>
          ))}
        </>
      )}

      {status === "done" && tables.length === 0 && (
        <p className="text-sm text-muted-foreground">
          No tables were detected in this document.
        </p>
      )}
    </div>
  );
}

export default function ExtractPdfTablesTool() {
  return (
    <FileDropShell
      accept=".pdf,application/pdf"
      maxBytes={MAX_BYTES.pdf}
      instructions={`Drop a PDF up to ${fmt(MAX_BYTES.pdf / (1024 * 1024), 0)} MB. Tables are detected from the text layer and exported as CSV — the file is never uploaded.`}
      renderResult={(files, { clear }) => <TablesRunner files={files} clear={clear} />}
    />
  );
}
