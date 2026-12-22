"use client";

/** HAR analyser: volume, weight, slowest, heaviest, failures and third parties. */

import { useEffect, useState } from "react";
import { FileDropShell } from "@/components/tools/shells/FileDropShell";
import { Button } from "@/components/ui/button";
import { copyText } from "@/lib/tools-kit/copy";
import { downloadText } from "@/lib/tools-kit/download";
import { analyseHar, formatHarReport } from "@/lib/tools-kit/har";
import { MAX_BYTES } from "@/lib/tools-kit/types";

function HarReportView({ file }: { file: File }) {
  const [report, setReport] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    let cancelled = false;
    void file
      .text()
      .then((text) => {
        const outcome = analyseHar(text);
        if (cancelled) return;
        if (!outcome.ok) setError(outcome.issues[0].message);
        else setReport(formatHarReport(outcome.value));
      })
      .catch(() => {
        if (!cancelled) setError("The file could not be read in this browser.");
      });
    return () => {
      cancelled = true;
    };
  }, [file]);

  if (error) return <p className="text-sm text-amber-700">{error}</p>;
  if (!report) return <p className="text-sm text-muted-foreground">Reading the capture locally…</p>;
  return (
    <div className="space-y-3 rounded-xl border bg-card p-4">
      <pre className="max-h-96 overflow-auto rounded bg-muted p-3 text-xs">{report}</pre>
      <div className="flex flex-wrap gap-2">
        <Button type="button" variant="outline" size="sm" onClick={() => { void copyText(report).then(() => setCopied(true)); }}>
          {copied ? "Copied" : "Copy report"}
        </Button>
        <Button type="button" variant="outline" size="sm" onClick={() => downloadText(report, "har-analysis.txt")}>
          Download report
        </Button>
      </div>
    </div>
  );
}

export default function HarAnalyzerTool() {
  return (
    <div className="space-y-5">
      <FileDropShell
        accept=".har,.json,application/json"
        maxBytes={MAX_BYTES.csv}
        maxFiles={1}
        instructions="Drop a .har file exported from your browser's network panel. It is parsed in this tab."
        renderResult={(files) => (files[0] ? <HarReportView key={files[0].name} file={files[0]} /> : null)}
      />
      <p className="text-sm text-muted-foreground">
        Weight, status mix and host ranking come from the file itself — nothing is re-fetched. Requests
        with status 0 are counted as failures, and a capture with no 304s is flagged because it means
        nothing was served from cache.
      </p>
    </div>
  );
}
