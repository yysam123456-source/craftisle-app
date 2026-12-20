"use client";

/**
 * Image Redactor — draw rectangles and cover them with a solid fill, a pixelate
 * or a blur. Only the solid fill is true redaction; the page says so and this
 * comment repeats it so nobody "improves" the labels later.
 */

import { useEffect, useRef, useState } from "react";
import { CanvasShell } from "@/components/tools/shells/CanvasShell";
import { Button } from "@/components/ui/button";
import { bitmapFromFile } from "@/lib/tools-kit/image-canvas";
import {
  blurRect,
  cloneBitmap,
  fillRect,
  pixelateRect,
  type Bitmap,
  type Rect,
} from "@/lib/tools-kit/image-pixel";

type Mode = "solid" | "pixelate" | "blur";

interface Redaction extends Rect {
  mode: Mode;
}

const MODES: { value: Mode; label: string }[] = [
  { value: "solid", label: "Solid fill — safe for real redaction" },
  { value: "pixelate", label: "Pixelate — can be partly reversed" },
  { value: "blur", label: "Blur — can be partly reversed" },
];

export default function ImageRedactorTool() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const startRef = useRef<{ x: number; y: number } | null>(null);
  const [source, setSource] = useState<Bitmap | null>(null);
  const [redactions, setRedactions] = useState<Redaction[]>([]);
  const [mode, setMode] = useState<Mode>("solid");
  const [block, setBlock] = useState(14);
  const [draft, setDraft] = useState<Rect | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  /** Apply every committed redaction to a copy of the source. */
  const render = (base: Bitmap, list: Redaction[]): Bitmap => {
    let working = cloneBitmap(base);
    for (const item of list) {
      if (item.mode === "solid") working = fillRect(working, item, { r: 0, g: 0, b: 0 });
      else if (item.mode === "pixelate") working = pixelateRect(working, item, block);
      else working = blurRect(working, item, Math.max(4, Math.round(block * 0.6)));
    }
    return working;
  };

  const result = source ? render(source, redactions) : null;

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    if (!result) {
      ctx.fillStyle = "#f1f5f9";
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      ctx.fillStyle = "#94a3b8";
      ctx.font = "18px system-ui, sans-serif";
      ctx.textAlign = "center";
      ctx.fillText("Load a screenshot, then drag over what to hide", canvas.width / 2, canvas.height / 2);
      return;
    }
    ctx.putImageData(new ImageData(result.data, result.width, result.height), 0, 0);
    if (draft) {
      ctx.strokeStyle = "#ef4444";
      ctx.lineWidth = 2;
      ctx.setLineDash([6, 4]);
      ctx.strokeRect(draft.x, draft.y, draft.w, draft.h);
      ctx.setLineDash([]);
    }
  }, [draft, result]);

  // Pointer drag on the output canvas.
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || !source) return;

    const toBitmapCoords = (event: PointerEvent) => {
      const rect = canvas.getBoundingClientRect();
      const scale = canvas.width / rect.width;
      return {
        x: Math.round((event.clientX - rect.left) * scale),
        y: Math.round((event.clientY - rect.top) * scale),
      };
    };

    const onDown = (event: PointerEvent) => {
      startRef.current = toBitmapCoords(event);
      canvas.setPointerCapture(event.pointerId);
    };
    const onMove = (event: PointerEvent) => {
      const start = startRef.current;
      if (!start) return;
      const point = toBitmapCoords(event);
      setDraft({
        x: Math.min(start.x, point.x),
        y: Math.min(start.y, point.y),
        w: Math.abs(point.x - start.x),
        h: Math.abs(point.y - start.y),
      });
    };
    const onUp = (event: PointerEvent) => {
      const start = startRef.current;
      startRef.current = null;
      if (!start) return;
      const point = toBitmapCoords(event);
      const rect = {
        x: Math.min(start.x, point.x),
        y: Math.min(start.y, point.y),
        w: Math.abs(point.x - start.x),
        h: Math.abs(point.y - start.y),
      };
      setDraft(null);
      if (rect.w < 4 || rect.h < 4) return;
      setRedactions((previous) => [...previous, { ...rect, mode }]);
    };

    canvas.addEventListener("pointerdown", onDown);
    canvas.addEventListener("pointermove", onMove);
    canvas.addEventListener("pointerup", onUp);
    canvas.addEventListener("pointercancel", onUp);
    return () => {
      canvas.removeEventListener("pointerdown", onDown);
      canvas.removeEventListener("pointermove", onMove);
      canvas.removeEventListener("pointerup", onUp);
      canvas.removeEventListener("pointercancel", onUp);
    };
  }, [mode, source]);

  const pickFile = async (fileList: FileList | null) => {
    const file = fileList?.[0];
    if (!file) return;
    setBusy(true);
    setMessage(null);
    const decoded = await bitmapFromFile(file, { maxSide: 2400 });
    if (!decoded.ok) {
      setMessage(decoded.issues[0].message);
      setBusy(false);
      return;
    }
    setSource(decoded.value);
    setRedactions([]);
    setBusy(false);
  };

  return (
    <CanvasShell
      width={source?.width ?? 720}
      height={source?.height ?? 400}
      canvasRef={canvasRef}
      alt={
        source
          ? `${redactions.length} redaction(s) applied to a ${source.width} by ${source.height} image`
          : "Redactor canvas"
      }
      exportName="redacted"
      busy={busy}
      message={message}
      onReset={() => {
        setSource(null);
        setRedactions([]);
        setDraft(null);
        setMessage(null);
      }}
      controls={
        <>
          <div className="space-y-1.5">
            <label htmlFor="ired-file" className="block text-sm font-medium">
              Screenshot or photo
            </label>
            <input
              id="ired-file"
              type="file"
              accept="image/*"
              onChange={(event) => {
                void pickFile(event.target.files);
                event.target.value = "";
              }}
              className="block text-sm"
            />
          </div>
          <div className="space-y-1.5">
            <label htmlFor="ired-mode" className="block text-sm font-medium">
              How to hide it
            </label>
            <select
              id="ired-mode"
              value={mode}
              onChange={(event) => setMode(event.target.value as Mode)}
              className="h-10 rounded-md border border-input bg-background px-3 text-sm"
            >
              {MODES.map((entry) => (
                <option key={entry.value} value={entry.value}>
                  {entry.label}
                </option>
              ))}
            </select>
          </div>
          <div className="space-y-1.5">
            <label htmlFor="ired-block" className="block text-sm font-medium">
              Block size · {block}px
            </label>
            <input
              id="ired-block"
              type="range"
              min={4}
              max={48}
              value={block}
              onChange={(event) => setBlock(Number(event.target.value))}
              className="w-40"
            />
          </div>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => setRedactions((previous) => previous.slice(0, -1))}
            disabled={redactions.length === 0}
          >
            Undo last ({redactions.length})
          </Button>
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={() => setRedactions([])}
            disabled={redactions.length === 0}
          >
            Clear all
          </Button>
          <p className="text-xs text-muted-foreground">
            Drag over the image to add a box. Only <strong>solid fill</strong> is a real redaction — blur and
            pixelate can sometimes be reversed. There is no automatic face or text detection.
          </p>
        </>
      }
    />
  );
}
