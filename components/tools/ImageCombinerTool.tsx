"use client";

/**
 * Image Combiner — join images side by side, stacked, or in a grid. Uses the
 * collage grid maths from B1 (cover crop per cell) rather than a free-form
 * canvas, which is why the page says edges get cropped.
 */

import { useEffect, useMemo, useRef, useState } from "react";
import { CanvasShell } from "@/components/tools/shells/CanvasShell";
import { drawCollage } from "@/lib/tools-kit/collage";
import { fmt } from "@/lib/tools-kit/format";
import { bitmapFromFile, MAX_CANVAS_SIDE } from "@/lib/tools-kit/image-canvas";
import { MAX_BYTES } from "@/lib/tools-kit/types";

type Direction = "horizontal" | "vertical" | "grid";

const CELL = 420;

export default function ImageCombinerTool() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [images, setImages] = useState<{ width: number; height: number; data: Uint8ClampedArray }[]>([]);
  const [direction, setDirection] = useState<Direction>("horizontal");
  const [columns, setColumns] = useState(2);
  const [gap, setGap] = useState(12);
  const [background, setBackground] = useState("#ffffff");
  const [message, setMessage] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const layout = useMemo(() => {
    const count = Math.max(1, images.length);
    if (direction === "horizontal") return { cols: count, rows: 1 };
    if (direction === "vertical") return { cols: 1, rows: count };
    const cols = Math.max(1, Math.min(6, columns));
    return { cols, rows: Math.ceil(count / cols) };
  }, [columns, direction, images.length]);

  const width = layout.cols * CELL + (layout.cols + 1) * gap;
  const height = layout.rows * Math.round(CELL * 0.75) + (layout.rows + 1) * gap;

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    ctx.fillStyle = background;
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    if (images.length === 0) {
      ctx.fillStyle = "#94a3b8";
      ctx.font = "20px system-ui, sans-serif";
      ctx.textAlign = "center";
      ctx.fillText("Add images to combine them", canvas.width / 2, canvas.height / 2);
      return;
    }

    drawCollage(ctx, images as never, {
      width: canvas.width,
      height: canvas.height,
      cols: layout.cols,
      rows: layout.rows,
      gap,
      radius: 0,
      background,
    });
  }, [background, gap, height, images, layout.cols, layout.rows, width]);

  const addFiles = async (fileList: FileList | null) => {
    if (!fileList || fileList.length === 0) return;
    setBusy(true);
    setMessage(null);
    const next = [...images];
    const skipped: string[] = [];
    for (const file of Array.from(fileList)) {
      if (next.length >= 12) {
        skipped.push(`only 12 images fit in one combine`);
        break;
      }
      const decoded = await bitmapFromFile(file, { maxSide: 1400 });
      if (!decoded.ok) {
        skipped.push(`${file.name}: ${decoded.issues[0].message}`);
        continue;
      }
      next.push(decoded.value);
    }
    setImages(next);
    setMessage(skipped.length > 0 ? `Skipped: ${skipped.join("; ")}` : null);
    setBusy(false);
  };

  const overLimit = width > MAX_CANVAS_SIDE || height > MAX_CANVAS_SIDE;

  return (
    <CanvasShell
      width={width}
      height={height}
      canvasRef={canvasRef}
      alt={
        images.length === 0
          ? "Empty combiner canvas"
          : `${images.length} image(s) combined ${direction}, ${width} by ${height} pixels`
      }
      exportName="combined"
      busy={busy}
      message={overLimit ? `That layout is ${width} × ${height} pixels; browsers refuse canvases beyond ${MAX_CANVAS_SIDE}px on a side. Reduce the count or use a grid.` : message}
      onReset={() => {
        setImages([]);
        setDirection("horizontal");
        setColumns(2);
        setGap(12);
        setBackground("#ffffff");
        setMessage(null);
      }}
      controls={
        <>
          <div className="space-y-1.5">
            <label htmlFor="ic-files" className="block text-sm font-medium">
              Images (max 12)
            </label>
            <input
              id="ic-files"
              type="file"
              accept="image/*"
              multiple
              onChange={(event) => {
                void addFiles(event.target.files);
                event.target.value = "";
              }}
              className="block text-sm"
            />
          </div>
          <div className="space-y-1.5">
            <label htmlFor="ic-direction" className="block text-sm font-medium">
              Layout
            </label>
            <select
              id="ic-direction"
              value={direction}
              onChange={(event) => setDirection(event.target.value as Direction)}
              className="h-10 rounded-md border border-input bg-background px-3 text-sm"
            >
              <option value="horizontal">Side by side</option>
              <option value="vertical">Stacked</option>
              <option value="grid">Grid</option>
            </select>
          </div>
          {direction === "grid" && (
            <div className="space-y-1.5">
              <label htmlFor="ic-cols" className="block text-sm font-medium">
                Columns
              </label>
              <input
                id="ic-cols"
                type="number"
                min={1}
                max={6}
                value={columns}
                onChange={(event) => setColumns(Number(event.target.value) || 1)}
                className="h-10 w-20 rounded-md border border-input bg-background px-3 text-sm"
              />
            </div>
          )}
          <div className="space-y-1.5">
            <label htmlFor="ic-gap" className="block text-sm font-medium">
              Gap · {gap}px
            </label>
            <input
              id="ic-gap"
              type="range"
              min={0}
              max={80}
              value={gap}
              onChange={(event) => setGap(Number(event.target.value))}
              className="w-40"
            />
          </div>
          <div className="space-y-1.5">
            <label htmlFor="ic-bg" className="block text-sm font-medium">
              Background
            </label>
            <input
              id="ic-bg"
              type="color"
              value={background}
              onChange={(event) => setBackground(event.target.value)}
              className="h-10 w-16 rounded-md border border-input bg-background"
            />
          </div>
          <p className="text-xs text-muted-foreground">
            {images.length} image(s) · {fmt(width, 0)} × {fmt(height, 0)} px. Each image is cropped to fill its
            cell (cover), so edges can be lost — there is no free placement.
          </p>
        </>
      }
    />
  );
}
