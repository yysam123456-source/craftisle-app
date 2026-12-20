"use client";

/**
 * PDF to Markdown — rebuild the PDF text layer as Markdown headings, lists,
 * paragraphs and pipe tables. Font-height heuristics, and the page says so.
 */

import { useEffect, useRef, useState } from "react";
import { FileDropShell } from "@/components/tools/shells/FileDropShell";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { copyText } from "@/lib/tools-kit/copy";
import { downloadText } from "@/lib/tools-kit/download";
import { readBytes } from "@/lib/tools-kit/files";
import { fmt } from "@/lib/tools-kit/format";
import { pdfToMarkdown, type MarkdownResult } from "@/lib/tools-kit/pdf-markdown";
import { MAX_BYTES } from "@/lib/tools-kit/types";

function MarkdownRunner({ files, clear }: { files: File[]; clear: () => void }) {
  const file = files[0];
  const outputRef = useRef<HTMLTextAreaElement | null>(null);
  const [status, setStatus] = useState<"reading" | "done" | "error">("reading");
  const [message, setMessage] = useState<string | null>(null);
  const [result, setResult] = useState<MarkdownResult | null>(null);
  const [copied, setCopied] = useState(false);
  const [progress, setProgress] = useState<{ page: number; total: number } | null>(null);

  useEffect(() => {
    let cancelled = false;

    const run = async () => {
      if (!file) return;
      setStatus("reading");
      setMessage(null);
      setResult(null);
      setCopied(false);
      setProgress(null);

      const bytes = await readBytes(file);
      if (cancelled) return;
      if (!bytes.ok) {
        setStatus("error");
        setMessage(bytes.issues[0].message);
        return;
      }

      const converted = await pdfToMarkdown(bytes.value, {
        onProgress: (page, total) => {
          if (!cancelled) setProgress({ page, total });
        },
      });
      if (cancelled) return;

      if (!converted.ok) {
        setStatus("error");
        setMessage(converted.issues[0].message);
        return;
      }
      setResult(converted.value);
      setStatus("done");
    };

    void run();
    return () => {
      cancelled = true;
    };
  }, [file]);

  const downloadName = `${(file?.name ?? "document").replace(/\.pdf$/i, "")}.md`;

  return (
    <div className="space-y-4" aria-live="polite">
      {status === "reading" && (
        <p className="text-sm text-muted-foreground">
          Reading {progress ? `page ${progress.page} of ${progress.total}…` : "the text layer…"}
        </p>
      )}

      {message && (
        <p className="rounded-md border border-amber-300 bg-amber-50 px-3 py-2 text-sm text-amber-900 dark:border-amber-800 dark:bg-amber-950/40 dark:text-amber-200">
          {message}
        </p>
      )}

      {result && (
        <>
          <div className="flex flex-wrap items-center gap-2">
            <Button
              type="button"
              variant="outline"
              onClick={async () => setCopied(await copyText(result.markdown))}
            >
              {copied ? "Copied" : "Copy Markdown"}
            </Button>
            <Button
              type="button"
              onClick={() => downloadText(result.markdown, downloadName, "text/markdown;charset=utf-8")}
            >
              Download .md
            </Button>
            <Button type="button" variant="ghost" onClick={clear}>
              Start over
            </Button>
          </div>

          <p className="text-sm text-muted-foreground">
            {result.pages} page(s) read · {result.headings} heading(s) · {result.listItems} list item(s)
            · {result.tables} table(s).
          </p>

          {result.warnings.map((warning, index) => (
            <p
              key={index}
              className="rounded-md border border-dashed px-3 py-2 text-sm text-muted-foreground"
            >
              {warning}
            </p>
          ))}

          <Textarea
            ref={outputRef}
            value={result.markdown}
            readOnly
            rows={16}
            spellCheck={false}
            className="font-mono text-xs leading-relaxed bg-muted/40 min-h-[280px]"
            aria-label="Markdown output"
          />
        </>
      )}
    </div>
  );
}

export default function PdfToMarkdownConverterTool() {
  return (
    <FileDropShell
      accept=".pdf,application/pdf"
      maxBytes={MAX_BYTES.pdf}
      instructions={`Drop a PDF up to ${fmt(MAX_BYTES.pdf / (1024 * 1024), 0)} MB. The text layer is rebuilt as Markdown on this device — nothing is uploaded.`}
      renderResult={(files, { clear }) => <MarkdownRunner files={files} clear={clear} />}
    />
  );
}
