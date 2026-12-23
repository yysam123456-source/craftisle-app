"use client";

/** PDF Booklet — 2-up saddle-stitch imposition. */

import { useState } from "react";
import { FileDropShell } from "@/components/tools/shells/FileDropShell";
import { Button } from "@/components/ui/button";
import { downloadBlob } from "@/lib/tools-kit/download";
import { fmtBytes } from "@/lib/tools-kit/format";
import { bookletImpose, type BookletResult } from "@/lib/tools-kit/pdf-pages";
import { pdfStem } from "@/lib/tools-kit/pdf-ops";
import { MAX_BYTES } from "@/lib/tools-kit/types";
import { usePdfBytes } from "@/components/tools/pdf/usePdfBytes";

export default function PdfBookletPagesPerSheetTool() {
  return (
    <FileDropShell
      accept=".pdf,application/pdf"
      maxBytes={MAX_BYTES.pdf}
      maxFiles={1}
      instructions="Print a folded booklet: two pages per side, ordered so the stack folds into a booklet after stapling. Works best on a duplex printer."
      renderResult={(files, { clear }) => <Imposer file={files[0]} clear={clear} />}
    />
  );
}

function Imposer({ file, clear }: { file: File; clear: () => void }) {
  const { bytes, error: readError } = usePdfBytes(file);
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<BookletResult | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function run() {
    if (!bytes) return;
    setBusy(true);
    setError(null);
    try {
      setResult(await bookletImpose(bytes));
    } catch (cause) {
      setError((cause as Error).message);
      setResult(null);
    } finally {
      setBusy(false);
    }
  }

  const label = (index: number) => (result && index >= result.sourcePages ? "空白" : `第 ${index + 1} 页`);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap gap-2">
        <Button onClick={run} disabled={busy || !bytes}>{busy ? "拼版中…" : "生成小册子拼版"}</Button>
        <Button variant="ghost" onClick={clear}>换一个文件</Button>
      </div>
      {(readError || error) && <p role="alert" className="text-sm text-destructive">{readError ?? error}</p>}
      {result && (
        <div className="space-y-3">
          <p className="text-sm">
            原 {result.sourcePages} 页 → 补齐到 {result.paddedPages} 页，共 {result.sheets} 张纸（双面，每面 2 页），
            单张展开 {result.sheetMm.width} × {result.sheetMm.height} mm。
          </p>
          <div className="overflow-x-auto rounded-md border">
            <table className="w-full text-sm">
              <thead className="bg-muted/40">
                <tr>
                  <th className="px-2 py-2 text-left font-medium">张</th>
                  <th className="px-2 py-2 text-left font-medium">正面（左 | 右）</th>
                  <th className="px-2 py-2 text-left font-medium">背面（左 | 右）</th>
                </tr>
              </thead>
              <tbody>
                {Array.from({ length: result.sheets / 2 }).map((_, sheet) => (
                  <tr key={sheet} className="border-t">
                    <td className="px-2 py-1.5">{sheet + 1}</td>
                    <td className="px-2 py-1.5">{result.order[sheet * 2].map(label).join(" | ")}</td>
                    <td className="px-2 py-1.5">{result.order[sheet * 2 + 1].map(label).join(" | ")}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <ul className="list-disc space-y-1 pl-5 text-xs text-muted-foreground">
            <li>打印设置：双面、<strong>短边翻转</strong>、实际大小 100%，不要缩放。</li>
            <li>印完按页码顺序叠齐，沿中线对折，再装订脊背。</li>
            <li>页数不是 4 的倍数时会补空白页，最后一张的外侧可能是空白。</li>
          </ul>
          <Button
            size="sm"
            onClick={() => downloadBlob(new Blob([new Uint8Array(result.bytes)], { type: "application/pdf" }), `${pdfStem(file.name)}-booklet.pdf`)}
          >
            下载拼版 PDF
          </Button>
        </div>
      )}
    </div>
  );
}
