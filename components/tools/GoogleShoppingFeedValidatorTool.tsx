"use client";

/** Static field checks for a local product feed (XML/CSV/TSV). */

import { useEffect, useState } from "react";
import { FileDropShell } from "@/components/tools/shells/FileDropShell";
import { Button } from "@/components/ui/button";
import { copyText } from "@/lib/tools-kit/copy";
import { downloadText } from "@/lib/tools-kit/download";
import { validateFeed, type FeedIssue } from "@/lib/tools-kit/xml-tools";
import { MAX_BYTES } from "@/lib/tools-kit/types";

const RULE_VERSION = "2026-12-20";

function FeedReport({ file }: { file: File }) {
  const [issues, setIssues] = useState<FeedIssue[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    let cancelled = false;
    void file
      .text()
      .then((text) => validateFeed(text))
      .then((outcome) => {
        if (cancelled) return;
        if (!outcome.ok) setError(outcome.issues[0].message);
        else setIssues(outcome.value);
      })
      .catch(() => {
        if (!cancelled) setError("The feed could not be read in this browser.");
      });
    return () => {
      cancelled = true;
    };
  }, [file]);

  const report = issues === null ? "" : [
    `Feed: ${file.name} · rules ${RULE_VERSION}`,
    `Problems: ${issues.length}`,
    "",
    ...issues.map((issue) => `Row ${issue.row} · ${issue.field}: ${issue.message}`),
  ].join("\n");

  return (
    <div className="space-y-3 rounded-xl border bg-card p-4" aria-live="polite">
      {error ? <p className="text-sm text-amber-700">{error}</p> : null}
      {issues === null && !error ? <p className="text-sm text-muted-foreground">Checking fields locally…</p> : null}
      {issues !== null ? (
        <>
          <p className="text-sm">{issues.length === 0 ? "No problems found by these static rules." : `${issues.length} problem(s) found.`}</p>
          {issues.length > 0 ? <pre className="max-h-80 overflow-auto rounded bg-muted p-3 text-xs">{report}</pre> : null}
          <div className="flex flex-wrap gap-2">
            <Button type="button" variant="outline" size="sm" onClick={() => { void copyText(report).then(setCopied); }}>
              {copied ? "Copied" : "Copy report"}
            </Button>
            <Button type="button" variant="outline" size="sm" onClick={() => downloadText(report, "feed-report.txt")}>
              Download report
            </Button>
          </div>
        </>
      ) : null}
    </div>
  );
}

export default function GoogleShoppingFeedValidatorTool() {
  return (
    <div className="space-y-5">
      <p className="rounded-md border bg-muted/40 p-3 text-sm">
        Rule snapshot: <strong>{RULE_VERSION}</strong>. This is a static check of common required
        fields and formats — it does not call Merchant Center, fetch image URLs, or cover every rule
        in Google's specification.
      </p>
      <FileDropShell
        accept=".xml,.csv,.tsv,text/xml,application/xml,text/csv"
        multiple
        maxFiles={10}
        maxBytes={MAX_BYTES.csv}
        instructions="Choose local XML, CSV or TSV product feeds. CSV/TSV needs a header row."
        renderResult={(files) => (
          <div className="space-y-4">
            {files.map((file, index) => <FeedReport key={`${file.name}-${file.size}-${index}`} file={file} />)}
          </div>
        )}
      />
      <p className="text-sm text-muted-foreground">
        Checks include id, title, description, link, image_link, price format and availability. Nothing
        is uploaded or fetched; all validation happens in your browser.
      </p>
    </div>
  );
}
