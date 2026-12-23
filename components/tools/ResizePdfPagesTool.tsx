"use client";

/** Resize PDF Pages — put every page on a standard sheet. */

import { useState } from "react";
import { FileDropShell } from "@/components/tools/shells/FileDropShell";
import { Button } from "@/components/ui/button";
import { downloadBlob } from "@/lib/tools-kit/download";
import { fmtBytes } from "@/lib/tools-kit/format";
import { resizePdfPages, type FitMode, type PageTarget, type ResizeResult } from "@/lib/tools-kit/pdf-pages";
import { pdfStem } from "@/lib/tools-kit/pdf-ops";
import { MAX_BYTES } from "@/lib/tools-kit/types";
import { usePdfBytes } from "@/components/tools/pdf/usePdfBytes";

export default function ResizePdfPagesTool() {
  return (
    <FileDropShell
      accept=".pdf,application/pdf"
      maxBytes={MAX_BYTES.pdf}
      maxFiles={1}
      instructions="Mixed A4 and Letter pages annoy every printer and every binder. This puts each page on one sheet size, keeping the aspect ratio unless you ask it not to."
      renderResult={(files, { clear }) => <Resizer file={files[0]} clear={clear} />}
    />
  );
}

function Resizer({ file, clear }: { file: File; clear: () => void }) {
  const { bytes, error: readError } = usePdfBytes(file);
  const [target, setTarget] = useState<PageTarget>("a4");
  const [mode, setMode] = useState<FitMode>("fit");
  const [landscape, setLandscape] = useState(false);
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<ResizeResult | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function run() {
    if (!bytes) return;
    setBusy(true);
    setError(null);
    try {
      setResult(await resizePdfPages(bytes, { target, mode, landscape }));
    } catch (cause) {
      setError((cause as Error).message);
      setResult(null);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-end gap-4">
        <label className="flex flex-col gap-1 text-sm">
          目标纸张
          <select value={target} onChange={(event) => setTarget(event.target.value as PageTarget)} className="rounded-md border border-input bg-background px-2 py-1 text-sm">
            <option value="a4">A4</option>
            <option value="letter">Letter</option>
            <option value="a3">A3</option>
          </select>
        </label>
        <label className="flex flex-col gap-1 text-sm">
          缩放方式
          <select value={mode} onChange={(event) => setMode(event.target.value as FitMode)} className="rounded-md border border-input bg-background px-2 py-1 text-sm">
            <option value="fit">等比缩放（留白）</option>
            <option value="fill">拉伸铺满（会变形）</option>
          </select>
        </label>
        <label className="flex items-center gap-2 text-sm">
          <input type="checkbox" checked={landscape} onChange={(event) => setLandscape(event.target.checked)} />
          横向
        </label>
        <Button onClick={run} disabled={busy || !bytes}>{busy ? "处理中…" : "统一页面尺寸"}</Button>
        <Button variant="ghost" onClick={clear}>换一个文件</Button>
      </div>
      {(readError || error) && <p role="alert" className="text-sm text-destructive">{readError ?? error}</p>}
      {result && (
        <div className="space-y-2 rounded-md border p-3 text-sm">
          <p>{result.pages} 页已排到 {result.target.toUpperCase()}（{result.mode === "fit" ? "等比" : "拉伸"}），{fmtBytes(result.bytes.byteLength)}。</p>
          {result.scaledUp && <p className="text-xs text-amber-600">原页面比目标纸小，已被放大：位图内容放大会变糊，矢量内容不受影响。</p>}
          <Button
            size="sm"
            onClick={() => downloadBlob(new Blob([new Uint8Array(result.bytes)], { type: "application/pdf" }), `${pdfStem(file.name)}-${target}.pdf`)}
          >
            下载统一尺寸后的 PDF
          </Button>
        </div>
      )}
    </div>
  );
}
