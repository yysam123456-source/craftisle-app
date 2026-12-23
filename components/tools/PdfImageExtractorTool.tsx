"use client";

/** PDF Image Extractor — render pages to PNG or JPEG for reuse. */

import { useState } from "react";
import { FileDropShell } from "@/components/tools/shells/FileDropShell";
import { Button } from "@/components/ui/button";
import { downloadBlob } from "@/lib/tools-kit/download";
import { pdfStem } from "@/lib/tools-kit/pdf-ops";
import { parsePageRange } from "@/lib/tools-kit/pdf-text";
import { pageImageName, planRender } from "@/lib/tools-kit/pdf-render";
import { MAX_BYTES } from "@/lib/tools-kit/types";
import { openPdf, renderPageToCanvas } from "@/components/tools/pdf/pdfjs";
import { usePdfBytes } from "@/components/tools/pdf/usePdfBytes";

interface Rendered {
  page: number;
  blob: Blob;
  width: number;
  height: number;
  capped: boolean;
}

export default function PdfImageExtractorTool() {
  return (
    <FileDropShell
      accept=".pdf,application/pdf"
      maxBytes={MAX_BYTES.pdf}
      maxFiles={1}
      instructions="Turn pages into images at a chosen resolution, for slides or a thumbnail. Pages are rendered, not unpacked: the output is a picture of the page."
      renderResult={(files, { clear }) => <Renderer file={files[0]} clear={clear} />}
    />
  );
}

function Renderer({ file, clear }: { file: File; clear: () => void }) {
  const { bytes, error: readError } = usePdfBytes(file);
  const [dpi, setDpi] = useState(150);
  const [format, setFormat] = useState<"png" | "jpg">("png");
  const [range, setRange] = useState("");
  const [busy, setBusy] = useState(false);
  const [out, setOut] = useState<Rendered[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function run() {
    if (!bytes) return;
    setBusy(true);
    setError(null);
    setOut(null);
    try {
      const doc = await openPdf(bytes);
      const parsed = parsePageRange(range, doc.numPages);
      if (parsed.pages.length > 40) throw new Error("一次最多渲染 40 页，请分批或缩小页码范围，否则标签页容易内存不足。");
      const results: Rendered[] = [];
      const canvas = document.createElement("canvas");

      for (const pageNumber of parsed.pages) {
        const page = await doc.getPage(pageNumber);
        const base = page.getViewport({ scale: 1 });
        const plan = planRender(base.width, base.height, dpi);
        await renderPageToCanvas(doc, pageNumber, plan.scale, canvas);
        const blob = await new Promise<Blob | null>((resolve) =>
          canvas.toBlob(resolve, format === "png" ? "image/png" : "image/jpeg", format === "jpg" ? 0.92 : undefined),
        );
        if (!blob) throw new Error(`第 ${pageNumber} 页无法导出图片。`);
        results.push({ page: pageNumber, blob, width: canvas.width, height: canvas.height, capped: plan.capped });
      }

      await doc.destroy();
      setOut(results);
    } catch (cause) {
      setError((cause as Error).message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-end gap-4">
        <label className="flex flex-col gap-1 text-sm">
          分辨率 (dpi)
          <input
            type="number"
            min={36}
            max={600}
            step={6}
            value={dpi}
            onChange={(event) => setDpi(Math.max(36, Math.min(600, Number(event.target.value) || 150)))}
            className="w-24 rounded-md border border-input bg-background px-2 py-1 text-sm"
          />
        </label>
        <label className="flex flex-col gap-1 text-sm">
          格式
          <select value={format} onChange={(event) => setFormat(event.target.value as "png" | "jpg")} className="rounded-md border border-input bg-background px-2 py-1 text-sm">
            <option value="png">PNG（无损，适合文字）</option>
            <option value="jpg">JPEG（小，适合照片）</option>
          </select>
        </label>
        <label className="flex flex-col gap-1 text-sm">
          页码（留空 = 全部）
          <input value={range} onChange={(event) => setRange(event.target.value)} placeholder="1,3-5" className="w-36 rounded-md border border-input bg-background px-2 py-1 text-sm" />
        </label>
        <Button onClick={run} disabled={busy || !bytes}>{busy ? "渲染中…" : "渲染成图片"}</Button>
        <Button variant="ghost" onClick={clear}>换一个文件</Button>
      </div>

      {(readError || error) && <p role="alert" className="text-sm text-destructive">{readError ?? error}</p>}

      {out && (
        <div className="space-y-2">
          <p className="text-sm">已渲染 {out.length} 张：</p>
          {out.some((item) => item.capped) && (
            <p className="text-xs text-amber-600">部分页面按像素上限降了分辨率（超过 4000 万像素的画布多数浏览器分配不出来）。</p>
          )}
          <ul className="divide-y rounded-md border text-sm">
            {out.map((item) => {
              const name = pageImageName(pdfStem(file.name), item.page, out.length, format);
              return (
                <li key={item.page} className="flex flex-wrap items-center justify-between gap-2 px-3 py-2">
                  <span>
                    第 {item.page} 页 · {item.width} × {item.height} · {(item.blob.size / 1024).toFixed(0)} KB
                  </span>
                  <Button size="sm" variant="outline" onClick={() => downloadBlob(item.blob, name)}>下载</Button>
                </li>
              );
            })}
          </ul>
          <Button
            size="sm"
            onClick={() => out.forEach((item) => downloadBlob(item.blob, pageImageName(pdfStem(file.name), item.page, out.length, format)))}
          >
            全部下载（浏览器可能要求允许多文件）
          </Button>
          <p className="text-xs text-muted-foreground">
            说明：这是「把页面画成图」，页内嵌入的原始照片不会被原样取出——那种提取需要解包图像对象，本工具不做。
          </p>
        </div>
      )}
    </div>
  );
}
