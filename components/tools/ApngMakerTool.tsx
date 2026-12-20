"use client";

/**
 * APNG Maker — turn a set of images into one animated PNG.
 */

import { useCallback, useEffect, useRef, useState } from "react";
import { FileDropShell } from "@/components/tools/shells/FileDropShell";
import { Button } from "@/components/ui/button";
import { downloadBlob } from "@/lib/tools-kit/download";
import { fmt, fmtBytes } from "@/lib/tools-kit/format";
import { bitmapFromFile, resizeBitmap } from "@/lib/tools-kit/image-canvas";
import { encodeApng, type ApngFrame } from "@/lib/tools-kit/png-apng";
import { MAX_BYTES } from "@/lib/tools-kit/types";

type SizeMode = "first" | "max" | "min";

function FramesRunner({ files, clear }: { files: File[]; clear: () => void }) {
  const [delay, setDelay] = useState(100);
  const [loops, setLoops] = useState(0);
  const [sizeMode, setSizeMode] = useState<SizeMode>("first");
  const [status, setStatus] = useState<"working" | "done" | "error">("working");
  const [message, setMessage] = useState<string | null>(null);
  const [result, setResult] = useState<{ blob: Blob; frames: number; totalMs: number } | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const urlRef = useRef<string | null>(null);

  useEffect(
    () => () => {
      if (urlRef.current) URL.revokeObjectURL(urlRef.current);
    },
    []
  );

  useEffect(() => {
    let cancelled = false;

    const run = async () => {
      setStatus("working");
      setMessage(null);
      setResult(null);

      const decoded: { width: number; height: number; data: Uint8ClampedArray }[] = [];
      const skipped: string[] = [];

      for (const file of files.slice(0, 60)) {
        const outcome = await bitmapFromFile(file, { maxSide: 2048 });
        if (cancelled) return;
        if (!outcome.ok) {
          skipped.push(`${file.name}: ${outcome.issues[0].message}`);
          continue;
        }
        decoded.push(outcome.value);
      }

      if (decoded.length === 0) {
        setStatus("error");
        setMessage("None of the files could be decoded as images — nothing to animate.");
        return;
      }

      const width =
        sizeMode === "max"
          ? Math.max(...decoded.map((frame) => frame.width))
          : sizeMode === "min"
            ? Math.min(...decoded.map((frame) => frame.width))
            : decoded[0].width;
      const height =
        sizeMode === "max"
          ? Math.max(...decoded.map((frame) => frame.height))
          : sizeMode === "min"
            ? Math.min(...decoded.map((frame) => frame.height))
            : decoded[0].height;

      const frames: ApngFrame[] = decoded.map((frame) => {
        const resized =
          frame.width === width && frame.height === height ? frame : resizeBitmap(frame, width, height);
        return { ...resized, delayMs: delay };
      });

      const encoded = await encodeApng(frames, { loops });
      if (cancelled) return;
      if (!encoded.ok) {
        setStatus("error");
        setMessage(encoded.issues[0].message);
        return;
      }

      const blob = new Blob([encoded.value.bytes as BlobPart], { type: "image/apng" });
      if (urlRef.current) URL.revokeObjectURL(urlRef.current);
      urlRef.current = URL.createObjectURL(blob);
      setPreviewUrl(urlRef.current);
      setResult({ blob, frames: encoded.value.frames, totalMs: encoded.value.totalMs });
      setStatus("done");
      if (skipped.length > 0) setMessage(`Skipped: ${skipped.join("; ")}`);
    };

    void run();
    return () => {
      cancelled = true;
    };
  }, [files, delay, loops, sizeMode]);

  return (
    <div className="space-y-4" aria-live="polite">
      <div className="flex flex-wrap items-end gap-4">
        <div className="space-y-1.5">
          <label htmlFor="apng-delay" className="block text-sm font-medium">
            Frame delay (ms) · {delay}
          </label>
          <input
            id="apng-delay"
            type="range"
            min={20}
            max={1000}
            step={10}
            value={delay}
            onChange={(event) => setDelay(Number(event.target.value))}
            className="w-48"
          />
        </div>
        <div className="space-y-1.5">
          <label htmlFor="apng-loops" className="block text-sm font-medium">
            Loops (0 = forever)
          </label>
          <input
            id="apng-loops"
            type="number"
            min={0}
            max={100}
            value={loops}
            onChange={(event) => setLoops(Number(event.target.value))}
            className="h-10 w-28 rounded-md border border-input bg-background px-3 text-sm"
          />
        </div>
        <div className="space-y-1.5">
          <label htmlFor="apng-size" className="block text-sm font-medium">
            Canvas size
          </label>
          <select
            id="apng-size"
            value={sizeMode}
            onChange={(event) => setSizeMode(event.target.value as SizeMode)}
            className="h-10 rounded-md border border-input bg-background px-3 text-sm"
          >
            <option value="first">Match the first frame</option>
            <option value="max">Largest frame</option>
            <option value="min">Smallest frame</option>
          </select>
        </div>
      </div>

      {status === "working" && (
        <p className="text-sm text-muted-foreground">Encoding {files.length} frame(s)…</p>
      )}

      {message && (
        <p className="rounded-md border border-amber-300 bg-amber-50 px-3 py-2 text-sm text-amber-900 dark:border-amber-800 dark:bg-amber-950/40 dark:text-amber-200">
          {message}
        </p>
      )}

      {result && (
        <>
          <div className="flex flex-wrap items-center gap-2">
            <Button type="button" onClick={() => downloadBlob(result.blob, "animation.apng")}>
              Download animation.apng
            </Button>
            <Button type="button" variant="ghost" onClick={clear}>
              Start over
            </Button>
          </div>
          <p className="text-sm text-muted-foreground">
            {result.frames} frame(s) · {fmt(result.totalMs / 1000, 2)} s total · {fmtBytes(result.blob.size)}.
            The preview below is the real file, so if it animates here it will animate anywhere.
          </p>
          <img
            src={previewUrl ?? undefined}
            alt={`Animated PNG preview with ${result.frames} frames`}
            className="max-w-full rounded-lg border bg-[repeating-conic-gradient(#f3f4f6_0%_25%,#ffffff_0%_50%)] bg-[length:16px_16px] p-2"
          />
        </>
      )}
    </div>
  );
}

export default function ApngMakerTool() {
  return (
    <FileDropShell
      accept="image/png,image/jpeg,image/webp,image/gif"
      multiple
      maxFiles={60}
      maxBytes={MAX_BYTES.image}
      instructions="Drop up to 60 images. Each becomes one APNG frame, in the order shown. Everything is encoded in your browser."
      renderResult={(files, { clear }) => <FramesRunner files={files} clear={clear} />}
    />
  );
}
