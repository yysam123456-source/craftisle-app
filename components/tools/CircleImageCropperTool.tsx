"use client";

/**
 * Circle Image Cropper — one circular crop, transparent PNG. The mask is
 * anti-aliased by coverage, so the rim does not stair-step.
 */

import { useEffect, useRef, useState } from "react";
import { CanvasShell } from "@/components/tools/shells/CanvasShell";
import { drawCover } from "@/lib/tools-kit/collage";
import { circleMask, type Bitmap } from "@/lib/tools-kit/image-pixel";
import { bitmapFromFile, bitmapToCanvas } from "@/lib/tools-kit/image-canvas";
import { MAX_BYTES } from "@/lib/tools-kit/types";

const SIZES = [64, 128, 256, 512, 1024];

export default function CircleImageCropperTool() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [source, setSource] = useState<Bitmap | null>(null);
  const [size, setSize] = useState(512);
  const [zoom, setZoom] = useState(100);
  const [offsetX, setOffsetX] = useState(0);
  const [offsetY, setOffsetY] = useState(0);
  const [message, setMessage] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    ctx.clearRect(0, 0, canvas.width, canvas.height);
    if (!source) {
      ctx.fillStyle = "#f1f5f9";
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      ctx.fillStyle = "#94a3b8";
      ctx.font = "18px system-ui, sans-serif";
      ctx.textAlign = "center";
      ctx.fillText("Choose a photo to crop", canvas.width / 2, canvas.height / 2);
      return;
    }

    // Scale so the image covers the square, then apply the zoom and offsets.
    const scale = (Math.max(size / source.width, size / source.height) * zoom) / 100;
    const drawWidth = source.width * scale;
    const drawHeight = source.height * scale;
    const x = (size - drawWidth) / 2 + (offsetX / 100) * size;
    const y = (size - drawHeight) / 2 + (offsetY / 100) * size;

    const stage = document.createElement("canvas");
    stage.width = size;
    stage.height = size;
    const stageCtx = stage.getContext("2d");
    if (!stageCtx) return;
    stageCtx.drawImage(bitmapToCanvas(source), x, y, drawWidth, drawHeight);

    const image = stageCtx.getImageData(0, 0, size, size);
    const masked = circleMask(
      { width: size, height: size, data: new Uint8ClampedArray(image.data) },
      size / 2,
      size / 2,
      size / 2 - 0.5
    );
    ctx.putImageData(new ImageData(masked.data, size, size), 0, 0);
  }, [offsetX, offsetY, size, source, zoom]);

  const pickFile = async (fileList: FileList | null) => {
    const file = fileList?.[0];
    if (!file) return;
    setBusy(true);
    setMessage(null);
    const decoded = await bitmapFromFile(file, { maxSide: 2048 });
    if (!decoded.ok) {
      setMessage(decoded.issues[0].message);
      setBusy(false);
      return;
    }
    setSource(decoded.value);
    setZoom(100);
    setOffsetX(0);
    setOffsetY(0);
    setBusy(false);
  };

  return (
    <CanvasShell
      width={size}
      height={size}
      canvasRef={canvasRef}
      alt={source ? `Circular crop of ${source.width} by ${source.height} source at ${size} pixels` : "Circle cropper canvas"}
      exportName="circle-crop"
      busy={busy}
      message={message}
      onReset={() => {
        setSource(null);
        setSize(512);
        setZoom(100);
        setOffsetX(0);
        setOffsetY(0);
        setMessage(null);
      }}
      controls={
        <>
          <div className="space-y-1.5">
            <label htmlFor="cic-file" className="block text-sm font-medium">
              Photo
            </label>
            <input
              id="cic-file"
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
            <label htmlFor="cic-size" className="block text-sm font-medium">
              Output size
            </label>
            <select
              id="cic-size"
              value={String(size)}
              onChange={(event) => setSize(Number(event.target.value))}
              className="h-10 rounded-md border border-input bg-background px-3 text-sm"
            >
              {SIZES.map((value) => (
                <option key={value} value={String(value)}>
                  {value} × {value}
                </option>
              ))}
            </select>
          </div>
          <div className="space-y-1.5">
            <label htmlFor="cic-zoom" className="block text-sm font-medium">
              Zoom · {zoom}%
            </label>
            <input
              id="cic-zoom"
              type="range"
              min={100}
              max={300}
              value={zoom}
              onChange={(event) => setZoom(Number(event.target.value))}
              className="w-40"
            />
          </div>
          <div className="space-y-1.5">
            <label htmlFor="cic-x" className="block text-sm font-medium">
              Shift X · {offsetX}%
            </label>
            <input
              id="cic-x"
              type="range"
              min={-50}
              max={50}
              value={offsetX}
              onChange={(event) => setOffsetX(Number(event.target.value))}
              className="w-40"
            />
          </div>
          <div className="space-y-1.5">
            <label htmlFor="cic-y" className="block text-sm font-medium">
              Shift Y · {offsetY}%
            </label>
            <input
              id="cic-y"
              type="range"
              min={-50}
              max={50}
              value={offsetY}
              onChange={(event) => setOffsetY(Number(event.target.value))}
              className="w-40"
            />
          </div>
          <p className="text-xs text-muted-foreground">
            PNG export only: a JPG would drop the transparent corners. Everything outside the circle is
            transparent, so the export PNG composites on any background.
          </p>
        </>
      }
    />
  );
}
