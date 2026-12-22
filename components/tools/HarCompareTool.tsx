"use client";

/** HAR comparison: what appeared, what vanished, what changed between captures. */

import { useEffect, useState } from "react";
import { FileDropShell } from "@/components/tools/shells/FileDropShell";
import { Button } from "@/components/ui/button";
import { copyText } from "@/lib/tools-kit/copy";
import { downloadText } from "@/lib/tools-kit/download";
import { compareHar, formatHarComparison } from "@/lib/tools-kit/har";
import { MAX_BYTES } from "@/lib/tools-kit/types";

function ComparisonView({ files }: { files: File[] }) {
  const [report, setReport] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    let cancelled = false;
    void Promise.all(files.slice(0, 2).map((file) => file.text()))
      .then(([before, after]) => {
        if (cancelled) return;
        if (!before || !after) {
          setError("Choose exactly two HAR files.");
          return;
        }
        const outcome = compareHar(before, after);
        if (!outcome.ok) setError(outcome.issues[0].message);
        else setReport(formatHarComparison(outcome.value));
      })
      .catch(() => {
        if (!cancelled) setError("One of the files could not be read in this browser.");
      });
    return () => {
      cancelled = true;
    };
  }, [files]);

  if (error) return <p className="text-sm text-amber-700">{error}</p>;
  if (!report) return <p className="text-sm text-muted-foreground">Comparing the two captures locally…</p>;
  return (
    <div className="space-y-3 rounded-xl border bg-card p-4">
      <pre className="max-h-96 overflow-auto rounded bg-muted p-3 text-xs">{report}</pre>
      <div className="flex flex-wrap gap-2">
        <Button type="button" variant="outline" size="sm" onClick={() => { void copyText(report).then(() => setCopied(true)); }}>
          {copied ? "Copied" : "Copy report"}
        </Button>
        <Button type="button" variant="outline" size="sm" onClick={() => downloadText(report, "har-comparison.txt")}>
          Download report
        </Button>
      </div>
    </div>
  );
}

export default function HarCompareTool() {
  return (
    <div className="space-y-5">
      <FileDropShell
        accept=".har,.json,application/json"
        multiple
        maxFiles={2}
        maxBytes={MAX_BYTES.csv}
        instructions="Choose the BEFORE capture first, then the AFTER capture (exactly two files)."
        renderResult={(files) => <ComparisonView key={files.map((file) => file.name).join("|")} files={files} />}
      />
      <p className="text-sm text-muted-foreground">
        Requests are matched by method and URL without the fragment. A request counts as changed when
        its status moved, or its time or size moved by more than a quarter — smaller drifts are noise
        on a shared network.
      </p>
    </div>
  );
}
