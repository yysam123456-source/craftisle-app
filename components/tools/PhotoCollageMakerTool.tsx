"use client";

/**
 * Photo Collage Maker — grid presets, spacing/radius/background controls and a
 * PNG export, all drawn on a 2D canvas on this device.
 */

import { useCallback, useEffect, useRef, useState } from "react";
import { CanvasShell } from "@/components/tools/shells/CanvasShell";
import { Button } from "@/components/ui/button";
import {
  COLLAGE_PRESETS,
  drawCollage,
  presetForCount,
  swapOrder,
} from "@/lib/tools-kit/collage";
import { readBytes } from "@/lib/tools-kit/files";
import { fmtBytes } from "@/lib/tools-kit/format";
import { MAX_BYTES } from "@/lib/tools-kit/types";

type Source = ImageBitmap | HTMLImageElement;

interface LoadedImage {
  name: string;
  source: Source;
  /** Object URL to revoke, when the fallback path was used. */
  revoke: string | null;
}

const MAX_IMAGES = 12;

/** Decode a file into something drawable, preferring createImageBitmap. */
async function decodeImage(file: File): Promise<LoadedImage> {
  const bytes = await readBytes(file);
  if (!bytes.ok) throw new Error(bytes.issues[0].message);

  const blob = new Blob([bytes.value], { type: file.type || "image/*" });
  if (typeof createImageBitmap === "function") {
    try {
      const bitmap = await createImageBitmap(blob);
      return { name: file.name, source: bitmap, revoke: null };
    } catch {
      // Fall through to the <img> path for formats createImageBitmap rejects.
    }
  }

  const url = URL.createObjectURL(blob);
  const image = new Image();
  await new Promise<void>((resolve, reject) => {
    image.onload = () => resolve();
    image.onerror = () => reject(new Error(`"${file.name}" could not be decoded as an image.`));
    image.src = url;
  });
  return { name: file.name, source: image, revoke: url };
}

