"use client";

/** Photo contact sheet: a grid of thumbnails on one PNG, with optional captions. */

import { useState } from "react";
import { FileDropShell } from "@/components/tools/shells/FileDropShell";
import { Button } from "@/components/ui/button";
import { downloadBlob } from "@/lib/tools-kit/download";
import { planContactSheet } from "@/lib/tools-kit/layout";
import { MAX_BYTES } from "@/lib/tools-kit/types";

export default function PhotoContactSheetTool() {
  return (
    <FileDropShell
      accept="image/*"
      multiple
      maxFiles={36}
      maxBytes={MAX_BYTES.image}
      instructions="Pick up to 36 photos and get one contact sheet PNG. Thumbnails are cropped to fill each cell, so a sheet stays a tidy grid whatever the aspect ratios."
      renderResult={(files) => <Sheet files={files} />}
    />
  );
}

function Sheet({ files }: { files: File[] }) {
  const [columns, setColumns] = useState(4);
  const [cell, setCell] = useState(240);
  const [gap, setGap] = useState(12);
  const [margin, setMargin] = useState(24);
  const [captions, setCaptions] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [preview, setPreview] = useState<{ url: string; width: number; height: number } | null>(null);

  const plan = planContactSheet({ count: files.length, columns, cellWidth: cell, cellHeight: cell, gap, margin });

  async function render() {
    setBusy(true);
    setError(null);
    try {
      const images = await Promise.all(
        files.map(async (file) => {
          const bitmap = await createImageBitmap(file);
          return bitmap;
        }),
      );
      const canvas = document.createElement("canvas");
      canvas.width = plan.width;
      canvas.height = plan.height;
      const context = canvas.getContext("2d");
      if (!context) throw new Error("没有可用的 2D 画布。");
      context.fillStyle = "#ffffff";
      context.fillRect(0, 0, plan.width, plan.height);
      plan.cells.forEach((cellRect, index) => {
        const image = images[index];
        if (!image) return;
        const scale = Math.max(cellRect.width / image.width, cellRect.height / image.height);
        const drawWidth = image.width * scale;
        const drawHeight = image.height * scale;
        context.save();
        context.beginPath();
        context.rect(cellRect.x, cellRect.y, cellRect.width, cellRect.height);
        context.clip();
        context.drawImage(
          image,
          cellRect.x + (cellRect.width - drawWidth) / 2,
          cellRect.y + (cellRect.height - drawHeight) / 2,
          drawWidth,
          drawHeight,
        );
        context.restore();
        if (captions) {
          const label = files[index]?.name ?? "";
          context.fillStyle = "rgba(0,0,0,0.55)";
          context.fillRect(cellRect.x, cellRect.y + cellRect.height - 22, cellRect.width, 22);
          context.fillStyle = "#ffffff";
          context.font = "12px ui-sans-serif, system-ui, sans-serif";
          context.fillText(label.length > 28 ? `${label.slice(0, 27)}…` : label, cellRect.x + 6, cellRect.y + cellRect.height - 7);
        }
        image.close?.();
      });
      const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/png"));
      if (!blob) throw new Error("画布导出失败，可能是尺寸过大。");
      if (preview) URL.revokeObjectURL(preview.url);
      setPreview({ url: URL.createObjectURL(blob), width: plan.width, height: plan.height });
    } catch (cause) {
      setError((cause as Error).message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-end gap-3 text-sm">
        <label className="flex flex-col gap-1">
          <span className="text-xs text-muted-foreground">列数</span>
          <input type="number" min={1} max={8} value={columns} onChange={(event) => setColumns(Number(event.target.value) || 1)} className="h-9 w-20 rounded-md border bg-background px-2 tabular-nums" />
        </label>
        <label className="flex flex-col gap-1">
          <span className="text-xs text-muted-foreground">格子边长</span>
          <input type="number" min={80} max={800} step={20} value={cell} onChange={(event) => setCell(Number(event.target.value) || 200)} className="h-9 w-24 rounded-md border bg-background px-2 tabular-nums" />
        </label>
        <label className="flex flex-col gap-1">
          <span className="text-xs text-muted-foreground">间距</span>
          <input type="number" min={0} max={80} value={gap} onChange={(event) => setGap(Number(event.target.value) || 0)} className="h-9 w-20 rounded-md border bg-background px-2 tabular-nums" />
        </label>
        <label className="flex flex-col gap-1">
          <span className="text-xs text-muted-foreground">页边</span>
          <input type="number" min={0} max={120} value={margin} onChange={(event) => setMargin(Number(event.target.value) || 0)} className="h-9 w-20 rounded-md border bg-background px-2 tabular-nums" />
        </label>
        <label className="flex items-center gap-1 text-xs text-muted-foreground">
          <input type="checkbox" checked={captions} onChange={(event) => setCaptions(event.target.checked)} />
          显示文件名
        </label>
        <Button size="sm" onClick={render} disabled={busy}>
          {busy ? "合成中…" : "生成联系表"}
        </Button>
        {preview ? (
          <Button size="sm" variant="outline" onClick={() => fetch(preview.url).then((response) => response.blob()).then((blob) => downloadBlob(blob, "contact-sheet.png"))}>
            下载 PNG
          </Button>
        ) : null}
      </div>

      <p className="text-xs text-muted-foreground tabular-nums">
        {files.length} 张照片 · {plan.columns} × {plan.rows} · 输出 {plan.width} × {plan.height} px
      </p>

      {error ? <p className="rounded-md border border-destructive/40 p-3 text-sm text-destructive">{error}</p> : null}
      {preview ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={preview.url} alt="照片联系表预览" className="w-full rounded-md border" />
      ) : null}
    </div>
  );
}
