"use client";

/**
 * Image Perspective Corrector — drag four corners on the source, see the
 * rectified result. There is no edge detection: the corners are always manual,
 * which is why the numeric inputs exist next to the drag handles.
 */

import { useCallback, useEffect, useRef, useState } from "react";
import { CanvasShell } from "@/components/tools/shells/CanvasShell";
import { fmt } from "@/lib/tools-kit/format";
import { bitmapFromFile, fitSize } from "@/lib/tools-kit/image-canvas";
import { perspectiveWarp, type Bitmap, type Point } from "@/lib/tools-kit/image-pixel";

const HANDLE_RADIUS = 10;
const DEFAULTS: Point[] = [
  { x: 0.08, y: 0.08 },
  { x: 0.92, y: 0.08 },
  { x: 0.92, y: 0.92 },
  { x: 0.08, y: 0.92 },
];

export default function ImagePerspectiveCorrectorTool() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const sourceRef = useRef<HTMLCanvasElement | null>(null);
  const dragRef = useRef<number | null>(null);
  const [source, setSource] = useState<Bitmap | null>(null);
  const [corners, setCorners] = useState<Point[]>(DEFAULTS);
  const [outWidth, setOutWidth] = useState(900);
  const [outHeight, setOutHeight] = useState(700);
  const [autoSize, setAutoSize] = useState(true);
  const [message, setMessage] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  // ---- result ----------------------------------------------------------
  const result = source
    ? perspectiveWarp(
        source,
        corners.map((corner) => ({ x: corner.x * source.width, y: corner.y * source.height })),
        outWidth,
        outHeight
      )
    : null;

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    if (!result || !result.ok) {
      ctx.fillStyle = "#f1f5f9";
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      ctx.fillStyle = "#94a3b8";
      ctx.font = "18px system-ui, sans-serif";
      ctx.textAlign = "center";
      ctx.fillText(
        result && !result.ok ? result.issues[0].message : "Load a photo, then drag the four corners",
        canvas.width / 2,
        canvas.height / 2
      );
      return;
    }
    ctx.putImageData(new ImageData(result.value.data, result.value.width, result.value.height), 0, 0);
  }, [result]);

  // ---- interactive source view ----------------------------------------
  const drawSource = useCallback(() => {
    const canvas = sourceRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx || !source) return;

    const view = fitSize(source.width, source.height, 420);
    canvas.width = view.width;
    canvas.height = view.height;

    const stage = document.createElement("canvas");
    stage.width = source.width;
    stage.height = source.height;
    const stageCtx = stage.getContext("2d");
    if (!stageCtx) return;
    stageCtx.putImageData(new ImageData(source.data, source.width, source.height), 0, 0);
    ctx.drawImage(stage, 0, 0, canvas.width, canvas.height);

    ctx.strokeStyle = "#2563eb";
    ctx.lineWidth = 2;
    ctx.beginPath();
    corners.forEach((corner, index) => {
      const x = corner.x * canvas.width;
      const y = corner.y * canvas.height;
      if (index === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    });
    ctx.closePath();
    ctx.stroke();

    corners.forEach((corner) => {
      ctx.fillStyle = "#ffffff";
      ctx.strokeStyle = "#2563eb";
      ctx.beginPath();
      ctx.arc(corner.x * canvas.width, corner.y * canvas.height, HANDLE_RADIUS, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    });
  }, [corners, source]);

  useEffect(() => {
    drawSource();
  }, [drawSource]);

  // ---- corner dragging -------------------------------------------------
  const pointerToNormalized = (event: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = sourceRef.current;
    if (!canvas) return null;
    const rect = canvas.getBoundingClientRect();
    return {
      x: (event.clientX - rect.left) / rect.width,
      y: (event.clientY - rect.top) / rect.height,
    };
  };

  const onPointerDown = (event: React.PointerEvent<HTMLCanvasElement>) => {
    if (!source) return;
    const point = pointerToNormalized(event);
    if (!point) return;
    const canvas = sourceRef.current;
    if (!canvas) return;

    let nearest = -1;
    let best = Number.POSITIVE_INFINITY;
    corners.forEach((corner, index) => {
      const distance = Math.hypot(
        (corner.x - point.x) * canvas.width,
        (corner.y - point.y) * canvas.height
      );
      if (distance < best) {
        best = distance;
        nearest = index;
      }
    });
    if (best <= HANDLE_RADIUS + 8) {
      dragRef.current = nearest;
      event.currentTarget.setPointerCapture(event.pointerId);
    }
  };

  const onPointerMove = (event: React.PointerEvent<HTMLCanvasElement>) => {
    if (dragRef.current === null) return;
    const point = pointerToNormalized(event);
    if (!point) return;
    const index = dragRef.current;
    setCorners((previous) =>
      previous.map((corner, i) =>
        i === index
          ? { x: Math.min(1, Math.max(0, point.x)), y: Math.min(1, Math.max(0, point.y)) }
          : corner
      )
    );
  };

  const onPointerUp = () => {
    dragRef.current = null;
  };

  const pickFile = async (fileList: FileList | null) => {
    const file = fileList?.[0];
    if (!file) return;
    setBusy(true);
    setMessage(null);
    const decoded = await bitmapFromFile(file, { maxSide: 3000 });
    if (!decoded.ok) {
      setMessage(decoded.issues[0].message);
      setBusy(false);
      return;
    }
    if (Math.min(decoded.value.width, decoded.value.height) < 64) {
      setMessage("That image is smaller than 64 px on one side — there is not enough detail to rectify.");
      setBusy(false);
      return;
    }
    setSource(decoded.value);
    setCorners(DEFAULTS);
    if (autoSize) {
      setOutWidth(Math.min(1600, decoded.value.width));
      setOutHeight(Math.min(1200, decoded.value.height));
    }
    setBusy(false);
  };

  const setCornerCoord = (index: number, axis: "x" | "y", value: number) => {
    setCorners((previous) =>
      previous.map((corner, i) => (i === index ? { ...corner, [axis]: Math.min(1, Math.max(0, value / 100)) } : corner))
    );
  };

  return (
    <CanvasShell
      width={outWidth}
      height={outHeight}
      canvasRef={canvasRef}
      alt={source ? `Rectified result at ${outWidth} by ${outHeight} pixels` : "Perspective corrector canvas"}
      exportName="rectified"
      busy={busy}
      message={
        message ??
        (result && !result.ok ? result.issues[0].message : null)
      }
      onReset={() => {
        setSource(null);
        setCorners(DEFAULTS);
        setOutWidth(900);
        setOutHeight(700);
        setMessage(null);
      }}
      controls={
        <>
          <div className="space-y-1.5">
            <label htmlFor="ipc-file" className="block text-sm font-medium">
              Photo of the document
            </label>
            <input
              id="ipc-file"
              type="file"
              accept="image/*"
              onChange={(event) => {
                void pickFile(event.target.files);
                event.target.value = "";
              }}
              className="block text-sm"
            />
          </div>

          <div className="space-y-2">
            <span className="block text-sm font-medium">Drag the corners (or type them, in %)</span>
            <canvas
              ref={sourceRef}
              role="img"
              aria-label="Source image with four draggable corner handles"
              onPointerDown={onPointerDown}
              onPointerMove={onPointerMove}
              onPointerUp={onPointerUp}
              onPointerCancel={onPointerUp}
              className="max-w-full cursor-crosshair touch-none rounded-lg border bg-background"
            />
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
              {corners.map((corner, index) => (
                <div key={index} className="space-y-1">
                  <span className="text-xs text-muted-foreground">
                    {["Top-left", "Top-right", "Bottom-right", "Bottom-left"][index]}
                  </span>
                  <div className="flex gap-1">
                    <input
                      type="number"
                      min={0}
                      max={100}
                      value={Math.round(corner.x * 100)}
                      onChange={(event) => setCornerCoord(index, "x", Number(event.target.value))}
                      aria-label={`Corner ${index + 1} x percent`}
                      className="h-9 w-16 rounded-md border border-input bg-background px-2 text-xs"
                    />
                    <input
                      type="number"
                      min={0}
                      max={100}
                      value={Math.round(corner.y * 100)}
                      onChange={(event) => setCornerCoord(index, "y", Number(event.target.value))}
                      aria-label={`Corner ${index + 1} y percent`}
                      className="h-9 w-16 rounded-md border border-input bg-background px-2 text-xs"
                    />
                  </div>
                </div>
              ))}
            </div>
          </div>

          <label className="flex items-center gap-2 text-sm">
            <input type="checkbox" checked={autoSize} onChange={(event) => setAutoSize(event.target.checked)} />
            Estimate the output size from the image
          </label>
          <div className="flex gap-3">
            <div className="space-y-1.5">
              <label htmlFor="ipc-w" className="block text-sm font-medium">
                Output width
              </label>
              <input
                id="ipc-w"
                type="number"
                min={16}
                max={4000}
                value={outWidth}
                onChange={(event) => setOutWidth(Math.min(4000, Number(event.target.value) || 16))}
                className="h-10 w-28 rounded-md border border-input bg-background px-3 text-sm"
              />
            </div>
            <div className="space-y-1.5">
              <label htmlFor="ipc-h" className="block text-sm font-medium">
                Output height
              </label>
              <input
                id="ipc-h"
                type="number"
                min={16}
                max={4000}
                value={outHeight}
                onChange={(event) => setOutHeight(Math.min(4000, Number(event.target.value) || 16))}
                className="h-10 w-28 rounded-md border border-input bg-background px-3 text-sm"
              />
            </div>
          </div>

          <p className="text-xs text-muted-foreground">
            Corners at {corners.map((corner) => `${Math.round(corner.x * 100)}/${Math.round(corner.y * 100)}`).join(", ")}%.
            Output {fmt(outWidth, 0)} × {fmt(outHeight, 0)} px, longest side capped at 4000. Corners are moved
            by hand — there is no automatic edge detection, no shadow or glare removal and no binarisation.
          </p>
        </>
      }
    />
  );
}
