"use client";

/**
 * CanvasShell — the shared skeleton for tools that draw on a 2D canvas and
 * export a PNG (photo collage maker, and the image-editing family later).
 *
 * The tool owns the drawing (it gets the canvas ref); the shell owns the
 * controls slot, the 1×/2× export button, the reset button and the notice
 * line. The canvas is exposed to assistive tech via role="img" + aria-label.
 */

import { useRef, useState, type ReactNode, type RefObject } from "react";
import { Download, RotateCcw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { downloadBlob } from "@/lib/tools-kit/download";

export interface CanvasShellProps {
  /** Intrinsic canvas size in CSS pixels. */
  width: number;
  height: number;
  /** Ref the tool draws into. The same element is exported by this shell. */
  canvasRef: RefObject<HTMLCanvasElement>;
  /** Text alternative for the rendered canvas. */
  alt: string;
  /** Base file name for the exported PNG (without extension). */
  exportName?: string;
  /** Controls rendered above the canvas (sliders, layout buttons). */
  controls?: ReactNode;
  /** Reset handler for the "Reset" button. */
  onReset?: () => void;
  /** Readable status or error line, announced politely. */
  message?: string | null;
  /** Disable the export button (e.g. while images are still decoding). */
  busy?: boolean;
}

/** Re-draw the canvas into an offscreen copy at `scale` and export it as PNG. */
async function exportCanvas(canvas: HTMLCanvasElement, scale: number): Promise<Blob | null> {
  if (scale === 1) {
    return new Promise((resolve) => canvas.toBlob((blob) => resolve(blob), "image/png"));
  }
  const target = document.createElement("canvas");
  target.width = Math.round(canvas.width * scale);
  target.height = Math.round(canvas.height * scale);
  const ctx = target.getContext("2d");
  if (!ctx) return null;
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = "high";
  ctx.drawImage(canvas, 0, 0, target.width, target.height);
  return new Promise((resolve) => target.toBlob((blob) => resolve(blob), "image/png"));
}

export function CanvasShell({
  width,
  height,
  canvasRef,
  alt,
  exportName = "canvas-export",
  controls,
  onReset,
  message,
  busy = false,
}: CanvasShellProps) {
  const [scale, setScale] = useState<1 | 2>(1);
  const [exporting, setExporting] = useState(false);
  const [note, setNote] = useState<string | null>(null);
  const previewRef = useRef<HTMLDivElement | null>(null);

  const handleExport = async () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    setExporting(true);
    setNote(null);
    try {
      const blob = await exportCanvas(canvas, scale);
      if (!blob) {
        setNote("Export failed: this browser could not encode the canvas as PNG.");
        return;
      }
      downloadBlob(blob, `${exportName}${scale === 2 ? "@2x" : ""}.png`);
      setNote(`Exported at ${scale}× — ${Math.round(blob.size / 1024)} KB.`);
    } catch {
      setNote("Export failed. Try a smaller layout or a different browser.");
    } finally {
      setExporting(false);
    }
  };

  return (
    <div className="space-y-5">
      {controls ? (
        <div className="flex flex-wrap items-end gap-4 rounded-xl border bg-muted/20 p-3">
          {controls}
        </div>
      ) : null}

      <div
        ref={previewRef}
        className="flex justify-center overflow-auto rounded-xl border bg-[repeating-conic-gradient(#f3f4f6_0%_25%,#ffffff_0%_50%)] bg-[length:16px_16px] p-3 dark:bg-[repeating-conic-gradient(#1f2937_0%_25%,#111827_0%_50%)]"
      >
        <canvas
          ref={canvasRef}
          width={width}
          height={height}
          role="img"
          aria-label={alt}
          className="max-w-full rounded-md shadow-sm"
          style={{ width: "auto", height: "auto", maxWidth: "100%" }}
        />
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <div className="flex items-center gap-2">
          <label htmlFor="cs-scale" className="text-sm text-muted-foreground">
            Export size
          </label>
          <select
            id="cs-scale"
            value={String(scale)}
            onChange={(event) => setScale(event.target.value === "2" ? 2 : 1)}
            className="h-9 rounded-md border border-input bg-background px-2 text-sm"
          >
            <option value="1">1× (original)</option>
            <option value="2">2× (retina)</option>
          </select>
        </div>
        <Button type="button" onClick={handleExport} disabled={busy || exporting}>
          <Download className="mr-1 h-3.5 w-3.5" />
          {exporting ? "Exporting…" : "Export PNG"}
        </Button>
        {onReset && (
          <Button type="button" variant="ghost" onClick={onReset}>
            <RotateCcw className="mr-1 h-3.5 w-3.5" /> Reset
          </Button>
        )}
      </div>

      <div aria-live="polite" className="min-h-[1.25rem] space-y-2">
        {message ? (
          <p className="rounded-md border border-amber-300 bg-amber-50 px-3 py-2 text-sm text-amber-900 dark:border-amber-800 dark:bg-amber-950/40 dark:text-amber-200">
            {message}
          </p>
        ) : null}
        {note ? <p className="text-sm text-muted-foreground">{note}</p> : null}
      </div>
    </div>
  );
}
