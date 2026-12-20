"use client";

/**
 * Image Color Replacer — pick a colour on the canvas (or type a hex value),
 * set a tolerance and swap it globally. Not a connected-region wand.
 */

import { useEffect, useRef, useState } from "react";
import { CanvasShell } from "@/components/tools/shells/CanvasShell";
import { parseCssColor, rgbToHex } from "@/lib/tools-kit/color";
import { bitmapFromFile } from "@/lib/tools-kit/image-canvas";
import { replaceColor, type Bitmap, type Rgb } from "@/lib/tools-kit/image-pixel";
import { MAX_BYTES } from "@/lib/tools-kit/types";

export default function ImageColorReplacerTool() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [source, setSource] = useState<Bitmap | null>(null);
  const [picked, setPicked] = useState<Rgb>({ r: 255, g: 255, b: 255 });
  const [targetHex, setTargetHex] = useState("#3b82f6");
  const [toTransparent, setToTransparent] = useState(false);
  const [tolerance, setTolerance] = useState(40);
  const [message, setMessage] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const replacement = parseCssColor(targetHex);
  const to: Rgb | null =
    toTransparent || !replacement.ok
      ? null
      : { r: replacement.value.r, g: replacement.value.g, b: replacement.value.b };

  const result = source
    ? replaceColor(source, { from: picked, to: toTransparent ? null : to, tolerance })
    : null;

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
      ctx.fillText("Load an image, then click a colour to replace it", canvas.width / 2, canvas.height / 2);
      return;
    }
    ctx.putImageData(new ImageData(result.data, result.width, result.height), 0, 0);
  }, [result]);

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
    setBusy(false);
  };

  // CanvasShell does not expose a click prop, so the sampler is attached here.
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || !source) return;
    const onClick = (event: MouseEvent) => {
      const rect = canvas.getBoundingClientRect();
      const x = Math.floor(((event.clientX - rect.left) / rect.width) * canvas.width);
      const y = Math.floor(((event.clientY - rect.top) / rect.height) * canvas.height);
      if (x < 0 || y < 0 || x >= source.width || y >= source.height) return;
      const index = (y * source.width + x) * 4;
      setPicked({ r: source.data[index], g: source.data[index + 1], b: source.data[index + 2] });
    };
    canvas.addEventListener("click", onClick);
    return () => canvas.removeEventListener("click", onClick);
  }, [source]);

  const width = source?.width ?? 640;
  const height = source?.height ?? 320;

  return (
    <CanvasShell
      width={width}
      height={height}
      canvasRef={canvasRef}
      alt={
        source
          ? `Colour replacement with tolerance ${tolerance} on a ${source.width} by ${source.height} image`
          : "Colour replacer canvas"
      }
      exportName="recoloured"
      busy={busy}
      message={message}
      onReset={() => {
        setSource(null);
        setPicked({ r: 255, g: 255, b: 255 });
        setTolerance(40);
        setMessage(null);
      }}
      controls={
        <>
          <div className="space-y-1.5">
            <label htmlFor="icr-file" className="block text-sm font-medium">
              Image
            </label>
            <input
              id="icr-file"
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
            <span className="block text-sm font-medium">Source colour</span>
            <span className="inline-flex items-center gap-2 rounded-md border px-3 py-2 text-sm">
              <span
                className="inline-block h-4 w-4 rounded border"
                style={{ background: `rgb(${picked.r}, ${picked.g}, ${picked.b})` }}
              />
              <span className="font-mono">{rgbToHex({ ...picked, a: 1 })}</span>
            </span>
            <p className="text-xs text-muted-foreground">Click the image to sample a pixel.</p>
          </div>
          <div className="space-y-1.5">
            <label htmlFor="icr-tol" className="block text-sm font-medium">
              Tolerance · {tolerance} / 255
            </label>
            <input
              id="icr-tol"
              type="range"
              min={0}
              max={160}
              value={tolerance}
              onChange={(event) => setTolerance(Number(event.target.value))}
              className="w-44"
            />
          </div>
          <div className="space-y-1.5">
            <label htmlFor="icr-to" className="block text-sm font-medium">
              Replace with
            </label>
            <input
              id="icr-to"
              type="color"
              value={targetHex}
              onChange={(event) => setTargetHex(event.target.value)}
              className="h-10 w-16 rounded-md border border-input bg-background"
            />
          </div>
          <label className="flex items-center gap-2 text-sm">
            <input
              type="checkbox"
              checked={toTransparent}
              onChange={(event) => setToTransparent(event.target.checked)}
            />
            Make the matched colour transparent instead
          </label>
          <p className="text-xs text-muted-foreground">
            Global replacement: every pixel within the tolerance is changed, not just the connected area a
            wand would select. Anti-aliased edges keep a fringe, and a large tolerance will catch colours you
            did not mean to include.
          </p>
        </>
      }
    />
  );
}
