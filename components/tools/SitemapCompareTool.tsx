"use client";

/** Compare two local sitemaps for added, removed and duplicate URLs. */

import { useEffect, useState } from "react";
import { FileDropShell } from "@/components/tools/shells/FileDropShell";
import { Button } from "@/components/ui/button";
import { copyText } from "@/lib/tools-kit/copy";
import { downloadText } from "@/lib/tools-kit/download";
import { extractSitemapUrls } from "@/lib/tools-kit/xml-tools";
import { MAX_BYTES, fail, ok, type ToolOutcome } from "@/lib/tools-kit/types";

interface CompareProps {
  files: File[];
}

function CompareReport({ files }: CompareProps) {
  const [report, setReport] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    let cancelled = false;
    void Promise.all(files.slice(0, 2).map((file) => file.text()))
      .then(([before, after]): ToolOutcome<string> => {
        if (!before || !after) return fail("Choose exactly two sitemap files.");
        const left = extractSitemapUrls(before);
        const right = extractSitemapUrls(after);
        if (!left.ok) return left;
        if (!right.ok) return right;
        const leftSet = new Set(left.value);
        const rightSet = new Set(right.value);
        const counts = (urls: string[]) => {
          const map = new Map<string, number>();
          for (const url of urls) map.set(url, (map.get(url) ?? 0) + 1);
          return Array.from(map.entries()).filter(([, count]) => count > 1);
        };
        const added = Array.from(rightSet).filter((url) => !leftSet.has(url));
        const removed = Array.from(leftSet).filter((url) => !rightSet.has(url));
        const lines = [
          `Before: ${left.value.length} URLs (${new Set(left.value).size} unique)`,
          `After: ${right.value.length} URLs (${rightSet.size} unique)`,
          "",
          `Added (${added.length}):`,
          ...added.map((url) => `+ ${url}`),
          "",
          `Removed (${removed.length}):`,
          ...removed.map((url) => `- ${url}`),
          "",
          `Duplicates before (${counts(left.value).length}):`,
          ...counts(left.value).map(([url, count]) => `${count}× ${url}`),
          "",
          `Duplicates after (${counts(right.value).length}):`,
          ...counts(right.value).map(([url, count]) => `${count}× ${url}`),
          "",
          "# lastmod and priority are not compared; gzip files must be decompressed first.",
        ];
        return ok(lines.join("\n"));
      })
      .then((outcome) => {
        if (cancelled) return;
        if (!outcome.ok) setError(outcome.issues[0].message);
        else setReport(outcome.value);
      })
      .catch(() => {
        if (!cancelled) setError("One of the files could not be read in this browser.");
      });
    return () => {
      cancelled = true;
    };
  }, [files]);

  if (error) return <p className="text-sm text-amber-700">{error}</p>;
  if (!report) return <p className="text-sm text-muted-foreground">Comparing the two sitemaps locally…</p>;
  return (
    <div className="space-y-3 rounded-xl border bg-card p-4">
      <pre className="max-h-96 overflow-auto rounded bg-muted p-3 text-xs">{report}</pre>
      <div className="flex flex-wrap gap-2">
        <Button type="button" variant="outline" size="sm" onClick={() => { void copyText(report).then(setCopied); }}>
          {copied ? "Copied" : "Copy report"}
        </Button>
        <Button type="button" variant="outline" size="sm" onClick={() => downloadText(report, "sitemap-diff.txt")}>
          Download report
        </Button>
      </div>
    </div>
  );
}

export default function SitemapCompareTool() {
  return (
    <div className="space-y-5">
      <FileDropShell
        accept=".xml,.txt,text/xml,application/xml"
        multiple
        maxFiles={2}
        maxBytes={MAX_BYTES.csv}
        instructions="Choose the BEFORE sitemap first, then the AFTER sitemap (exactly two files)."
        renderResult={(files) => <CompareReport key={files.map((file) => file.name).join("|")} files={files} />}
      />
      <p className="text-sm text-muted-foreground">
        Only the two files you provide are compared — nothing is fetched from the web. Duplicates are
        counted per file, and sitemap index files are handled like URL sets. gzip-compressed sitemaps
        must be decompressed before selection.
      </p>
    </div>
  );
}