export default function PhotoCollageMakerTool() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [images, setImages] = useState<LoadedImage[]>([]);
  const [order, setOrder] = useState<number[]>([]);
  const [presetId, setPresetId] = useState("four");
  const [gap, setGap] = useState(16);
  const [radius, setRadius] = useState(16);
  const [background, setBackground] = useState("#ffffff");
  const [canvasWidth, setCanvasWidth] = useState(1200);
  const [canvasHeight, setCanvasHeight] = useState(800);
  const [message, setMessage] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const preset = COLLAGE_PRESETS.find((entry) => entry.id === presetId) ?? presetForCount(images.length);

  // Release decoded bitmaps and object URLs when the tool unmounts.
  const imagesRef = useRef<LoadedImage[]>([]);
  imagesRef.current = images;
  useEffect(
    () => () => {
      for (const image of imagesRef.current) {
        if (image.revoke) URL.revokeObjectURL(image.revoke);
        if (typeof ImageBitmap !== "undefined" && image.source instanceof ImageBitmap) {
          image.source.close();
        }
      }
    },
    []
  );

  const addFiles = useCallback(
    async (fileList: FileList | null) => {
      if (!fileList || fileList.length === 0) return;
      setBusy(true);
      setMessage(null);
      const accepted: LoadedImage[] = [];
      const rejected: string[] = [];

      for (const file of Array.from(fileList)) {
        if (images.length + accepted.length >= MAX_IMAGES) {
          rejected.push(`only ${MAX_IMAGES} photos fit in one collage`);
          break;
        }
        if (file.size > MAX_BYTES.image) {
          rejected.push(`"${file.name}" is ${fmtBytes(file.size)} (limit ${fmtBytes(MAX_BYTES.image)})`);
          continue;
        }
        try {
          accepted.push(await decodeImage(file));
        } catch (error) {
          rejected.push(error instanceof Error ? error.message : `"${file.name}" could not be decoded`);
        }
      }

      if (accepted.length > 0) {
        setImages((previous) => {
          const next = [...previous, ...accepted];
          setOrder(next.map((_, index) => index));
          return next;
        });
      }
      setMessage(rejected.length > 0 ? `Skipped: ${rejected.join("; ")}` : null);
      setBusy(false);
    },
    [images.length]
  );

  // Repaint whenever anything that affects the picture changes.
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) {
      setMessage("This browser could not give a 2D canvas context.");
      return;
    }

    if (images.length === 0) {
      ctx.save();
      ctx.fillStyle = background;
      ctx.fillRect(0, 0, canvasWidth, canvasHeight);
      ctx.fillStyle = "#94a3b8";
      ctx.font = "24px system-ui, sans-serif";
      ctx.textAlign = "center";
      ctx.fillText("Add photos to build a collage", canvasWidth / 2, canvasHeight / 2);
      ctx.restore();
      return;
    }

    drawCollage(
      ctx,
      images.map((image) => image.source as Source & { width: number; height: number }),
      {
        width: canvasWidth,
        height: canvasHeight,
        cols: preset.cols,
        rows: preset.rows,
        gap,
        radius,
        background,
        order,
      }
    );
  }, [images, order, preset.cols, preset.rows, gap, radius, background, canvasWidth, canvasHeight]);

  const reset = () => {
    for (const image of images) {
      if (image.revoke) URL.revokeObjectURL(image.revoke);
      if (typeof ImageBitmap !== "undefined" && image.source instanceof ImageBitmap) image.source.close();
    }
    setImages([]);
    setOrder([]);
    setPresetId("four");
    setGap(16);
    setRadius(16);
    setBackground("#ffffff");
    setCanvasWidth(1200);
    setCanvasHeight(800);
    setMessage(null);
  };

  return (
    <CanvasShell
      width={canvasWidth}
      height={canvasHeight}
      canvasRef={canvasRef}
      alt={
        images.length === 0
          ? "Empty collage canvas"
          : `Collage of ${images.length} photo(s) in a ${preset.cols} by ${preset.rows} grid`
      }
      exportName="collage"
      onReset={reset}
      message={message}
      busy={busy}
      controls={
        <div className="w-full space-y-3">
          <div className="flex flex-wrap items-end gap-4">
            <div className="space-y-1.5">
              <label htmlFor="pcm-files" className="block text-sm font-medium">
                Photos
              </label>
              <input
                id="pcm-files"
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
              <label htmlFor="pcm-preset" className="block text-sm font-medium">
                Layout
              </label>
              <select
                id="pcm-preset"
                value={preset.id}
                onChange={(event) => setPresetId(event.target.value)}
                className="h-10 rounded-md border border-input bg-background px-3 text-sm"
              >
                {COLLAGE_PRESETS.map((entry) => (
                  <option key={entry.id} value={entry.id}>
                    {entry.label}
                  </option>
                ))}
              </select>
            </div>
            <div className="space-y-1.5">
              <label htmlFor="pcm-size" className="block text-sm font-medium">
                Output size
              </label>
              <select
                id="pcm-size"
                value={`${canvasWidth}x${canvasHeight}`}
                onChange={(event) => {
                  const [w, h] = event.target.value.split("x").map(Number);
                  setCanvasWidth(w);
                  setCanvasHeight(h);
                }}
                className="h-10 rounded-md border border-input bg-background px-3 text-sm"
              >
                <option value="1200x800">1200 × 800 (3:2)</option>
                <option value="1200x1200">1200 × 1200 (square)</option>
                <option value="1080x1080">1080 × 1080 (social)</option>
                <option value="1600x900">1600 × 900 (16:9)</option>
              </select>
            </div>
            <div className="space-y-1.5">
              <label htmlFor="pcm-bg" className="block text-sm font-medium">
                Background
              </label>
              <input
                id="pcm-bg"
                type="color"
                value={background}
                onChange={(event) => setBackground(event.target.value)}
                className="h-10 w-16 rounded-md border border-input bg-background"
              />
            </div>
          </div>

          <div className="flex flex-wrap items-end gap-6">
            <div className="space-y-1.5">
              <label htmlFor="pcm-gap" className="block text-sm font-medium">
                Spacing · {gap}px
              </label>
              <input
                id="pcm-gap"
                type="range"
                min={0}
                max={80}
                value={gap}
                onChange={(event) => setGap(Number(event.target.value))}
                className="w-48"
              />
            </div>
            <div className="space-y-1.5">
              <label htmlFor="pcm-radius" className="block text-sm font-medium">
                Corner radius · {radius}px
              </label>
              <input
                id="pcm-radius"
                type="range"
                min={0}
                max={120}
                value={radius}
                onChange={(event) => setRadius(Number(event.target.value))}
                className="w-48"
              />
            </div>
          </div>

          {images.length > 0 && (
            <ul className="flex flex-wrap gap-2">
              {order.map((imageIndex, position) => {
                const image = images[imageIndex];
                if (!image) return null;
                return (
                  <li
                    key={`${image.name}-${imageIndex}`}
                    className="flex items-center gap-2 rounded-lg border bg-background px-2 py-1 text-xs"
                  >
                    <span className="max-w-[10rem] truncate">{image.name}</span>
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      onClick={() => setOrder((current) => swapOrder(current, position, position - 1))}
                      disabled={position === 0}
                      aria-label={`Move ${image.name} earlier`}
                    >
                      ←
                    </Button>
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      onClick={() => setOrder((current) => swapOrder(current, position, position + 1))}
                      disabled={position === order.length - 1}
                      aria-label={`Move ${image.name} later`}
                    >
                      →
                    </Button>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      }
    />
  );
}
