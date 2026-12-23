"use client";

/** Knit and crochet chart: photo in, stitch grid with row numbers and counts out. */

import { useCallback, useEffect, useRef, useState } from "react";
import { FileDropShell } from "@/components/tools/shells/FileDropShell";
import { Button } from "@/components/ui/button";
import { downloadBlob } from "@/lib/tools-kit/download";
import { FLOSS_PALETTE, knitRows, quantizeGrid, swatchUsage, type Chart } from "@/lib/tools-kit/pattern";
import { MAX_BYTES } from "@/lib/tools-kit/types";

export default function KnittingCrochetChartMakerTool() {
  return (
    <FileDropShell
      accept="image/*"
      maxBytes={MAX_BYTES.image}
      instructions="Drop a motif and get a colourwork chart: one square per stitch, rows numbered from the cast-on edge upward, with the stitch count for every row and the finished size from your gauge."
      renderResult={(files) => <KnitChart file={files[0]} />}
    />
  );
}

function KnitChart({ file }: { file: File }) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const imageRef = useRef<{ data: Uint8ClampedArray; width: number; height: number } | null>(null);
  const [cols, setCols] = useState(42);
  const [maxColors, setMaxColors] = useState(6);
  const [stitchSymbol, setStitchSymbol] = useState(true);
  const [gaugeStitches, setGaugeStitches] = useState(22);
  const [gaugeRows, setGaugeRows] = useState(30);
  const [chart, setChart] = useState<Chart | null>(null);
  const [status, setStatus] = useState("Reading the image…");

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

  const build = useCallback(() => {
    const image = imageRef.current;
    if (!image) return;
    const width = Math.max(8, Math.min(120, cols));
    const rows = Math.max(1, Math.round((width * image.height) / image.width));
    const first = quantizeGrid(image.data, image.width, image.height, width, rows);
    const kept = swatchUsage(first)
      .slice(0, Math.max(2, Math.min(FLOSS_PALETTE.length, maxColors)))
      .map((entry) => FLOSS_PALETTE[entry.index]);
    const next = quantizeGrid(image.data, image.width, image.height, width, rows, kept, 40);
    setChart(next);
    draw(next, stitchSymbol);
  }, [cols, maxColors, stitchSymbol]);

  function draw(current: Chart, stitches: boolean) {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const cell = Math.max(9, Math.min(22, Math.floor(820 / Math.max(current.cols, current.rows))));
    const gutter = 34;
    canvas.width = gutter + current.cols * cell;
    canvas.height = current.rows * cell + 8;
    const context = canvas.getContext("2d");
    if (!context) return;
    context.fillStyle = "#ffffff";
    context.fillRect(0, 0, canvas.width, canvas.height);
    const usage = swatchUsage(current);
    context.font = `${Math.round(cell * 0.6)}px ui-sans-serif, system-ui, sans-serif`;
    context.textBaseline = "middle";
    for (let row = 0; row < current.rows; row += 1) {
      const y = row * cell + 4;
      const rowNumber = current.rows - row;
      context.fillStyle = rowNumber % 2 === 0 ? "rgba(15,23,42,0.35)" : "rgba(15,23,42,0.75)";
      context.textAlign = "right";
      if (rowNumber % 2 === 0 || cell >= 14) context.fillText(String(rowNumber), gutter - 6, y + cell / 2);
      for (let col = 0; col < current.cols; col += 1) {
        const swatch = current.cells[row * current.cols + col] ?? -1;
        const x = gutter + col * cell;
        if (swatch >= 0) {
          context.fillStyle = usage.find((u) => u.index === swatch)?.swatch.hex ?? "#000000";
          context.fillRect(x, y, cell, cell);
        }
        context.strokeStyle = "rgba(15,23,42,0.14)";
        context.lineWidth = 1;
        context.strokeRect(x + 0.5, y + 0.5, cell, cell);
        if (stitches && swatch >= 0 && cell >= 12) {
          // A simple knit-stitch "V" keeps the chart readable on a colour printer.
          context.strokeStyle = "rgba(15,23,42,0.3)";
          context.beginPath();
          context.moveTo(x + cell * 0.26, y + cell * 0.3);
          context.lineTo(x + cell * 0.5, y + cell * 0.72);
          context.lineTo(x + cell * 0.74, y + cell * 0.3);
          context.stroke();
        }
      }
    }
  }

  async function exportPng() {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/png"));
    if (blob) downloadBlob(blob, "knit-chart.png");
  }

  const usage = chart ? swatchUsage(chart) : [];
  const rows = chart ? knitRows(chart) : [];
  const widthCm = chart ? (chart.cols / Math.max(1, gaugeStitches)) * 10 : 0;
  const heightCm = chart ? (chart.rows / Math.max(1, gaugeRows)) * 10 : 0;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-end gap-3 text-sm">
        <label className="flex flex-col gap-1">
          <span className="text-xs text-muted-foreground">Stitches across</span>
          <input type="number" min={8} max={120} value={cols} onChange={(event) => setCols(Number(event.target.value) || 30)} className="h-9 w-24 rounded-md border bg-background px-2 tabular-nums" />
        </label>
        <label className="flex flex-col gap-1">
          <span className="text-xs text-muted-foreground">Max colours</span>
          <input type="number" min={2} max={12} value={maxColors} onChange={(event) => setMaxColors(Number(event.target.value) || 4)} className="h-9 w-20 rounded-md border bg-background px-2 tabular-nums" />
        </label>
        <label className="flex flex-col gap-1">
          <span className="text-xs text-muted-foreground">Stitches / 10 cm</span>
          <input type="number" min={4} max={80} value={gaugeStitches} onChange={(event) => setGaugeStitches(Number(event.target.value) || 22)} className="h-9 w-24 rounded-md border bg-background px-2 tabular-nums" />
        </label>
        <label className="flex flex-col gap-1">
          <span className="text-xs text-muted-foreground">Rows / 10 cm</span>
          <input type="number" min={4} max={80} value={gaugeRows} onChange={(event) => setGaugeRows(Number(event.target.value) || 30)} className="h-9 w-24 rounded-md border bg-background px-2 tabular-nums" />
        </label>
        <label className="flex items-center gap-1 text-xs text-muted-foreground">
          <input type="checkbox" checked={stitchSymbol} onChange={(event) => setStitchSymbol(event.target.checked)} />
          Stitch marks
        </label>
        <Button size="sm" onClick={build} disabled={status.startsWith("Reading")}>
          Make chart
        </Button>
        {chart ? (
          <Button size="sm" variant="outline" onClick={exportPng}>
            Download PNG
          </Button>
        ) : null}
      </div>

      {status ? <p className="text-sm text-muted-foreground">{status}</p> : null}

      <div className="overflow-auto rounded-lg border bg-white p-2">
        <canvas ref={canvasRef} className="mx-auto block max-w-full" aria-label="Knitting chart" />
      </div>

      {chart ? (
        <>
          <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
            {[
              ["Chart", `${chart.cols} sts × ${chart.rows} rows`],
              ["Finished size", `${widthCm.toFixed(1)} × ${heightCm.toFixed(1)} cm`],
              ["Colours", `${usage.length}`],
              ["Cast on", `${chart.cols} stitches`],
            ].map(([label, value]) => (
              <div key={label} className="rounded-md border p-3">
                <p className="text-xs text-muted-foreground">{label}</p>
                <p className="mt-0.5 text-sm font-medium tabular-nums">{value}</p>
              </div>
            ))}
          </div>

          <div className="grid gap-4 lg:grid-cols-2">
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="text-left text-xs text-muted-foreground">
                    <th className="py-1">Colour</th>
                    <th className="py-1 text-right">Stitches</th>
                    <th className="py-1 text-right">Share</th>
                  </tr>
                </thead>
                <tbody>
                  {usage.map((row) => (
                    <tr key={row.index} className="border-t">
                      <td className="py-1">
                        <span className="mr-2 inline-block h-3 w-3 rounded-sm border align-middle" style={{ background: row.swatch.hex }} />
                        {row.swatch.name}
                      </td>
                      <td className="py-1 text-right tabular-nums">{row.count}</td>
                      <td className="py-1 text-right tabular-nums">{(row.share * 100).toFixed(1)}%</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div className="max-h-64 overflow-y-auto rounded-md border">
              <table className="w-full text-sm">
                <thead className="sticky top-0 bg-background">
                  <tr className="text-left text-xs text-muted-foreground">
                    <th className="py-1 pl-2">Row</th>
                    <th className="py-1 text-right pr-2">Stitches</th>
                  </tr>
                </thead>
                <tbody>
                  {rows.map((row) => (
                    <tr key={row.row} className="border-t">
                      <td className="py-0.5 pl-2 tabular-nums">{row.row}</td>
                      <td className="py-0.5 pr-2 text-right tabular-nums">{row.stitches}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
          <p className="text-xs text-muted-foreground">
            Rows are numbered from the bottom, the way the chart is knitted; read it bottom-right to top-left for flat work, and
            right-to-left on every round for circular knitting.
          </p>
        </>
      ) : null}
    </div>
  );
}
