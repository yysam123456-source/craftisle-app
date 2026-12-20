"use client";

/**
 * GIF to APNG Converter — decode the GIF with the hand-written LZW decoder and
 * re-encode the frames as APNG.
 */

import { useEffect, useRef, useState } from "react";
import { FileDropShell } from "@/components/tools/shells/FileDropShell";
import { Button } from "@/components/ui/button";
import { downloadBlob } from "@/lib/tools-kit/download";
import { fmt, fmtBytes } from "@/lib/tools-kit/format";
import { decodeGif } from "@/lib/tools-kit/gif-decode";
import { encodeApng, type ApngFrame } from "@/lib/tools-kit/png-apng";
import { MAX_BYTES } from "@/lib/tools-kit/types";

export default function GifToApngConverterTool() {
  return (
    <FileDropShell
      accept=".gif,image/gif"
      maxBytes={MAX_BYTES.image}
      instructions="Drop one GIF. Its frames are rebuilt as an animated PNG here in your browser."
      renderResult={(files, { clear }) => <GifRunner files={files} clear={clear} />}
    />
  );
}

function GifRunner({ files, clear }: { files: File[]; clear: () => void }) {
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
      setPreviewUrl(null);

      const file = files[0];
      if (file.size > 40 * 1024 * 1024) {
        setStatus("error");
        setMessage("That GIF is above the 40 MB limit for this converter.");
        return;
      }

      const bytes = new Uint8Array(await file.arrayBuffer());
      const decoded = decodeGif(bytes);
      if (cancelled) return;
      if (!decoded.ok) {
        setStatus("error");
        setMessage(decoded.issues[0].message);
        return;
      }
      const gif = decoded.value;
      if (gif.frames.length > 300) {
        setStatus("error");
        setMessage(`This GIF has ${gif.frames.length} frames; the converter handles up to 300.`);
        return;
      }

      const frames: ApngFrame[] = gif.frames.map((frame) => ({
        width: frame.width,
        height: frame.height,
        data: frame.data,
        delayMs: frame.delayMs || 100,
      }));

      const encoded = await encodeApng(frames, { loops: gif.loops });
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
    };

    void run();
    return () => {
      cancelled = true;
    };
  }, [files]);

  return (
    <div className="space-y-4" aria-live="polite">
      {status === "working" && <p className="text-sm text-muted-foreground">Decoding the GIF frames…</p>}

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
            The GIF source only had 256 colours, and the APNG keeps exactly those — the file being APNG does
            not add colours that were never there.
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
