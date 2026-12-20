"use client";

/**
 * APNG Compressor — lossless: merge duplicate frames and encode only the region
 * that changed, then report the before/after size honestly (it can be a wash).
 */

import { useEffect, useRef, useState } from "react";
import { FileDropShell } from "@/components/tools/shells/FileDropShell";
import { Button } from "@/components/ui/button";
import { downloadBlob } from "@/lib/tools-kit/download";
import { fmt, fmtBytes } from "@/lib/tools-kit/format";
import { decodePngOrApng, encodeApng, type ApngFrame } from "@/lib/tools-kit/png-apng";
import { MAX_BYTES } from "@/lib/tools-kit/types";

function CompressRunner({ files, clear }: { files: File[]; clear: () => void }) {
  const [status, setStatus] = useState<"working" | "done" | "error">("working");
  const [message, setMessage] = useState<string | null>(null);
  const [result, setResult] = useState<{
    blob: Blob;
    before: number;
    after: number;
    framesBefore: number;
    framesAfter: number;
    dropped: number;
  } | null>(null);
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
        setMessage("This PNG has a single frame, so there is nothing to compress as an animation.");
        return;
      }

      const frames: ApngFrame[] = animation.frames.map((frame) => ({
        width: frame.width,
        height: frame.height,
        data: frame.data,
        delayMs: frame.delayMs,
      }));

      const encoded = await encodeApng(frames, {
        loops: animation.loops,
        dedupe: true,
        diffRects: true,
      });
      if (cancelled) return;
      if (!encoded.ok) {
        setStatus("error");
        setMessage(encoded.issues[0].message);
        return;
      }

      const blob = new Blob([encoded.value.bytes as BlobPart], { type: "image/apng" });
      if (urlRef.current) URL.revokeObjectURL(urlRef.current);
      urlRef.current = URL.createObjectURL(blob);
      setResult({
        blob,
        before: bytes.length,
        after: encoded.value.bytes.length,
        framesBefore: animation.frames.length,
        framesAfter: encoded.value.frames,
        dropped: encoded.value.dropped,
      });
      setStatus("done");
    };

    void run();
    return () => {
      cancelled = true;
    };
  }, [files]);

  const saved =
    result && result.before > 0 ? ((result.before - result.after) / result.before) * 100 : 0;

  return (
    <div className="space-y-4" aria-live="polite">
      {status === "working" && <p className="text-sm text-muted-foreground">Re-encoding the frames…</p>}

      {message && (
        <p className="rounded-md border border-amber-300 bg-amber-50 px-3 py-2 text-sm text-amber-900 dark:border-amber-800 dark:bg-amber-950/40 dark:text-amber-200">
          {message}
        </p>
      )}

      {result && (
        <>
          <div className="flex flex-wrap items-center gap-2">
            <Button type="button" onClick={() => downloadBlob(result.blob, "compressed.apng")}>
              Download compressed.apng
            </Button>
            <Button type="button" variant="ghost" onClick={clear}>
              Start over
            </Button>
          </div>
          <dl className="grid gap-x-6 gap-y-1 text-sm sm:grid-cols-2">
            <div className="flex justify-between border-b py-0.5">
              <dt>Before</dt>
              <dd className="font-mono">{fmtBytes(result.before)}</dd>
            </div>
            <div className="flex justify-between border-b py-0.5">
              <dt>After</dt>
              <dd className="font-mono">{fmtBytes(result.after)}</dd>
            </div>
            <div className="flex justify-between border-b py-0.5">
              <dt>Change</dt>
              <dd className="font-mono">{saved >= 0 ? `${fmt(saved, 1)}% smaller` : `${fmt(-saved, 1)}% larger`}</dd>
            </div>
            <div className="flex justify-between border-b py-0.5">
              <dt>Frames</dt>
              <dd className="font-mono">
                {result.framesBefore} → {result.framesAfter} ({result.dropped} merged)
              </dd>
            </div>
          </dl>
          {saved <= 0 && (
            <p className="rounded-md border border-dashed px-3 py-2 text-sm text-muted-foreground">
              This file came out the same size or larger. That is expected when nothing repeats: the original
              was probably already written efficiently, and re-encoding cannot invent redundancy. Keep the
              original.
            </p>
          )}
        </>
      )}
    </div>
  );
}

export default function ApngCompressorTool() {
  return (
    <FileDropShell
      accept=".png,.apng,image/png,image/apng"
      maxBytes={MAX_BYTES.image}
      instructions="Drop one animated PNG. Duplicate frames are merged and unchanged pixels are not re-encoded — lossless, so pixels never change."
      renderResult={(files, { clear }) => <CompressRunner files={files} clear={clear} />}
    />
  );
}
