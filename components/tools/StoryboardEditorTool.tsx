"use client";

/** Images plus captions into one storyboard sheet. */

import { useEffect, useMemo, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { FileDropShell } from "@/components/tools/shells/FileDropShell";
import { Textarea } from "@/components/ui/textarea";
import { downloadBlob } from "@/lib/tools-kit/download";
import { parseStoryboardText, planStoryboard, wrapCaption } from "@/lib/tools-kit/storyboard";
import { MAX_BYTES } from "@/lib/tools-kit/types";

export default function StoryboardEditorTool() {
  return (
    <FileDropShell
      accept="image/*"
      maxBytes={MAX_BYTES.image}
      maxFiles={12}
      instructions="拖几张图（按顺序），每行写一条说明，排成一张带说明的分镜图。适合给客户看流程，也适合当拍摄计划。"
      renderResult={(files, { clear }) => <Board files={files} clear={clear} />}
    />
  );
}

function Board({ files, clear }: { files: File[]; clear: () => void }) {
  const [text, setText] = useState("");
  const [columns, setColumns] = useState("3");
  const [tileWidth, setTileWidth] = useState("480");
  const [rendering, setRendering] = useState(false);
  const [preview, setPreview] = useState<string | null>(null);
  const urls = useMemo(() => files.map((file) => URL.createObjectURL(file)), [files]);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    return () => {
      for (const url of urls) URL.revokeObjectURL(url);
    };
  }, [urls]);

  useEffect(() => {
    if (!text) setText(files.map((file) => file.name.replace(/\.[^.]+$/, "")).join("\n"));
  }, [files, text]);

  const render = async () => {
    setRendering(true);
    try {
      const cells = parseStoryboardText(text);
      const padded = files.map((_, index) => cells[index] ?? { caption: "", seconds: null });
      const plan = planStoryboard(padded, { columns: Number(columns) || 3, tileWidth: Number(tileWidth) || 480, gap: 18, captionHeight: 64 });
      const canvas = canvasRef.current ?? document.createElement("canvas");
      canvas.width = plan.width;
      canvas.height = plan.height;
      const ctx = canvas.getContext("2d");
      if (!ctx) return;
      ctx.fillStyle = "#f6f2ea";
      ctx.fillRect(0, 0, plan.width, plan.height);

      const images = await Promise.all(urls.map(loadImage));
      plan.boxes.forEach((box, index) => {
        const image = images[index];
        ctx.fillStyle = "#111418";
        ctx.fillRect(box.x, box.y, box.width, box.height);
        if (image) drawCover(ctx, image, box.x, box.y, box.width, box.height);
        ctx.fillStyle = "#1a1d22";
        ctx.font = "600 16px ui-sans-serif, system-ui, sans-serif";
        const lines = wrapCaption(padded[index].caption || `第 ${index + 1} 格`, box.width - 20, 16, 2);
        lines.forEach((line, lineIndex) => {
          ctx.fillText(line, box.x + 10, box.captionY + 24 + lineIndex * 20);
        });
        if (padded[index].seconds) {
          ctx.fillStyle = "#6b7280";
          ctx.font = "500 13px ui-monospace, monospace";
          ctx.fillText(`${padded[index].seconds?.toFixed(1)}s`, box.x + box.width - 48, box.captionY + 24);
        }
        ctx.strokeStyle = "rgba(0,0,0,0.12)";
        ctx.strokeRect(box.x + 0.5, box.y + 0.5, box.width - 1, box.height - 1);
      });

      const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/png"));
      if (blob) setPreview(URL.createObjectURL(blob));
    } finally {
      setRendering(false);
    }
  };

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
        {urls.map((url, index) => (
          <figure key={url} className="overflow-hidden rounded-lg border">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={url} alt={`第 ${index + 1} 张`} className="h-24 w-full object-cover" />
            <figcaption className="px-2 py-1 text-[10px] text-muted-foreground">#{index + 1}</figcaption>
          </figure>
        ))}
      </div>

      <div className="space-y-2">
        <Label htmlFor="captions">每行一条说明（可写成「说明 | 秒数」）</Label>
        <Textarea id="captions" value={text} onChange={(event) => setText(event.target.value)} rows={6} className="text-xs" />
      </div>

      <div className="grid gap-4 sm:grid-cols-3">
        <div className="space-y-2">
          <Label htmlFor="cols">每行几格</Label>
          <Input id="cols" value={columns} onChange={(event) => setColumns(event.target.value)} inputMode="numeric" />
        </div>
        <div className="space-y-2">
          <Label htmlFor="tile">单格宽度（px）</Label>
          <Input id="tile" value={tileWidth} onChange={(event) => setTileWidth(event.target.value)} inputMode="numeric" />
        </div>
        <div className="flex items-end gap-2">
          <Button onClick={render} disabled={rendering}>
            {rendering ? "排版中…" : "生成分镜图"}
          </Button>
          {preview ? (
            <Button
              variant="outline"
              onClick={async () => {
                const response = await fetch(preview);
                downloadBlob(await response.blob(), "storyboard.png");
              }}
            >
              下载 PNG
            </Button>
          ) : null}
        </div>
      </div>

      <canvas ref={canvasRef} className="hidden" />
      {preview ? (
        <div className="space-y-2">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={preview} alt="分镜图预览" className="w-full rounded-lg border" />
          <p className="text-xs text-muted-foreground">图片按「填满格、居中裁切」处理，所以竖图横图都不会被拉变形。</p>
        </div>
      ) : null}

      <button type="button" className="text-sm underline" onClick={clear}>
        换一组图
      </button>
    </div>
  );
}

function loadImage(url: string): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    const image = new Image();
    image.onload = () => resolve(image);
    image.onerror = () => resolve(null);
    image.src = url;
  });
}

function drawCover(ctx: CanvasRenderingContext2D, image: HTMLImageElement, x: number, y: number, width: number, height: number): void {
  const scale = Math.max(width / image.width, height / image.height);
  const drawWidth = image.width * scale;
  const drawHeight = image.height * scale;
  ctx.drawImage(image, x + (width - drawWidth) / 2, y + (height - drawHeight) / 2, drawWidth, drawHeight);
}
