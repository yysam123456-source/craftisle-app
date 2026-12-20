"use client";

/**
 * Image Sharpener — a 3x3 unsharp convolution. Not AI, not a deconvolution, and
 * it does not change the resolution.
 */

import { useEffect, useRef, useState } from "react";
import { CanvasShell } from "@/components/tools/shells/CanvasShell";
import { bitmapFromFile } from "@/lib/tools-kit/image-canvas";
import { sharpen, type Bitmap } from "@/lib/tools-kit/image-pixel";
import { MAX_BYTES } from "@/lib/tools-kit/types";

export default function ImageSharpenerTool() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [source, setSource] = useState<Bitmap | null>(null);
  const [amount, setAmount] = useState(80);
  const [showOriginal, setShowOriginal] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const shown = source ? (showOriginal ? source : sharpen(source, amount)) : null;

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    if (!shown) {
      ctx.fillStyle = "#f1f5f9";
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      ctx.fillStyle = "#94a3b8";
      ctx.font = "18px system-ui, sans-serif";
      ctx.textAlign = "center";
      ctx.fillText("Load an image to sharpen it", canvas.width / 2, canvas.height / 2);
      return;
    }
    ctx.putImageData(new ImageData(shown.data, shown.width, shown.height), 0, 0);
  }, [shown]);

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
    setBusy(false);
  };

  return (
    <CanvasShell
      width={source?.width ?? 640}
      height={source?.height ?? 320}
      canvasRef={canvasRef}
      alt={
        source
          ? showOriginal
            ? "Original image"
            : `Sharpened at ${amount}% strength`
          : "Sharpener canvas"
      }
      exportName="sharpened"
      busy={busy}
      message={message}
      onReset={() => {
        setSource(null);
        setAmount(80);
        setShowOriginal(false);
        setMessage(null);
      }}
      controls={
        <>
          <div className="space-y-1.5">
            <label htmlFor="ish-file" className="block text-sm font-medium">
              Image
            </label>
            <input
              id="ish-file"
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
            <label htmlFor="ish-amount" className="block text-sm font-medium">
              Strength · {amount}%
            </label>
            <input
              id="ish-amount"
              type="range"
              min={0}
              max={200}
              value={amount}
              onChange={(event) => setAmount(Number(event.target.value))}
              className="w-56"
            />
            <p className="text-xs text-muted-foreground">
              0% is a byte-identical copy — a quick way to confirm nothing else is changing the pixels.
            </p>
          </div>
          <label className="flex items-center gap-2 text-sm">
            <input
              type="checkbox"
              checked={showOriginal}
              onChange={(event) => setShowOriginal(event.target.checked)}
            />
            Show the original (1:1 comparison)
          </label>
          <p className="text-xs text-muted-foreground">
            A 3x3 convolution (centre 1 + 4k, neighbours −k, edges clamped). It is not AI and not a
            deconvolution, so it amplifies noise and JPEG artefacts as well as edges — and it does not
            increase the pixel count.
          </p>
        </>
      }
    />
  );
}
