"use client";

/** Image to Excel: a photo becomes a grid of filled cells you can edit. */

import { useEffect, useRef, useState } from "react";
import { FileDropShell } from "@/components/tools/shells/FileDropShell";
import { Button } from "@/components/ui/button";
import { downloadBlob } from "@/lib/tools-kit/download";
import { rgbToHex } from "@/lib/tools-kit/pattern";
import { MAX_BYTES } from "@/lib/tools-kit/types";
import { buildColorXlsx } from "@/lib/tools-kit/xlsx-color";

const MAX_COLS = 200;

export default function ImageToExcelConverterTool() {
  return (
    <FileDropShell
      accept="image/*"
      maxBytes={MAX_BYTES.image}
      instructions="Drop a picture and get an .xlsx whose cells are filled with its colours — one cell per block of pixels. Crochet, pixel art, mosaic and floor plans all start this way."
      renderResult={(files) => <ColorGrid file={files[0]} />}
    />
  );
}

function ColorGrid({ file }: { file: File }) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const imageRef = useRef<{ data: Uint8ClampedArray; width: number; height: number } | null>(null);
  const [cols, setCols] = useState(40);
  const [levels, setLevels] = useState(0);
  const [status, setStatus] = useState("Reading the image…");
  const [summary, setSummary] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const bitmap = await createImageBitmap(file);
        const scratch = document.createElement("canvas");
        scratch.width = bitmap.width;
        scratch.height = bitmap.height;
        const context = scratch.getContext("2d");
        if (!context) throw new Error("No 2D context available.");
        context.drawImage(bitmap, 0, 0);
        const data = context.getImageData(0, 0, bitmap.width, bitmap.height).data;
        if (cancelled) return;
        imageRef.current = { data, width: bitmap.width, height: bitmap.height };
        setStatus("");
        bitmap.close?.();
      } catch (cause) {
        if (!cancelled) setStatus((cause as Error).message);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [file]);

  function grid(): { colors: string[]; columns: number; rows: number } | null {
    const image = imageRef.current;
    if (!image) return null;
    const columns = Math.max(4, Math.min(MAX_COLS, Math.round(cols)));
    const rows = Math.max(1, Math.round((columns * image.height) / image.width));
    const step = levels > 1 ? 255 / (levels - 1) : 0;
    const colors: string[] = [];
    for (let row = 0; row < rows; row += 1) {
      const y0 = Math.floor((row * image.height) / rows);
      const y1 = Math.max(y0 + 1, Math.floor(((row + 1) * image.height) / rows));
      for (let col = 0; col < columns; col += 1) {
        const x0 = Math.floor((col * image.width) / columns);
        const x1 = Math.max(x0 + 1, Math.floor(((col + 1) * image.width) / columns));
        let r = 0;
        let g = 0;
        let b = 0;
        let a = 0;
        for (let y = y0; y < y1; y += 1) {
          for (let x = x0; x < x1; x += 1) {
            const i = (y * image.width + x) * 4;
            const alpha = image.data[i + 3] / 255;
            r += image.data[i] * alpha;
            g += image.data[i + 1] * alpha;
            b += image.data[i + 2] * alpha;
            a += alpha;
          }
        }
        if (a < 1) {
          colors.push("");
          continue;
        }
        const snap = (value: number) => (step > 0 ? Math.round(value / step) * step : value);
        colors.push(rgbToHex({ r: snap(r / a), g: snap(g / a), b: snap(b / a) }));
      }
    }
    return { colors, columns, rows };
  }

  function preview() {
    const data = grid();
    const canvas = canvasRef.current;
    if (!data || !canvas) return;
    const cell = Math.max(2, Math.min(16, Math.floor(720 / Math.max(data.columns, data.rows))));
    canvas.width = data.columns * cell;
    canvas.height = data.rows * cell;
    const context = canvas.getContext("2d");
    if (!context) return;
    context.fillStyle = "#ffffff";
    context.fillRect(0, 0, canvas.width, canvas.height);
    data.colors.forEach((color, index) => {
      if (!color) return;
      context.fillStyle = color;
      context.fillRect((index % data.columns) * cell, Math.floor(index / data.columns) * cell, cell, cell);
    });
    setSummary(`${data.columns} × ${data.rows} cells · ${new Set(data.colors.filter(Boolean)).size} distinct colours`);
  }

  function download() {
    const data = grid();
    if (!data) return;
    setBusy(true);
    try {
      const bytes = buildColorXlsx({ name: "Image", columns: data.columns, rows: data.rows, colors: data.colors });
      downloadBlob(
        new Blob([bytes as BlobPart], { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" }),
        "image-grid.xlsx",
      );
    } catch (cause) {
      setStatus((cause as Error).message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-end gap-3 text-sm">
        <label className="flex flex-col gap-1">
          <span className="text-xs text-muted-foreground">Columns</span>
          <input
            type="number"
            min={4}
            max={MAX_COLS}
            value={cols}
            onChange={(event) => setCols(Number(event.target.value) || 30)}
            className="h-9 w-24 rounded-md border bg-background px-2 tabular-nums"
          />
        </label>
        <label className="flex flex-col gap-1">
          <span className="text-xs text-muted-foreground">Snap colours</span>
          <select value={levels} onChange={(event) => setLevels(Number(event.target.value))} className="h-9 rounded-md border bg-background px-2">
            <option value={0}>No snapping (exact)</option>
            <option value={4}>4 levels per channel</option>
            <option value={6}>6 levels</option>
            <option value={8}>8 levels (fewer styles)</option>
          </select>
        </label>
        <Button size="sm" variant="outline" onClick={preview} disabled={Boolean(status)}>
          Preview grid
        </Button>
        <Button size="sm" onClick={download} disabled={busy || Boolean(status)}>
          Download .xlsx
        </Button>
      </div>

      {status ? <p className="text-sm text-muted-foreground">{status}</p> : null}
      {summary ? <p className="text-xs text-muted-foreground tabular-nums">{summary}</p> : null}

      <div className="overflow-auto rounded-lg border bg-white p-2">
        <canvas ref={canvasRef} className="mx-auto block max-w-full" aria-label="Colour grid preview" />
      </div>

      <p className="text-xs text-muted-foreground">
        Each cell is a solid fill, no text: Excel shows the picture as a grid you can recolour, copy, or chart. Snapping the colours cuts
        the number of fill styles, which keeps the workbook small; 200 columns is the practical ceiling before Excel slows down.
      </p>
    </div>
  );
}
