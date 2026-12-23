"use client";

/** Fuse-bead (Perler/Hama) pattern: photo in, peg-by-peg bead chart out. */

import { useCallback, useEffect, useRef, useState } from "react";
import { FileDropShell } from "@/components/tools/shells/FileDropShell";
import { Button } from "@/components/ui/button";
import { downloadBlob } from "@/lib/tools-kit/download";
import { FLOSS_PALETTE, beadBoard, quantizeGrid, swatchUsage, type Chart } from "@/lib/tools-kit/pattern";
import { MAX_BYTES } from "@/lib/tools-kit/types";

const PEG_PITCH_MM = 5;
const BOARD_PEGS = 29;

export default function FuseBeadPatternMakerTool() {
  return (
    <FileDropShell
      accept="image/*"
      maxBytes={MAX_BYTES.image}
      instructions="Drop a photo and get a fuse-bead pattern: one bead per peg, dashed lines every 29 pegs mark a standard square pegboard, and the list counts beads per colour so you know what to pour out."
      renderResult={(files) => <BeadPattern file={files[0]} />}
    />
  );
}

function BeadPattern({ file }: { file: File }) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const imageRef = useRef<{ data: Uint8ClampedArray; width: number; height: number } | null>(null);
  const [cols, setCols] = useState(40);
  const [maxColors, setMaxColors] = useState(10);
  const [beadPitch, setBeadPitch] = useState(PEG_PITCH_MM);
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
    draw(next);
  }, [cols, maxColors]);

  function draw(current: Chart) {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const cell = Math.max(8, Math.min(20, Math.floor(900 / Math.max(current.cols, current.rows))));
    canvas.width = current.cols * cell;
    canvas.height = current.rows * cell;
    const context = canvas.getContext("2d");
    if (!context) return;
    context.fillStyle = "#f8fafc";
    context.fillRect(0, 0, canvas.width, canvas.height);
    // Pegboard outline before the beads, so the dashed lines sit underneath.
    context.strokeStyle = "rgba(15,23,42,0.35)";
    context.lineWidth = 1;
    context.setLineDash([5, 4]);
    for (let c = BOARD_PEGS; c < current.cols; c += BOARD_PEGS) {
      context.beginPath();
      context.moveTo(c * cell, 0);
      context.lineTo(c * cell, canvas.height);
      context.stroke();
    }
    for (let r = BOARD_PEGS; r < current.rows; r += BOARD_PEGS) {
      context.beginPath();
      context.moveTo(0, r * cell);
      context.lineTo(canvas.width, r * cell);
      context.stroke();
    }
    context.setLineDash([]);
    const usage = swatchUsage(current);
    const radius = cell * 0.42;
    current.cells.forEach((swatch, index) => {
      const x = (index % current.cols) * cell + cell / 2;
      const y = Math.floor(index / current.cols) * cell + cell / 2;
      if (swatch < 0) {
        context.fillStyle = "rgba(148,163,184,0.35)";
        context.beginPath();
        context.arc(x, y, 1.4, 0, Math.PI * 2);
        context.fill();
        return;
      }
      context.fillStyle = usage.find((u) => u.index === swatch)?.swatch.hex ?? "#000000";
      context.beginPath();
      context.arc(x, y, radius, 0, Math.PI * 2);
      context.fill();
      context.strokeStyle = "rgba(15,23,42,0.25)";
      context.lineWidth = 1;
      context.stroke();
    });
  }

  async function exportPng() {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/png"));
    if (blob) downloadBlob(blob, "fuse-bead-pattern.png");
  }

  const usage = chart ? swatchUsage(chart) : [];
  const total = usage.reduce((sum, row) => sum + row.count, 0);
  const board = chart ? beadBoard(chart.cols, chart.rows, beadPitch, BOARD_PEGS) : null;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-end gap-3 text-sm">
        <label className="flex flex-col gap-1">
          <span className="text-xs text-muted-foreground">Beads across</span>
          <input type="number" min={8} max={120} value={cols} onChange={(event) => setCols(Number(event.target.value) || 30)} className="h-9 w-24 rounded-md border bg-background px-2 tabular-nums" />
        </label>
        <label className="flex flex-col gap-1">
          <span className="text-xs text-muted-foreground">Max colours</span>
          <input type="number" min={2} max={22} value={maxColors} onChange={(event) => setMaxColors(Number(event.target.value) || 8)} className="h-9 w-20 rounded-md border bg-background px-2 tabular-nums" />
        </label>
        <label className="flex flex-col gap-1">
          <span className="text-xs text-muted-foreground">Peg pitch (mm)</span>
          <select
            value={beadPitch}
            onChange={(event) => setBeadPitch(Number(event.target.value))}
            className="h-9 rounded-md border bg-background px-2"
          >
            <option value={5}>5 mm (midi)</option>
            <option value={2.6}>2.6 mm (mini)</option>
            <option value={10}>10 mm (maxi)</option>
          </select>
        </label>
        <Button size="sm" onClick={build} disabled={status.startsWith("Reading")}>
          Make pattern
        </Button>
        {chart ? (
          <Button size="sm" variant="outline" onClick={exportPng}>
            Download PNG
          </Button>
        ) : null}
      </div>

      {status ? <p className="text-sm text-muted-foreground">{status}</p> : null}

      <div className="overflow-auto rounded-lg border bg-white p-2">
        <canvas ref={canvasRef} className="mx-auto block max-w-full" aria-label="Fuse bead pattern" />
      </div>

      {chart && board ? (
        <>
          <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
            {[
              ["Grid", `${chart.cols} × ${chart.rows} pegs`],
              ["Beads", `${total}`],
              ["Finished size", `${(board.widthMm / 10).toFixed(1)} × ${(board.heightMm / 10).toFixed(1)} cm`],
              ["Pegboards", `${board.boards} × 29 × 29`],
            ].map(([label, value]) => (
              <div key={label} className="rounded-md border p-3">
                <p className="text-xs text-muted-foreground">{label}</p>
                <p className="mt-0.5 text-sm font-medium tabular-nums">{value}</p>
              </div>
            ))}
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="text-left text-xs text-muted-foreground">
                  <th className="py-1">Colour</th>
                  <th className="py-1 text-right">Beads</th>
                  <th className="py-1 text-right">Share</th>
                  <th className="py-1 text-right">Bags (1,000)</th>
                </tr>
              </thead>
              <tbody>
                {usage.map((row) => (
                  <tr key={row.index} className="border-t">
                    <td className="py-1">
                      <span className="mr-2 inline-block h-3 w-3 rounded-full border align-middle" style={{ background: row.swatch.hex }} />
                      {row.swatch.name}
                    </td>
                    <td className="py-1 text-right tabular-nums">{row.count}</td>
                    <td className="py-1 text-right tabular-nums">{(row.share * 100).toFixed(1)}%</td>
                    <td className="py-1 text-right tabular-nums">{Math.max(1, Math.ceil(row.count / 1000))}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="text-xs text-muted-foreground">
            Fuse beads shrink slightly and beads pack tighter on the board than the finished piece, so add a bead or two per edge when
            the size matters. Dashed lines mark every 29 pegs, the size of a standard square pegboard.
          </p>
        </>
      ) : null}
    </div>
  );
}
