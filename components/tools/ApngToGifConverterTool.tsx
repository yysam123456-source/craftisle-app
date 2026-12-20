"use client";

/**
 * APNG to GIF Converter — decode the APNG, then hand the frames to the existing
 * GIF89a encoder (lib/gif-encoder.ts). GIF is 256 colours with 1-bit alpha, so
 * the page says so up front.
 */

import { useEffect, useRef, useState } from "react";
import { FileDropShell } from "@/components/tools/shells/FileDropShell";
import { Button } from "@/components/ui/button";
import { encodeGIF } from "@/lib/gif-encoder";
import { downloadBlob } from "@/lib/tools-kit/download";
import { fmt, fmtBytes } from "@/lib/tools-kit/format";
import { decodePngOrApng } from "@/lib/tools-kit/png-apng";
import { MAX_BYTES } from "@/lib/tools-kit/types";

function ApngToGifRunner({ files, clear }: { files: File[]; clear: () => void }) {
  const [status, setStatus] = useState<"working" | "done" | "error">("working");
  const [message, setMessage] = useState<string | null>(null);
  const [result, setResult] = useState<{ blob: Blob; frames: number; delayMs: number } | null>(null);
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
      setPreviewUrl(null);

      const file = files[0];
      const bytes = new Uint8Array(await file.arrayBuffer());
      const decoded = await decodePngOrApng(bytes);
      if (cancelled) return;
      if (!decoded.ok) {
        setStatus("error");
        setMessage(decoded.issues[0].message);
        return;
      }
      const animation = decoded.value;
      if (animation.frames.length < 2) {
        setStatus("error");
        setMessage("This PNG has a single frame, so there is nothing to animate. Use the APNG Maker to build one.");
        return;
      }

      // encodeGIF takes one uniform delay, so we use the average of the frames.
      const average = Math.round(
        animation.frames.reduce((sum, frame) => sum + frame.delayMs, 0) / animation.frames.length
      );
      const delayCs = Math.max(2, Math.round(average / 10));
      const imageData = animation.frames.map((frame) => new ImageData(frame.data, frame.width, frame.height));

      const blob = await encodeGIF(imageData, animation.width, animation.height, {
        delay: delayCs,
        repeat: animation.loops,
      });
      if (cancelled) return;

      if (urlRef.current) URL.revokeObjectURL(urlRef.current);
      urlRef.current = URL.createObjectURL(blob);
      setPreviewUrl(urlRef.current);
      setResult({ blob, frames: animation.frames.length, delayMs: delayCs * 10 });
      setStatus("done");
    };

    void run();
    return () => {
      cancelled = true;
    };
  }, [files]);

  return (
    <div className="space-y-4" aria-live="polite">
      {status === "working" && <p className="text-sm text-muted-foreground">Reading the frames…</p>}

      {message && (
        <p className="rounded-md border border-amber-300 bg-amber-50 px-3 py-2 text-sm text-amber-900 dark:border-amber-800 dark:bg-amber-950/40 dark:text-amber-200">
          {message}
        </p>
      )}

      {result && (
        <>
          <div className="flex flex-wrap items-center gap-2">
            <Button type="button" onClick={() => downloadBlob(result.blob, "animation.gif")}>
              Download animation.gif
            </Button>
            <Button type="button" variant="ghost" onClick={clear}>
              Start over
            </Button>
          </div>
          <p className="text-sm text-muted-foreground">
            {result.frames} frame(s) · one uniform delay of {fmt(result.delayMs, 0)} ms ·{" "}
            {fmtBytes(result.blob.size)}. Colours were quantised to a single 256-entry palette, so gradients
            can band and half-transparent pixels became fully on or off.
          </p>
          <img
            src={previewUrl ?? undefined}
            alt={`GIF preview with ${result.frames} frames`}
            className="max-w-full rounded-lg border bg-[repeating-conic-gradient(#f3f4f6_0%_25%,#ffffff_0%_50%)] bg-[length:16px_16px] p-2"
          />
        </>
      )}
    </div>
  );
}

export default function ApngToGifConverterTool() {
  return (
    <FileDropShell
      accept=".png,.apng,image/png,image/apng"
      maxBytes={MAX_BYTES.image}
      instructions="Drop one animated PNG. It is decoded and re-encoded as a looping GIF on this device."
      renderResult={(files, { clear }) => <ApngToGifRunner files={files} clear={clear} />}
    />
  );
}
