"use client";

/** PDF Viewer — read a PDF here without handing it to anyone. */

import { useCallback, useEffect, useRef, useState } from "react";
import { FileDropShell } from "@/components/tools/shells/FileDropShell";
import { Button } from "@/components/ui/button";
import { MAX_BYTES } from "@/lib/tools-kit/types";
import { openPdf, renderPageToCanvas, type PdfDocumentProxy } from "@/components/tools/pdf/pdfjs";
import { usePdfBytes } from "@/components/tools/pdf/usePdfBytes";

export default function PdfViewerTool() {
  return (
    <FileDropShell
      accept=".pdf,application/pdf"
      maxBytes={MAX_BYTES.pdf}
      maxFiles={1}
      instructions="Open a PDF to read it here. The file is parsed in this tab and never uploaded — useful for a contract or a medical letter."
      renderResult={(files, { clear }) => <Viewer file={files[0]} clear={clear} />}
    />
  );
}

function Viewer({ file, clear }: { file: File; clear: () => void }) {
  const { bytes, error: readError } = usePdfBytes(file);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [doc, setDoc] = useState<PdfDocumentProxy | null>(null);
  const [page, setPage] = useState(1);
  const [zoom, setZoom] = useState(1.2);
  const [error, setError] = useState<string | null>(null);
  const [rendering, setRendering] = useState(false);

  useEffect(() => {
    if (!bytes) return;
    let cancelled = false;
    let opened: PdfDocumentProxy | null = null;
    (async () => {
      try {
        opened = await openPdf(bytes);
        if (cancelled) {
          await opened.destroy();
          return;
        }
        setDoc(opened);
        setPage(1);
        setError(null);
      } catch (cause) {
        if (!cancelled) setError((cause as Error).message);
      }
    })();
    return () => {
      cancelled = true;
      opened?.destroy().catch(() => undefined);
    };
  }, [bytes]);

  const draw = useCallback(async () => {
    if (!doc || !canvasRef.current) return;
    setRendering(true);
    try {
      await renderPageToCanvas(doc, page, zoom, canvasRef.current);
    } catch (cause) {
      setError((cause as Error).message);
    } finally {
      setRendering(false);
    }
  }, [doc, page, zoom]);

  useEffect(() => {
    void draw();
  }, [draw]);

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-2">
        <Button size="sm" variant="outline" onClick={() => setPage((p) => Math.max(1, p - 1))} disabled={!doc || page <= 1}>
          上一页
        </Button>
        <span className="text-sm tabular-nums">
          {doc ? `第 ${page} / ${doc.numPages} 页` : "读取中…"}
        </span>
        <Button
          size="sm"
          variant="outline"
          onClick={() => setPage((p) => (doc ? Math.min(doc.numPages, p + 1) : p))}
          disabled={!doc || page >= doc.numPages}
        >
          下一页
        </Button>
        <label className="flex items-center gap-2 text-sm">
          缩放
          <input
            type="range"
            min={0.4}
            max={3}
            step={0.1}
            value={zoom}
            onChange={(event) => setZoom(Number(event.target.value))}
          />
          <span className="tabular-nums">{Math.round(zoom * 100)}%</span>
        </label>
        <Button size="sm" variant="ghost" onClick={clear}>换一个文件</Button>
      </div>

      {(readError || error) && <p role="alert" className="text-sm text-destructive">{readError ?? error}</p>}

      <div className="overflow-auto rounded-md border bg-muted/30 p-3">
        <canvas ref={canvasRef} className="mx-auto block max-w-full bg-white shadow-sm" />
      </div>
      {rendering && <p className="text-xs text-muted-foreground">正在渲染…</p>}
      <p className="text-xs text-muted-foreground">
        页内链接、表单和批注不在这里响应——这是渲染视图，不是完整阅读器。需要搜索文字请用「PDF 文字提取」。
      </p>
    </div>
  );
}
