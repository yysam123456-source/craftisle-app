"use client";

/** Notebook to PDF — a printable copy of a .ipynb. */

import { useState } from "react";
import { FileDropShell } from "@/components/tools/shells/FileDropShell";
import { Button } from "@/components/ui/button";
import { downloadBlob } from "@/lib/tools-kit/download";
import { cellsToText, notebookToPdf, parseNotebook, type Notebook } from "@/lib/tools-kit/ipynb";
import { MAX_BYTES } from "@/lib/tools-kit/types";

interface Built {
  pages: number;
  codeCells: number;
  markdownCells: number;
  skipped: number;
  bytes: Uint8Array;
}

export default function IpynbToPdfConverterTool() {
  return (
    <FileDropShell
      accept=".ipynb,application/json"
      maxBytes={MAX_BYTES.text}
      maxFiles={1}
      instructions="Turn a Jupyter notebook into a PDF you can hand around: code in a monospace face, output under it, long lines wrapped instead of clipped. The notebook itself is never uploaded."
      renderResult={(files, { clear }) => <Converter file={files[0]} clear={clear} />}
    />
  );
}

function Converter({ file, clear }: { file: File; clear: () => void }) {
  const [notebook, setNotebook] = useState<Notebook | null>(null);
  const [built, setBuilt] = useState<Built | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function run() {
    setBusy(true);
    setError(null);
    try {
      const text = await file.text();
      const parsed = parseNotebook(text);
      setNotebook(parsed);
      const result = await notebookToPdf(parsed, { title: file.name });
      setBuilt({
        pages: result.pages,
        codeCells: result.codeCells,
        markdownCells: result.markdownCells,
        skipped: result.skipped,
        bytes: result.bytes,
      });
    } catch (cause) {
      setError((cause as Error).message);
      setBuilt(null);
      setNotebook(null);
    } finally {
      setBusy(false);
    }
  }

  const stem = file.name.replace(/\.ipynb$/i, "");

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2">
        <Button onClick={run} disabled={busy}>{busy ? "生成中…" : "生成 PDF"}</Button>
        <Button variant="ghost" onClick={clear}>换一个文件</Button>
      </div>

      {error && <p role="alert" className="text-sm text-destructive">{error}</p>}

      {built && notebook && (
        <div className="space-y-3">
          <p className="text-sm">
            共 {notebook.cells.length} 个单元格：{built.markdownCells} 个 Markdown、{built.codeCells} 个代码
            {built.skipped > 0 ? `，跳过 ${built.skipped} 个空单元格` : ""}，排成 {built.pages} 页。
          </p>
          <div className="flex flex-wrap gap-2">
            <Button
              size="sm"
              onClick={() => downloadBlob(new Blob([built.bytes as BlobPart], { type: "application/pdf" }), `${stem}.pdf`)}
            >
              下载 PDF
            </Button>
            <Button
              size="sm"
              variant="outline"
              onClick={() => navigator.clipboard.writeText(cellsToText(notebook))}
            >
              复制纯文本
            </Button>
          </div>
          <p className="text-xs text-muted-foreground">
            图片输出与富格式表格不在文字版内；代码、Markdown 与文本输出会完整保留。
          </p>
        </div>
      )}
    </div>
  );
}
