"use client";

/** PDF to Grayscale — render, convert, rebuild. */

import { useState } from "react";
import { PDFDocument } from "pdf-lib";
import { FileDropShell } from "@/components/tools/shells/FileDropShell";
import { Button } from "@/components/ui/button";
import { downloadBlob } from "@/lib/tools-kit/download";
import { fmtBytes } from "@/lib/tools-kit/format";
import { GRAY_PRESETS, findPreset, grayscalePixels, thresholdPixels } from "@/lib/tools-kit/pdf-gray";
import { planRender } from "@/lib/tools-kit/pdf-render";
import { MAX_BYTES } from "@/lib/tools-kit/types";
import { openPdf, renderPageToCanvas } from "@/components/tools/pdf/pdfjs";
import { usePdfBytes } from "@/components/tools/pdf/usePdfBytes";

interface Built {
  bytes: Uint8Array;
  pages: number;
  capped: boolean;
}

export default function PdfToGrayscaleTool() {
  return (
    <FileDropShell
      accept=".pdf,application/pdf"
      maxBytes={MAX_BYTES.pdf}
      maxFiles={1}
      instructions="Turn a colour PDF into a grey or black-and-white one, page by page, on this device. Pages become images, so the copyable text layer is dropped — the trade is a much smaller file that prints cheaply."
      renderResult={(files, { clear }) => <Converter file={files[0]} clear={clear} />}
    />
  );
}

function Converter({ file, clear }: { file: File; clear: () => void }) {
  const { bytes, error: readError } = usePdfBytes(file);
  const [presetId, setPresetId] = useState("read");
  const [busy, setBusy] = useState(false);
  const [progress, setProgress] = useState("");
  const [built, setBuilt] = useState<Built | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function run() {
    if (!bytes) return;
    setBusy(true);
    setError(null);
    setBuilt(null);
    setProgress("");
    const preset = findPreset(presetId);
    try {
      const source = await openPdf(bytes);
      const output = await PDFDocument.create();
      let capped = false;

      for (let pageNumber = 1; pageNumber <= source.numPages; pageNumber += 1) {
        setProgress(`第 ${pageNumber} / ${source.numPages} 页`);
        const page = await source.getPage(pageNumber);
        const base = page.getViewport({ scale: 1 });
        const plan = planRender(base.width, base.height, preset.dpi);
        if (plan.capped) capped = true;

        const canvas = document.createElement("canvas");
        await renderPageToCanvas(source, pageNumber, plan.scale, canvas);
        const context = canvas.getContext("2d");
        if (!context) throw new Error("这台设备的浏览器没有可用的 2D 画布。");
        const image = context.getImageData(0, 0, canvas.width, canvas.height);
        if (preset.threshold === undefined) grayscalePixels(image.data);
        else thresholdPixels(image.data, preset.threshold);
        context.putImageData(image, 0, 0);

        const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/jpeg", preset.quality));
        if (!blob) throw new Error("画布无法导出图像，可能是内存不足。");
        const embedded = await output.embedJpg(new Uint8Array(await blob.arrayBuffer()));
        const sheet = output.addPage([base.width, base.height]);
        sheet.drawImage(embedded, { x: 0, y: 0, width: base.width, height: base.height });
        page.cleanup();
      }

      await source.destroy();
      setBuilt({ bytes: new Uint8Array(await output.save()), pages: output.getPageCount(), capped });
    } catch (cause) {
      setError((cause as Error).message);
      setBuilt(null);
    } finally {
      setBusy(false);
      setProgress("");
    }
  }

  const preset = findPreset(presetId);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-end gap-3">
        <label className="flex flex-col gap-1 text-sm">
          预设
          <select
            value={presetId}
            onChange={(event) => setPresetId(event.target.value)}
            className="rounded-md border border-input bg-background px-2 py-1 text-sm"
          >
            {GRAY_PRESETS.map((item) => (
              <option key={item.id} value={item.id}>{item.label}</option>
            ))}
          </select>
        </label>
        <Button onClick={run} disabled={busy || !bytes}>{busy ? progress || "转换中…" : "转成灰度"}</Button>
        <Button variant="ghost" onClick={clear}>换一个文件</Button>
      </div>

      {(readError || error) && <p role="alert" className="text-sm text-destructive">{readError ?? error}</p>}

      {built && (
        <div className="space-y-3">
          <p className="text-sm">
            {built.pages} 页，{fmtBytes(built.bytes.length)}（原文件 {fmtBytes(file.size)}），{preset.dpi} dpi
            {preset.threshold === undefined ? "、灰阶" : `、二值（阈值 ${preset.threshold}）`}。
          </p>
          {built.capped && (
            <p className="text-xs text-amber-600">页面太大，已自动降低分辨率以免浏览器分配超限内存。</p>
          )}
          <p className="rounded-md border border-amber-300 bg-amber-50 p-3 text-xs text-amber-800">
            每一页都变成了图片：文字不能再选中复制，搜索也失效。要保留文字层，颜色只能由生成方重新导出。
          </p>
          <Button size="sm" onClick={() => downloadBlob(new Blob([built.bytes as BlobPart], { type: "application/pdf" }), `${file.name.replace(/\.pdf$/i, "")}-grey.pdf`)}>
            下载 PDF
          </Button>
        </div>
      )}
    </div>
  );
}
