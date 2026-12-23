"use client";

/** LUT preview: load a .cube look, grade a test chart or one of your own images. */

import { useEffect, useRef, useState } from "react";
import { FileDropShell } from "@/components/tools/shells/FileDropShell";
import { Button } from "@/components/ui/button";
import { downloadBlob } from "@/lib/tools-kit/download";
import { applyLutToRgba, describeCube, parseCube, type CubeLut } from "@/lib/tools-kit/lut";
import { MAX_BYTES } from "@/lib/tools-kit/types";

export default function LutPreviewTool() {
  return (
    <FileDropShell
      accept=".cube,image/*"
      multiple
      maxFiles={2}
      maxBytes={MAX_BYTES.image}
      instructions="Drop a .cube LUT on its own to see it on a built-in test chart, or add your own image. The grade is applied per pixel in this tab and exported as a PNG."
      renderResult={(files) => <Preview files={files} />}
    />
  );
}

const MAX_WIDTH = 1280;

function Preview({ files }: { files: File[] }) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const baseRef = useRef<ImageData | null>(null);
  const [lut, setLut] = useState<CubeLut | null>(null);
  const [strength, setStrength] = useState(100);
  const [split, setSplit] = useState(false);
  const [status, setStatus] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const cubeFile = files.find((file) => /\.cube$/i.test(file.name)) ?? null;
  const imageFile = files.find((file) => file.type.startsWith("image/")) ?? null;

  useEffect(() => {
    let cancelled = false;
    (async () => {
      setStatus(null);
      setLut(null);
      baseRef.current = null;
      try {
        if (cubeFile) {
          const parsed = parseCube(await cubeFile.text());
          if (cancelled) return;
          setLut(parsed);
        }
        const source = imageFile;
        let bitmap: ImageBitmap;
        if (source) {
          bitmap = await createImageBitmap(source);
        } else {
          bitmap = await createImageBitmap(drawTestChart());
        }
        const scale = Math.min(1, MAX_WIDTH / bitmap.width);
        const scratch = document.createElement("canvas");
        scratch.width = Math.round(bitmap.width * scale);
        scratch.height = Math.round(bitmap.height * scale);
        const context = scratch.getContext("2d");
        if (!context) throw new Error("No 2D context available.");
        context.drawImage(bitmap, 0, 0, scratch.width, scratch.height);
        baseRef.current = context.getImageData(0, 0, scratch.width, scratch.height);
        bitmap.close?.();
        if (!cancelled) render();
      } catch (cause) {
        if (!cancelled) setStatus((cause as Error).message);
      }
    })();
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cubeFile, imageFile]);

  useEffect(() => {
    render();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [strength, split, lut]);

  function render() {
    const base = baseRef.current;
    const canvas = canvasRef.current;
    if (!base || !canvas) return;
    canvas.width = base.width;
    canvas.height = base.height;
    const context = canvas.getContext("2d");
    if (!context) return;
    const graded = new ImageData(new Uint8ClampedArray(base.data), base.width, base.height);
    if (lut) applyLutToRgba(graded.data, lut, strength / 100);
    context.putImageData(graded, 0, 0);
    if (split) {
      // Left half shows the original, right half the grade, with a divider.
      const half = Math.floor(base.width / 2);
      context.putImageData(base, 0, 0, 0, 0, half, base.height);
      context.fillStyle = "rgba(255,255,255,0.9)";
      context.fillRect(half - 1, 0, 2, base.height);
    }
  }

  async function exportPng() {
    const canvas = canvasRef.current;
    if (!canvas) return;
    setBusy(true);
    try {
      const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/png"));
      if (blob) downloadBlob(blob, `lut-${lut ? "graded" : "chart"}.png`);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-end gap-3 text-sm">
        <label className="flex flex-col gap-1">
          <span className="text-xs text-muted-foreground">Strength {strength}%</span>
          <input type="range" min={0} max={100} value={strength} onChange={(event) => setStrength(Number(event.target.value))} className="w-40" />
        </label>
        <label className="flex items-center gap-1 text-xs text-muted-foreground">
          <input type="checkbox" checked={split} onChange={(event) => setSplit(event.target.checked)} />
          Split before/after
        </label>
        <Button size="sm" variant="outline" onClick={exportPng} disabled={busy}>
          Download PNG
        </Button>
      </div>

      {status ? <p className="rounded-md border border-destructive/40 p-3 text-sm text-destructive">{status}</p> : null}

      <p className="text-xs text-muted-foreground">
        {lut
          ? describeCube(lut)
          : cubeFile
            ? "Reading the LUT…"
            : "No .cube loaded: the chart below is a neutral reference. Add a LUT to grade it."}
      </p>

      <div className="overflow-auto rounded-lg border bg-white p-2">
        <canvas ref={canvasRef} className="mx-auto block max-w-full" aria-label="LUT preview" />
      </div>

      <p className="text-xs text-muted-foreground">
        The chart has grey steps, saturated primaries and a skin-tone row, which is where a look either holds together or falls apart.
        Wide images are scaled to {MAX_WIDTH} px before grading to keep the pixel loop responsive.
      </p>
    </div>
  );
}

/** Neutral test chart: grey steps, primaries, secondaries, skin tones. */
function drawTestChart(): HTMLCanvasElement {
  const canvas = document.createElement("canvas");
  canvas.width = 960;
  canvas.height = 540;
  const context = canvas.getContext("2d");
  if (!context) return canvas;
  context.fillStyle = "#111111";
  context.fillRect(0, 0, canvas.width, canvas.height);
  const bands = 11;
  for (let i = 0; i < bands; i += 1) {
    const value = Math.round((i / (bands - 1)) * 255);
    context.fillStyle = `rgb(${value},${value},${value})`;
    context.fillRect((i * canvas.width) / bands, 0, canvas.width / bands + 1, 160);
  }
  const patches = ["#ff0000", "#00ff00", "#0000ff", "#ffff00", "#00ffff", "#ff00ff", "#ff8000", "#8000ff", "#00ff80", "#808080"];
  patches.forEach((color, index) => {
    context.fillStyle = color;
    context.fillRect((index * canvas.width) / patches.length, 160, canvas.width / patches.length + 1, 160);
  });
  const skins = ["#f6d5c0", "#e8b990", "#c68b59", "#8d5524", "#5c3317", "#3d1f0f"];
  skins.forEach((color, index) => {
    context.fillStyle = color;
    context.fillRect((index * canvas.width) / skins.length, 320, canvas.width / skins.length + 1, 220);
  });
  return canvas;
}
