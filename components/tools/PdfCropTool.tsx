"use client";

/** Crop PDF — shrink the visible box by fixed margins on every page. */

import { useState } from "react";
import { FileDropShell } from "@/components/tools/shells/FileDropShell";
import { Button } from "@/components/ui/button";
import { downloadBlob } from "@/lib/tools-kit/download";
import { fmtBytes } from "@/lib/tools-kit/format";
import { cropPdf, type CropResult } from "@/lib/tools-kit/pdf-pages";
import { pdfStem } from "@/lib/tools-kit/pdf-ops";
import { MAX_BYTES } from "@/lib/tools-kit/types";
import { usePdfBytes } from "@/components/tools/pdf/usePdfBytes";

export default function PdfCropTool() {
  return (
    <FileDropShell
      accept=".pdf,application/pdf"
      maxBytes={MAX_BYTES.pdf}
      maxFiles={1}
      instructions="Trim white borders off a scan, or cut a page down to its content. Margins are applied to every page from the current visible area."
      renderResult={(files, { clear }) => <Cropper file={files[0]} clear={clear} />}
    />
  );
}

function Cropper({ file, clear }: { file: File; clear: () => void }) {
  const { bytes, error: readError } = usePdfBytes(file);
  const [m, setM] = useState({ top: 10, right: 10, bottom: 10, left: 10 });
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<CropResult | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function run() {
    if (!bytes) return;
    setBusy(true);
    setError(null);
    try {
      setResult(await cropPdf(bytes, m));
    } catch (cause) {
      setError((cause as Error).message);
      setResult(null);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {(["top", "right", "bottom", "left"] as const).map((side) => (
          <label key={side} className="flex flex-col gap-1 text-sm">
            {{ top: "上 (mm)", right: "右 (mm)", bottom: "下 (mm)", left: "左 (mm)" }[side]}
            <input
              type="number"
              min={0}
              max={80}
              value={m[side]}
              onChange={(event) => setM({ ...m, [side]: Math.max(0, Number(event.target.value) || 0) })}
              className="rounded-md border border-input bg-background px-2 py-1 text-sm"
            />
          </label>
        ))}
      </div>
      <div className="flex flex-wrap gap-2">
        <Button onClick={run} disabled={busy || !bytes}>{busy ? "裁剪中…" : "裁剪并下载"}</Button>
        <Button variant="ghost" onClick={clear}>换一个文件</Button>
      </div>
      {(readError || error) && <p role="alert" className="text-sm text-destructive">{readError ?? error}</p>}
      {result && (
        <div className="space-y-2 rounded-md border p-3 text-sm">
          <p>
            {result.pages} 页已裁剪，成品页面 {result.first.widthMm} × {result.first.heightMm} mm（
            {fmtBytes(result.bytes.byteLength)}）。
          </p>
          <p className="text-xs text-muted-foreground">
            裁剪只改可见范围（CropBox），页面上的内容没有重排；如果需要真正去掉被裁掉的图形数据，请配合「PDF 元数据清理」或印刷前重制。
          </p>
          <Button
            size="sm"
            onClick={() => downloadBlob(new Blob([new Uint8Array(result.bytes)], { type: "application/pdf" }), `${pdfStem(file.name)}-cropped.pdf`)}
          >
            下载裁剪后的 PDF
          </Button>
        </div>
      )}
    </div>
  );
}
