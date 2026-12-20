"use client";

/**
 * Join CSV Files — join two CSV files on a shared key column (inner, left,
 * right or full), with duplicate-key reporting.
 */

import { useEffect, useMemo, useState } from "react";
import { FileDropShell } from "@/components/tools/shells/FileDropShell";
import { Button } from "@/components/ui/button";
import { parseCsv } from "@/lib/csv-studio";
import { downloadText } from "@/lib/tools-kit/download";
import { readText } from "@/lib/tools-kit/files";
import { fmt } from "@/lib/tools-kit/format";
import { joinCsvFiles, type DuplicateStrategy, type JoinHow } from "@/lib/tools-kit/csv-join";
import { MAX_BYTES } from "@/lib/tools-kit/types";

interface LoadedFile {
  name: string;
  text: string;
  headers: string[];
}

function JoinRunner({ files, clear }: { files: File[]; clear: () => void }) {
  const [loaded, setLoaded] = useState<LoadedFile[]>([]);
  const [message, setMessage] = useState<string | null>(null);
  const [leftKey, setLeftKey] = useState("");
  const [rightKey, setRightKey] = useState("");
  const [how, setHow] = useState<JoinHow>("inner");
  const [caseSensitive, setCaseSensitive] = useState(false);
  const [strategy, setStrategy] = useState<DuplicateStrategy>("all");

  useEffect(() => {
    let cancelled = false;

    const run = async () => {
      setMessage(null);
      const next: LoadedFile[] = [];
      for (const file of files.slice(0, 2)) {
        const read = await readText(file);
        if (cancelled) return;
        if (!read.ok) {
          setMessage(read.issues[0].message);
          return;
        }
        next.push({ name: file.name, text: read.value, headers: parseCsv(read.value).headers });
      }
      if (cancelled) return;
      setLoaded(next);
      setLeftKey(next[0]?.headers[0] ?? "");
      setRightKey(next[1]?.headers[0] ?? "");
    };

    void run();
    return () => {
      cancelled = true;
    };
  }, [files]);

  const outcome = useMemo(() => {
    if (loaded.length < 2 || !leftKey || !rightKey) return null;
    return joinCsvFiles(loaded[0].text, loaded[1].text, {
      leftKey,
      rightKey,
      how,
      caseSensitive,
      duplicateStrategy: strategy,
    });
  }, [loaded, leftKey, rightKey, how, caseSensitive, strategy]);

  const result = outcome && outcome.ok ? outcome.value : null;
  const issue = outcome && !outcome.ok ? outcome.issues[0]?.message : null;

  return (
    <div className="space-y-4" aria-live="polite">
      {loaded.length < 2 && (
        <p className="text-sm text-muted-foreground">
          Add exactly two CSV files — the first is the left side, the second the right side.
        </p>
      )}

      {(message || issue) && (
        <p className="rounded-md border border-amber-300 bg-amber-50 px-3 py-2 text-sm text-amber-900 dark:border-amber-800 dark:bg-amber-950/40 dark:text-amber-200">
          {message ?? issue}
        </p>
      )}

      {loaded.length === 2 && (
        <>
          <div className="flex flex-wrap items-end gap-4 rounded-xl border bg-muted/20 p-3">
            <div className="space-y-1.5">
              <label htmlFor="jc-left" className="block text-sm font-medium">
                Left key ({loaded[0].name})
              </label>
              <select
                id="jc-left"
                value={leftKey}
                onChange={(event) => setLeftKey(event.target.value)}
                className="h-10 rounded-md border border-input bg-background px-3 text-sm"
              >
                {loaded[0].headers.map((header) => (
                  <option key={header} value={header}>
                    {header}
                  </option>
                ))}
              </select>
            </div>
            <div className="space-y-1.5">
              <label htmlFor="jc-right" className="block text-sm font-medium">
                Right key ({loaded[1].name})
              </label>
              <select
                id="jc-right"
                value={rightKey}
                onChange={(event) => setRightKey(event.target.value)}
                className="h-10 rounded-md border border-input bg-background px-3 text-sm"
              >
                {loaded[1].headers.map((header) => (
                  <option key={header} value={header}>
                    {header}
                  </option>
                ))}
              </select>
            </div>
            <div className="space-y-1.5">
              <label htmlFor="jc-how" className="block text-sm font-medium">
                Join type
              </label>
              <select
                id="jc-how"
                value={how}
                onChange={(event) => setHow(event.target.value as JoinHow)}
                className="h-10 rounded-md border border-input bg-background px-3 text-sm"
              >
                <option value="inner">Inner — only matching rows</option>
                <option value="left">Left — keep every left row</option>
                <option value="right">Right — keep every right row</option>
                <option value="full">Full — keep everything</option>
              </select>
            </div>
            <div className="space-y-1.5">
              <label htmlFor="jc-dup" className="block text-sm font-medium">
                Duplicate keys
              </label>
              <select
                id="jc-dup"
                value={strategy}
                onChange={(event) => setStrategy(event.target.value as DuplicateStrategy)}
                className="h-10 rounded-md border border-input bg-background px-3 text-sm"
              >
                <option value="all">All matches (cartesian)</option>
                <option value="first">First match only</option>
                <option value="error">Stop with an error</option>
              </select>
            </div>
            <label className="flex items-center gap-2 text-sm">
              <input
                type="checkbox"
                checked={caseSensitive}
                onChange={(event) => setCaseSensitive(event.target.checked)}
              />
              Case sensitive keys
            </label>
          </div>

          {result && (
            <>
              <div className="flex flex-wrap items-center gap-2">
                <Button
                  type="button"
                  onClick={() => downloadText(result.csv, "joined.csv", "text/csv;charset=utf-8")}
                >
                  Download joined CSV
                </Button>
                <Button type="button" variant="ghost" onClick={clear}>
                  Start over
                </Button>
              </div>

              <p className="text-sm text-muted-foreground">
                {result.rowCount} row(s) · {result.matched} matched · {result.unmatchedLeft} unmatched
                on the left · {result.unmatchedRight} unmatched on the right · columns:{" "}
                {result.headers.join(", ")}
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
                {result.csv.split("\n").slice(0, 15).join("\n")}
              </pre>
            </>
          )}
        </>
      )}
    </div>
  );
}

export default function JoinCsvFilesTool() {
  return (
    <FileDropShell
      accept=".csv,.tsv,.txt,text/csv"
      multiple
      maxFiles={2}
      maxBytes={MAX_BYTES.csv}
      instructions={`Drop exactly two CSV files (first = left, second = right), max ${fmt(MAX_BYTES.csv / (1024 * 1024), 0)} MB each. The join runs on this device — nothing is uploaded.`}
      renderResult={(files, { clear }) => <JoinRunner files={files} clear={clear} />}
    />
  );
}
