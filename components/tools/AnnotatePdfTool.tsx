"use client";

/** Annotate PDF — stamp one line onto the pages you choose. */

import { useState } from "react";
import { FileDropShell } from "@/components/tools/shells/FileDropShell";
import { Button } from "@/components/ui/button";
import { downloadBlob } from "@/lib/tools-kit/download";
import { ANCHORS, annotatePdf, type Anchor } from "@/lib/tools-kit/pdf-annotate";
import { MAX_BYTES } from "@/lib/tools-kit/types";
import { usePdfBytes } from "@/components/tools/pdf/usePdfBytes";

export default function AnnotatePdfTool() {
  return (
    <FileDropShell
      accept=".pdf,application/pdf"
      maxBytes={MAX_BYTES.pdf}
      maxFiles={1}
      instructions="Stamp a line of text onto a PDF — a signature block, a status, a diagonal watermark. The text is drawn into the page, so it survives printing and shows in every viewer. Latin characters only: the built-in font cannot draw Chinese."
      renderResult={(files, { clear }) => <Stamper file={files[0]} clear={clear} />}
    />
  );
}

function Stamper({ file, clear }: { file: File; clear: () => void }) {
  const { bytes, error: readError } = usePdfBytes(file);
  const [text, setText] = useState("CONFIDENTIAL");
  const [pages, setPages] = useState("all");
  const [anchor, setAnchor] = useState<Anchor>("diagonal");
  const [sizePt, setSizePt] = useState(48);
  const [ink, setInk] = useState(200);
  const [opacity, setOpacity] = useState(0.35);
  const [result, setResult] = useState<{ bytes: Uint8Array; pagesStamped: number[]; total: number } | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function run() {
    if (!bytes) return;
    setBusy(true);
    setError(null);
    try {
      setResult(await annotatePdf(bytes, { text, pages, anchor, sizePt, ink, opacity }));
    } catch (cause) {
      setError((cause as Error).message);
      setResult(null);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-4">
      <div className="grid gap-3 sm:grid-cols-2">
        <label className="flex flex-col gap-1 text-sm">
          文字
          <input value={text} onChange={(event) => setText(event.target.value)} className="rounded-md border border-input bg-background px-2 py-1 text-sm" />
        </label>
        <label className="flex flex-col gap-1 text-sm">
          页码（all / 1 / 1-3 / last）
          <input value={pages} onChange={(event) => setPages(event.target.value)} className="rounded-md border border-input bg-background px-2 py-1 text-sm" />
        </label>
        <label className="flex flex-col gap-1 text-sm">
          位置
          <select value={anchor} onChange={(event) => setAnchor(event.target.value as Anchor)} className="rounded-md border border-input bg-background px-2 py-1 text-sm">
            {ANCHORS.map((item) => <option key={item.id} value={item.id}>{item.label}</option>)}
          </select>
        </label>
        <label className="flex flex-col gap-1 text-sm">
          字号 {sizePt} pt
          <input type="range" min={6} max={144} value={sizePt} onChange={(event) => setSizePt(Number(event.target.value))} />
        </label>
        <label className="flex flex-col gap-1 text-sm">
          灰度 {ink}
          <input type="range" min={0} max={255} value={ink} onChange={(event) => setInk(Number(event.target.value))} />
        </label>
        <label className="flex flex-col gap-1 text-sm">
          不透明度 {opacity.toFixed(2)}
          <input type="range" min={0.05} max={1} step={0.05} value={opacity} onChange={(event) => setOpacity(Number(event.target.value))} />
        </label>
      </div>

      <div className="flex flex-wrap gap-2">
        <Button onClick={run} disabled={busy || !bytes}>{busy ? "盖章中…" : "生成"}</Button>
        <Button variant="ghost" onClick={clear}>换一个文件</Button>
      </div>

      {(readError || error) && <p role="alert" className="text-sm text-destructive">{readError ?? error}</p>}

      {result && (
        <div className="space-y-3">
          <p className="text-sm">已在第 {result.pagesStamped.slice(0, 12).join("、")}{result.pagesStamped.length > 12 ? " 等" : ""} 页盖章（共 {result.total} 页）。</p>
          <Button size="sm" onClick={() => downloadBlob(new Blob([result.bytes as BlobPart], { type: "application/pdf" }), `${file.name.replace(/\.pdf$/i, "")}-stamped.pdf`)}>
            下载 PDF
          </Button>
          <p className="text-xs text-muted-foreground">
            文字被画进页面，不是注释：打印、转图片、被其他系统读取时都还在。原来的文字层没有被改动。
          </p>
        </div>
      )}
    </div>
  );
}
