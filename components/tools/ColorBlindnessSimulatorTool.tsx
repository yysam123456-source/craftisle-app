"use client";

/**
 * Color Blindness Simulator — Machado (2009) approximation matrices with a
 * severity slider. An approximation for design checks, not a diagnosis.
 */

import { useEffect, useRef, useState } from "react";
import { CanvasShell } from "@/components/tools/shells/CanvasShell";
import { bitmapFromFile } from "@/lib/tools-kit/image-canvas";
import { applyMatrix, colorBlindMatrix, type Bitmap, type ColorBlindType } from "@/lib/tools-kit/image-pixel";
import { MAX_BYTES } from "@/lib/tools-kit/types";

const TYPES: { value: ColorBlindType; label: string }[] = [
  { value: "protan", label: "Protan — red cone" },
  { value: "deutan", label: "Deutan — green cone" },
  { value: "tritan", label: "Tritan — blue cone" },
];

export default function ColorBlindnessSimulatorTool() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [source, setSource] = useState<Bitmap | null>(null);
  const [type, setType] = useState<ColorBlindType>("deutan");
  const [severity, setSeverity] = useState(100);
  const [showOriginal, setShowOriginal] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const shown = source
    ? showOriginal
      ? source
      : applyMatrix(source, colorBlindMatrix(type, severity / 100))
    : null;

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
      ctx.fillText("Load an image to simulate colour vision", canvas.width / 2, canvas.height / 2);
      return;
    }
    ctx.putImageData(new ImageData(shown.data, shown.width, shown.height), 0, 0);
  }, [shown]);

  const pickFile = async (fileList: FileList | null) => {
    const file = fileList?.[0];
    if (!file) return;
    setBusy(true);
    setMessage(null);
    const decoded = await bitmapFromFile(file, { maxSide: 1600 });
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
            : `Simulated ${type} colour vision at ${severity}% severity`
          : "Colour blindness simulator canvas"
      }
      exportName={`simulated-${type}`}
      busy={busy}
      message={message}
      onReset={() => {
        setSource(null);
        setType("deutan");
        setSeverity(100);
        setShowOriginal(false);
        setMessage(null);
      }}
      controls={
        <>
          <div className="space-y-1.5">
            <label htmlFor="cbs-file" className="block text-sm font-medium">
              Image
            </label>
            <input
              id="cbs-file"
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
            <label htmlFor="cbs-type" className="block text-sm font-medium">
              Type
            </label>
            <select
              id="cbs-type"
              value={type}
              onChange={(event) => setType(event.target.value as ColorBlindType)}
              className="h-10 rounded-md border border-input bg-background px-3 text-sm"
            >
              {TYPES.map((entry) => (
                <option key={entry.value} value={entry.value}>
                  {entry.label}
                </option>
              ))}
            </select>
          </div>
          <div className="space-y-1.5">
            <label htmlFor="cbs-sev" className="block text-sm font-medium">
              Severity · {severity}%
            </label>
            <input
              id="cbs-sev"
              type="range"
              min={0}
              max={100}
              value={severity}
              onChange={(event) => setSeverity(Number(event.target.value))}
              className="w-44"
            />
          </div>
          <label className="flex items-center gap-2 text-sm">
            <input
              type="checkbox"
              checked={showOriginal}
              onChange={(event) => setShowOriginal(event.target.checked)}
            />
            Show the original (A/B)
          </label>
          <p className="text-xs text-muted-foreground">
            0% severity is the untouched image and 100% is the published matrix — the slider therefore
            interpolates linearly between identity and the full simulation. Only protan, deutan and tritan are
            modelled; total colour blindness and monochromacy are not.
          </p>
        </>
      }
    />
  );
}
