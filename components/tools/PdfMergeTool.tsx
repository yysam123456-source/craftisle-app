"use client";

/** PDF Merge — join files in the order you choose. */

import { useState } from "react";
import { ArrowDown, ArrowUp } from "lucide-react";
import { FileDropShell } from "@/components/tools/shells/FileDropShell";
import { Button } from "@/components/ui/button";
import { downloadBlob } from "@/lib/tools-kit/download";
import { fmtBytes } from "@/lib/tools-kit/format";
import { mergePdfs, moveItem, type MergeResult } from "@/lib/tools-kit/pdf-merge";
import { MAX_BYTES } from "@/lib/tools-kit/types";

export default function PdfMergeTool() {
  return (
    <FileDropShell
      accept=".pdf,application/pdf"
      maxBytes={MAX_BYTES.pdf}
      maxFiles={30}
      multiple
      instructions="Join several PDFs into one, in the order shown. Pages are copied, not re-encoded, so text stays selectable and images keep their original quality. Nothing is uploaded."
      renderResult={(files, { clear }) => (
        // Keyed on the file list so dropping a new batch remounts with a fresh
        // order instead of mutating state during render.
        <Merger key={files.map((file) => `${file.name}:${file.size}`).join("|")} files={files} clear={clear} />
      )}
    />
  );
}

function Merger({ files, clear }: { files: File[]; clear: () => void }) {
  const [order, setOrder] = useState<File[]>(files);
  const [result, setResult] = useState<MergeResult | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function run() {
    setBusy(true);
    setError(null);
    try {
      const sources = await Promise.all(
        order.map(async (file) => ({ name: file.name, bytes: new Uint8Array(await file.arrayBuffer()) })),
      );
      setResult(await mergePdfs(sources));
    } catch (cause) {
      setError((cause as Error).message);
      setResult(null);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-4">
      <ol className="divide-y rounded-md border">
        {order.map((file, index) => (
          <li key={`${file.name}-${index}`} className="flex items-center gap-2 px-3 py-2 text-sm">
            <span className="w-6 text-xs text-muted-foreground">{index + 1}</span>
            <span className="min-w-0 flex-1 truncate">{file.name}</span>
            <span className="text-xs text-muted-foreground">{fmtBytes(file.size)}</span>
            <Button
              size="sm"
              variant="ghost"
              aria-label="上移"
              disabled={index === 0}
              onClick={() => { setOrder((current) => moveItem(current, index, index - 1)); setResult(null); }}
            >
              <ArrowUp className="h-4 w-4" />
            </Button>
            <Button
              size="sm"
              variant="ghost"
              aria-label="下移"
              disabled={index === order.length - 1}
              onClick={() => { setOrder((current) => moveItem(current, index, index + 1)); setResult(null); }}
            >
              <ArrowDown className="h-4 w-4" />
            </Button>
          </li>
        ))}
      </ol>

      <div className="flex flex-wrap gap-2">
        <Button onClick={run} disabled={busy || order.length < 1}>{busy ? "合并中…" : "合并"}</Button>
        <Button variant="ghost" onClick={clear}>换一批文件</Button>
      </div>

      {error && <p role="alert" className="text-sm text-destructive">{error}</p>}

      {result && (
        <div className="space-y-3">
          <p className="text-sm">合并完成：{result.order.length} 份文件，共 {result.pages} 页，{fmtBytes(result.bytes.length)}。</p>
          {result.skipped.length > 0 && (
            <p className="rounded-md border border-amber-300 bg-amber-50 p-3 text-xs text-amber-800">
              这些文件没并进去：{result.skipped.map((item) => `${item.name}（${item.reason}）`).join("；")}
            </p>
          )}
          <Button size="sm" onClick={() => downloadBlob(new Blob([result.bytes as BlobPart], { type: "application/pdf" }), "merged.pdf")}>
            下载合并结果
          </Button>
          <p className="text-xs text-muted-foreground">书签与表单域会随页复制过来；跨文件的页码不会重排。</p>
        </div>
      )}
    </div>
  );
}
