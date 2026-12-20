"use client";

/**
 * Merge CSV Files — stack several CSV files vertically, aligning columns by
 * the union of their header rows.
 */

import { useEffect, useState } from "react";
import { FileDropShell } from "@/components/tools/shells/FileDropShell";
import { Button } from "@/components/ui/button";
import { downloadText } from "@/lib/tools-kit/download";
import { readText } from "@/lib/tools-kit/files";
import { fmt } from "@/lib/tools-kit/format";
import { mergeCsvFiles, type MergeResult } from "@/lib/tools-kit/csv-merge";
import { MAX_BYTES } from "@/lib/tools-kit/types";

function MergeRunner({ files, clear }: { files: File[]; clear: () => void }) {
  const [status, setStatus] = useState<"reading" | "done" | "error">("reading");
  const [message, setMessage] = useState<string | null>(null);
  const [result, setResult] = useState<MergeResult | null>(null);
  const [keepSource, setKeepSource] = useState(false);

  useEffect(() => {
    let cancelled = false;

    const run = async () => {
      setStatus("reading");
      setMessage(null);
      setResult(null);

      const sources: { name: string; text: string }[] = [];
      for (const file of files) {
        const read = await readText(file);
        if (cancelled) return;
        if (!read.ok) {
          setStatus("error");
          setMessage(read.issues[0].message);
          return;
        }
        sources.push({ name: file.name, text: read.value });
      }

      const merged = mergeCsvFiles(sources, { keepSourceColumn: keepSource });
      if (cancelled) return;
      if (!merged.ok) {
        setStatus("error");
        setMessage(merged.issues[0].message);
        return;
      }
      setResult(merged.value);
      setStatus("done");
    };

    void run();
    return () => {
      cancelled = true;
    };
  }, [files, keepSource]);

  const preview = result?.csv.split("\n").slice(0, 15).join("\n") ?? "";

  return (
    <div className="space-y-4" aria-live="polite">
      {status === "reading" && (
        <p className="text-sm text-muted-foreground">Reading {files.length} file(s)…</p>
      )}

      {message && (
        <p className="rounded-md border border-amber-300 bg-amber-50 px-3 py-2 text-sm text-amber-900 dark:border-amber-800 dark:bg-amber-950/40 dark:text-amber-200">
          {message}
        </p>
      )}

      {result && (
        <>
          <div className="flex flex-wrap items-center gap-3">
            <Button
              type="button"
              onClick={() => downloadText(result.csv, "merged.csv", "text/csv;charset=utf-8")}
            >
              Download merged CSV
            </Button>
            <Button type="button" variant="ghost" onClick={clear}>
              Start over
            </Button>
            <label className="flex items-center gap-2 text-sm">
              <input
                type="checkbox"
                checked={keepSource}
                onChange={(event) => setKeepSource(event.target.checked)}
              />
              Add a __source_file column
            </label>
          </div>

          <p className="text-sm text-muted-foreground">
            {result.fileCount} file(s) · {result.rowCount} data row(s) · {result.headers.length}{" "}
            column(s): {result.headers.join(", ")}
          </p>

          {result.warnings.map((warning, index) => (
            <p
              key={index}
              className="rounded-md border border-dashed px-3 py-2 text-sm text-muted-foreground"
            >
              {warning}
            </p>
          ))}

          <pre className="max-h-80 overflow-auto rounded-xl border bg-muted/30 p-3 text-xs">
            {preview}
          </pre>
        </>
      )}
    </div>
  );
}

export default function MergeCsvFilesTool() {
  return (
    <FileDropShell
      accept=".csv,.tsv,.txt,text/csv"
      multiple
      maxFiles={20}
      maxBytes={MAX_BYTES.csv}
      instructions={`Drop up to 20 CSV files (max ${fmt(MAX_BYTES.csv / (1024 * 1024), 0)} MB each). Columns are matched by header name, not by position — nothing is uploaded.`}
      renderResult={(files, { clear }) => <MergeRunner files={files} clear={clear} />}
    />
  );
}
