"use client";

/** PDF Tiler — cut each page into a grid of pages, keeping the vectors. */

import { useEffect, useState } from "react";
import { FileDropShell } from "@/components/tools/shells/FileDropShell";
import { Button } from "@/components/ui/button";
import { downloadBlob } from "@/lib/tools-kit/download";
import { fmtBytes } from "@/lib/tools-kit/format";
import { pdfStem, tilePdf, type TileResult } from "@/lib/tools-kit/pdf-ops";
import { MAX_BYTES } from "@/lib/tools-kit/types";

export default function PdfTilerTool() {
  return (
    <FileDropShell
      accept=".pdf,application/pdf"
      maxBytes={MAX_BYTES.pdf}
      maxFiles={1}
      instructions="A wall poster or a huge drawing prints on A4 only in pieces. Drop the PDF, choose the grid, and every tile becomes its own page."
      renderResult={(files, { clear }) => <Tiler file={files[0]} clear={clear} />}
    />
  );
}

function Tiler({ file, clear }: { file: File; clear: () => void }) {
  const [cols, setCols] = useState(2);
  const [rows, setRows] = useState(2);
  const [overlap, setOverlap] = useState(4);
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<TileResult | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setResult(null);
    setError(null);
  }, [file, cols, rows, overlap]);

  async function run() {
    setBusy(true);
    setError(null);
    try {
      setResult(await tilePdf(new Uint8Array(await file.arrayBuffer()), { cols, rows, overlap }));
    } catch (cause) {
      setError((cause as Error).message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-end gap-4">
        {[
          { label: "横向切块", value: cols, set: setCols },
          { label: "纵向切块", value: rows, set: setRows },
          { label: "重叠 (pt)", value: overlap, set: setOverlap },
        ].map((field) => (
          <label key={field.label} className="flex flex-col gap-1 text-sm">
            {field.label}
            <input
              type="number"
              min={field.label === "重叠 (pt)" ? 0 : 1}
              max={field.label === "重叠 (pt)" ? 36 : 10}
              value={field.value}
              onChange={(event) => field.set(Math.max(0, Number(event.target.value) || 0))}
              className="w-24 rounded-md border border-input bg-background px-2 py-1 text-sm"
            />
          </label>
        ))}
        <Button onClick={run} disabled={busy}>{busy ? "切分中…" : "开始切分"}</Button>
        <Button variant="ghost" onClick={clear}>换一个文件</Button>
      </div>

      {error && <p role="alert" className="text-sm text-destructive">{error}</p>}

      {result && (
        <div className="space-y-2 rounded-md border p-3 text-sm">
          <p>
            原 {result.sourcePages} 页 → 新文件 {result.pagesOut} 页（每页 {result.tilesPerPage} 块），
            体积 {fmtBytes(result.bytes.byteLength)}。
          </p>
          <p className="text-xs text-muted-foreground">
            每块是从原页裁切后嵌入的，文字仍是文字、线条仍是矢量；重叠 {overlap} pt 用于防止拼接处丢边。
          </p>
          <Button
            size="sm"
            onClick={() => downloadBlob(new Blob([new Uint8Array(result.bytes)], { type: "application/pdf" }), `${pdfStem(file.name)}-tiled.pdf`)}
          >
            下载切分后的 PDF
          </Button>
        </div>
      )}
    </div>
  );
}
