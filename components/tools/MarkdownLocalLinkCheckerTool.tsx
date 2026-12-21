"use client";

/** Check relative links and heading anchors across selected Markdown files. */

import { useEffect, useState } from "react";
import { FileDropShell } from "@/components/tools/shells/FileDropShell";
import { Button } from "@/components/ui/button";
import { copyText } from "@/lib/tools-kit/copy";
import { downloadText } from "@/lib/tools-kit/download";
import { checkLocalLinks, type MarkdownFile } from "@/lib/tools-kit/markdown-links";
import { MAX_BYTES } from "@/lib/tools-kit/types";

function LinkReport({ files }: { files: File[] }) {
  const [report, setReport] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    let cancelled = false;
    void Promise.all(files.map(async (file) => ({ path: file.name, text: await file.text() }) as MarkdownFile))
      .then((loaded) => checkLocalLinks(loaded))
      .then((outcome) => {
        if (cancelled) return;
        if (!outcome.ok) {
          setError(outcome.issues[0].message);
          return;
        }
        const lines = [
          `Checked ${outcome.value.checked} relative links in ${files.length} file(s).`,
          `Broken: ${outcome.value.broken.length}`,
          "",
          ...outcome.value.broken.map((item) => `${item.file}:${item.line} ${item.target} — ${item.reason}`),
        ];
        setReport(lines.join("\n"));
      })
      .catch(() => {
        if (!cancelled) setError("One of the files could not be read in this browser.");
      });
    return () => {
      cancelled = true;
    };
  }, [files]);

  if (error) return <p className="text-sm text-amber-700">{error}</p>;
  if (!report) return <p className="text-sm text-muted-foreground">Reading the selected Markdown files…</p>;
  return (
    <div className="space-y-3 rounded-xl border bg-card p-4">
      <pre className="max-h-80 overflow-auto rounded bg-muted p-3 text-xs">{report}</pre>
      <div className="flex flex-wrap gap-2">
        <Button type="button" variant="outline" size="sm" onClick={() => { void copyText(report).then(setCopied); }}>
          {copied ? "Copied" : "Copy report"}
        </Button>
        <Button type="button" variant="outline" size="sm" onClick={() => downloadText(report, "markdown-link-report.txt")}>
          Download report
        </Button>
      </div>
    </div>
  );
}

export default function MarkdownLocalLinkCheckerTool() {
  return (
    <div className="space-y-5">
      <FileDropShell
        accept=".md,.markdown,.mdx,text/markdown,text/plain"
        multiple
        maxFiles={200}
        maxBytes={MAX_BYTES.csv}
        instructions="Select up to 200 local .md files. External URLs are skipped; nothing is fetched."
        renderResult={(files) => <LinkReport key={files.map((file) => `${file.name}-${file.size}`).join("|")} files={files} />}
      />
      <p className="text-sm text-muted-foreground">
        Only the files you select are checked — no crawling, no remote links, no disk-wide search.
        Heading anchors follow common GitHub rules, so other Markdown renderers may differ. Folder
        picking needs a browser with the File System Access API; otherwise select files directly.
      </p>
    </div>
  );
}
