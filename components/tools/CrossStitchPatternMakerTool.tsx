"use client";

/** Cross-stitch pattern maker: photo in, counted chart with a floss key out. */

import { useCallback, useEffect, useRef, useState } from "react";
import { FileDropShell } from "@/components/tools/shells/FileDropShell";
import { Button } from "@/components/ui/button";
import { downloadBlob } from "@/lib/tools-kit/download";
import { FLOSS_PALETTE, chartRows, flossEstimate, quantizeGrid, swatchUsage, type Chart } from "@/lib/tools-kit/pattern";
import { MAX_BYTES } from "@/lib/tools-kit/types";

export default function CrossStitchPatternMakerTool() {
  return (
    <FileDropShell
      accept="image/*"
      maxBytes={MAX_BYTES.image}
      instructions="Drop a photo and get a counted cross-stitch chart: each square is one stitch, symbols on the squares keep it readable in black and white, and the floss key counts every stitch for you."
      renderResult={(files) => <StitchChart file={files[0]} />}
    />
  );
}

const MAX_CELLS = 140;

function StitchChart({ file }: { file: File }) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const imageRef = useRef<{ data: Uint8ClampedArray; width: number; height: number } | null>(null);
  const [cols, setCols] = useState(60);
  const [maxColors, setMaxColors] = useState(12);
  const [showSymbols, setShowSymbols] = useState(true);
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
    const width = Math.max(8, Math.min(MAX_CELLS, cols));
    const rows = Math.max(1, Math.round((width * image.height) / image.width));
    // First pass over the full palette, then keep the N most common colours and
    // re-quantise against only those, so no stitch lands on a colour we dropped.
    const first = quantizeGrid(image.data, image.width, image.height, width, rows);
    const kept = swatchUsage(first)
      .slice(0, Math.max(2, Math.min(FLOSS_PALETTE.length, maxColors)))
      .map((entry) => FLOSS_PALETTE[entry.index]);
    const next = quantizeGrid(image.data, image.width, image.height, width, rows, kept);
    setChart(next);
    draw(next, showSymbols);
  }, [cols, maxColors, showSymbols]);

  // Redraw when the toggles change without recomputing the chart.
  useEffect(() => {
    if (chart) draw(chart, showSymbols);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [showSymbols]);

  function draw(current: Chart, symbols: boolean) {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const cell = Math.max(4, Math.min(16, Math.floor(1100 / Math.max(current.cols, current.rows))));
    canvas.width = current.cols * cell;
    canvas.height = current.rows * cell;
    const context = canvas.getContext("2d");
    if (!context) return;
    context.fillStyle = "#ffffff";
    context.fillRect(0, 0, canvas.width, canvas.height);
    const usage = swatchUsage(current);
    current.cells.forEach((swatch, index) => {
      if (swatch < 0) return;
      const x = (index % current.cols) * cell;
      const y = Math.floor(index / current.cols) * cell;
      context.fillStyle = usage.find((u) => u.index === swatch)?.swatch.hex ?? "#000000";
      context.fillRect(x, y, cell, cell);
    });
    context.strokeStyle = "rgba(0,0,0,0.12)";
    context.lineWidth = 1;
    for (let c = 0; c <= current.cols; c += 1) {
      context.beginPath();
      context.moveTo(c * cell + 0.5, 0);
      context.lineTo(c * cell + 0.5, canvas.height);
      context.stroke();
    }
    for (let r = 0; r <= current.rows; r += 1) {
      context.beginPath();
      context.moveTo(0, r * cell + 0.5);
      context.lineTo(canvas.width, r * cell + 0.5);
      context.stroke();
    }
    // Every tenth row and column gets a heavier guide line.
    context.strokeStyle = "rgba(0,0,0,0.45)";
    context.lineWidth = 1.5;
    for (let c = 10; c < current.cols; c += 10) {
      context.beginPath();
      context.moveTo(c * cell, 0);
      context.lineTo(c * cell, canvas.height);
      context.stroke();
    }
    for (let r = 10; r < current.rows; r += 10) {
      context.beginPath();
      context.moveTo(0, r * cell);
      context.lineTo(canvas.width, r * cell);
      context.stroke();
    }
    if (symbols && cell >= 9) {
      context.fillStyle = "rgba(0,0,0,0.72)";
      context.font = `${Math.round(cell * 0.62)}px ui-monospace, monospace`;
      context.textAlign = "center";
      context.textBaseline = "middle";
      const rows = chartRows(current);
      rows.forEach((line, r) => {
        for (let c = 0; c < line.length; c += 1) {
          const symbol = line[c];
          if (!symbol || symbol === " ") continue;
          context.fillText(symbol, c * cell + cell / 2, r * cell + cell / 2 + 0.5);
        }
      });
    }
  }

  async function exportPng() {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/png"));
    if (blob) downloadBlob(blob, "cross-stitch-chart.png");
  }

  function exportKey() {
    if (!chart) return;
    const usage = swatchUsage(chart);
    const lines = ["Symbol,Colour,Hex,Stitches,Share"];
    for (const row of usage) {
      lines.push(`${row.swatch.symbol},${row.swatch.name},${row.swatch.hex},${row.count},${(row.share * 100).toFixed(1)}%`);
    }
    lines.push("", `Size,${chart.cols} x ${chart.rows} stitches`);
    const longest = usage.reduce((max, row) => Math.max(max, row.count), 0);
    const estimate = flossEstimate(longest, { count: 14, strands: 2 });
    lines.push(`Largest colour,${estimate.skeins.toFixed(2)} skeins at 14 count / 2 strands`);
    downloadBlob(new Blob([lines.join("\n")], { type: "text/csv" }), "floss-key.csv");
  }

  const usage = chart ? swatchUsage(chart) : [];

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-end gap-3 text-sm">
        <label className="flex flex-col gap-1">
          <span className="text-xs text-muted-foreground">Chart width (stitches)</span>
          <input
            type="number"
            min={8}
            max={MAX_CELLS}
            value={cols}
            onChange={(event) => setCols(Number(event.target.value) || 40)}
            className="h-9 w-24 rounded-md border bg-background px-2 tabular-nums"
          />
        </label>
        <label className="flex flex-col gap-1">
          <span className="text-xs text-muted-foreground">Max colours</span>
          <input
            type="number"
            min={2}
            max={22}
            value={maxColors}
            onChange={(event) => setMaxColors(Number(event.target.value) || 8)}
            className="h-9 w-20 rounded-md border bg-background px-2 tabular-nums"
          />
        </label>
        <label className="flex items-center gap-1 text-xs text-muted-foreground">
          <input type="checkbox" checked={showSymbols} onChange={(event) => setShowSymbols(event.target.checked)} />
          Symbols
        </label>
        <Button size="sm" onClick={build} disabled={Boolean(status) && status.startsWith("Reading")}>
          Make chart
        </Button>
        {chart ? (
          <>
            <Button size="sm" variant="outline" onClick={exportPng}>
              Download PNG
            </Button>
            <Button size="sm" variant="outline" onClick={exportKey}>
              Download key CSV
            </Button>
          </>
        ) : null}
      </div>

      {status ? <p className="text-sm text-muted-foreground">{status}</p> : null}

      <div className="overflow-auto rounded-lg border bg-white p-2">
        <canvas ref={canvasRef} className="mx-auto block max-w-full" aria-label="Cross-stitch chart" />
      </div>

      {chart ? (
        <>
          <p className="text-xs text-muted-foreground tabular-nums">
            {chart.cols} × {chart.rows} stitches · {usage.length} colours · heaviest guide lines every 10
          </p>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="text-left text-xs text-muted-foreground">
                  <th className="py-1">Symbol</th>
                  <th className="py-1">Colour</th>
                  <th className="py-1 text-right">Stitches</th>
                  <th className="py-1 text-right">Share</th>
                  <th className="py-1 text-right">Floss (skeins)</th>
                </tr>
              </thead>
              <tbody>
                {usage.map((row) => (
                  <tr key={row.index} className="border-t">
                    <td className="py-1 font-mono">{row.swatch.symbol}</td>
                    <td className="py-1">
                      <span className="mr-2 inline-block h-3 w-3 rounded-sm border align-middle" style={{ background: row.swatch.hex }} />
                      {row.swatch.name}
                    </td>
                    <td className="py-1 text-right tabular-nums">{row.count}</td>
                    <td className="py-1 text-right tabular-nums">{(row.share * 100).toFixed(1)}%</td>
                    <td className="py-1 text-right tabular-nums">{flossEstimate(row.count).skeins.toFixed(2)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="text-xs text-muted-foreground">
            Floss figures assume 14-count fabric, two strands and 15% waste. Reduce the chart width until the faces still read: detail
            beyond roughly 100 stitches across is hard to sew.
          </p>
        </>
      ) : null}
    </div>
  );
}
