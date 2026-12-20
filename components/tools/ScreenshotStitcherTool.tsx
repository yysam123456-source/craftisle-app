"use client";

/**
 * Screenshot Stitcher — join equal-width screenshots into one tall image. The
 * overlap is a heuristic (row hashes), so a manual override is always offered.
 */

import { useEffect, useRef, useState } from "react";
import { CanvasShell } from "@/components/tools/shells/CanvasShell";
import { Button } from "@/components/ui/button";
import { fmt } from "@/lib/tools-kit/format";
import { bitmapFromFile, MAX_CANVAS_SIDE } from "@/lib/tools-kit/image-canvas";
import { findVerticalOverlap, type Bitmap } from "@/lib/tools-kit/image-pixel";

interface Part {
  name: string;
  bitmap: Bitmap;
  /** Rows to drop from the top of this screenshot (the overlap with the one above). */
  overlap: number;
}

export default function ScreenshotStitcherTool() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [parts, setParts] = useState<Part[]>([]);
  const [tolerance, setTolerance] = useState(0.02);
  const [maxRows, setMaxRows] = useState(200);
  const [manual, setManual] = useState<string>("");
  const [message, setMessage] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const width = parts[0]?.bitmap.width ?? 720;
  const height =
    parts.length === 0
      ? 400
      : parts.reduce((sum, part, index) => sum + part.bitmap.height - (index === 0 ? 0 : part.overlap), 0);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    ctx.clearRect(0, 0, canvas.width, canvas.height);

    if (parts.length === 0) {
      ctx.fillStyle = "#f1f5f9";
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      ctx.fillStyle = "#94a3b8";
      ctx.font = "18px system-ui, sans-serif";
      ctx.textAlign = "center";
      ctx.fillText("Add two or more screenshots of the same width", canvas.width / 2, canvas.height / 2);
      return;
    }

    let y = 0;
    for (let index = 0; index < parts.length; index += 1) {
      const part = parts[index];
      const skip = index === 0 ? 0 : part.overlap;
      const stage = document.createElement("canvas");
      stage.width = part.bitmap.width;
      stage.height = part.bitmap.height;
      const stageCtx = stage.getContext("2d");
      if (!stageCtx) continue;
      stageCtx.putImageData(new ImageData(part.bitmap.data, part.bitmap.width, part.bitmap.height), 0, 0);
      ctx.drawImage(
        stage,
        0,
        skip,
        part.bitmap.width,
        part.bitmap.height - skip,
        0,
        y,
        part.bitmap.width,
        part.bitmap.height - skip
      );
      y += part.bitmap.height - skip;
    }
  }, [parts]);

  const addFiles = async (fileList: FileList | null) => {
    if (!fileList || fileList.length === 0) return;
    setBusy(true);
    setMessage(null);

    const added: Part[] = [...parts];
    const skipped: string[] = [];

    for (const file of Array.from(fileList)) {
      if (added.length >= 12) {
        skipped.push("only 12 screenshots can be stitched at once");
        break;
      }
      const decoded = await bitmapFromFile(file, { maxSide: 2400 });
      if (!decoded.ok) {
        skipped.push(`${file.name}: ${decoded.issues[0].message}`);
        continue;
      }
      const bitmap = decoded.value;
      const previous = added[added.length - 1];
      if (previous && previous.bitmap.width !== bitmap.width) {
        skipped.push(`${file.name}: width ${bitmap.width} does not match ${previous.bitmap.width}`);
        continue;
      }

      let overlap = 0;
      if (previous) {
        const found = findVerticalOverlap(previous.bitmap, bitmap, maxRows, tolerance);
        overlap = found.ok ? found.value : 0;
      }
      added.push({ name: file.name, bitmap, overlap });
    }

    setParts(added);
    setMessage(
      skipped.length > 0
        ? `Skipped: ${skipped.join("; ")}`
        : added.length > 1
          ? `Estimated overlaps: ${added.slice(1).map((part) => `${part.overlap} px`).join(", ")}. Adjust manually if a screenshot has a fixed header or a scrollbar.`
          : null
    );
    setBusy(false);
  };

  const applyManual = () => {
    const value = Math.max(0, Math.min(2000, Number(manual) || 0));
    if (parts.length < 2) return;
    setParts((previous) =>
      previous.map((part, index) => (index === 0 ? part : { ...part, overlap: value }))
    );
    setManual("");
  };

  const overLimit = height > MAX_CANVAS_SIDE;

  return (
    <CanvasShell
      width={width}
      height={Math.min(height, MAX_CANVAS_SIDE)}
      canvasRef={canvasRef}
      alt={
        parts.length === 0
          ? "Screenshot stitcher canvas"
          : `${parts.length} screenshots stitched into a ${width} by ${height} pixel image`
      }
      exportName="stitched"
      busy={busy}
      message={
        overLimit
          ? `The stitched image would be ${height} px tall, past the ${MAX_CANVAS_SIDE} px browser limit. Stitch fewer screenshots or crop them first.`
          : message
      }
      onReset={() => {
        setParts([]);
        setMessage(null);
      }}
      controls={
        <>
          <div className="space-y-1.5">
            <label htmlFor="isst-files" className="block text-sm font-medium">
              Screenshots (same width, max 12)
            </label>
            <input
              id="isst-files"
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
            <label htmlFor="isst-max" className="block text-sm font-medium">
              Search this many rows for overlap · {maxRows}
            </label>
            <input
              id="isst-max"
              type="range"
              min={20}
              max={600}
              value={maxRows}
              onChange={(event) => setMaxRows(Number(event.target.value))}
              className="w-48"
            />
          </div>
          <div className="space-y-1.5">
            <label htmlFor="isst-tol" className="block text-sm font-medium">
              Row match tolerance · {Math.round(tolerance * 100)}%
            </label>
            <input
              id="isst-tol"
              type="range"
              min={0}
              max={10}
              value={Math.round(tolerance * 100)}
              onChange={(event) => setTolerance(Number(event.target.value) / 100)}
              className="w-48"
            />
          </div>
          <div className="space-y-1.5">
            <label htmlFor="isst-manual" className="block text-sm font-medium">
              Manual overlap in rows (applies to every join)
            </label>
            <div className="flex gap-2">
              <input
                id="isst-manual"
                type="number"
                min={0}
                value={manual}
                onChange={(event) => setManual(event.target.value)}
                placeholder="0"
                className="h-10 w-28 rounded-md border border-input bg-background px-3 text-sm"
              />
              <Button type="button" variant="outline" onClick={applyManual} disabled={parts.length < 2}>
                Apply to all joins
              </Button>
            </div>
          </div>
          <p className="text-xs text-muted-foreground">
            {parts.length} screenshot(s) · output {fmt(width, 0)} × {fmt(height, 0)} px. Overlap detection is
            heuristic: row hashes are compared from the bottom up. A sticky header, a scrollbar or a moving
            element can fool it, which is why the manual field exists.
          </p>
        </>
      }
    />
  );
}
