"use client";

/**
 * Shared runner for the five animated-WebP tools (B3 T12).
 *
 * Lives in a subdirectory so `audit:pages` (which only lists
 * components/tools/*.tsx) does not read it as an unregistered tool component —
 * the same reason components/tools/IDPhoto/ exists.
 *
 * The 7 MB notice is not decoration: the first conversion really does fetch the
 * ffmpeg WebAssembly core. It is stated before the run, with progress, and a
 * failure always offers the engine-free alternatives.
 */

import { useCallback, useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { downloadBlob } from "@/lib/tools-kit/download";
import { fmtBytes } from "@/lib/tools-kit/format";
import { ANIM_LIMITS, convertAnimated, engineNotice, type AnimFrom, type AnimTo } from "@/lib/tools-kit/anim-ffmpeg";

export interface AnimFfmpegRunnerProps {
  files: File[];
  clear: () => void;
  from: AnimFrom;
  to: AnimTo;
  /** Show the frames-per-second control (frames → webp only). */
  showFps?: boolean;
  /** Suggestion shown when the engine fails. */
  fallbackHint?: string;
}

export function AnimFfmpegRunner({
  files,
  clear,
  from,
  to,
  showFps = false,
  fallbackHint,
}: AnimFfmpegRunnerProps) {
  const [status, setStatus] = useState<"idle" | "running" | "done" | "error">("idle");
  const [progress, setProgress] = useState(0);
  const [message, setMessage] = useState<string | null>(null);
  const [result, setResult] = useState<{ blob: Blob; filename: string } | null>(null);
  const [fps, setFps] = useState(10);
  const urlRef = useRef<string | null>(null);

  const revoke = useCallback(() => {
    if (urlRef.current) {
      URL.revokeObjectURL(urlRef.current);
      urlRef.current = null;
    }
  }, []);

  useEffect(() => revoke, [revoke]);

  const run = useCallback(async () => {
    if (files.length === 0) return;
    setStatus("running");
    setProgress(0);
    setMessage(null);
    setResult(null);
    revoke();

    const outcome = await convertAnimated({
      files,
      from,
      to,
      fps: showFps ? fps : undefined,
      loop: 0,
      onProgress: (pct) => setProgress(pct),
    });

    if (!outcome.ok) {
      setStatus("error");
      setMessage(outcome.issues[0].message);
      return;
    }
    setResult({ blob: outcome.value.blob, filename: outcome.value.filename });
    setStatus("done");
  }, [files, fps, from, revoke, showFps, to]);

  return (
    <div className="space-y-4" aria-live="polite">
      <p className="rounded-md border border-dashed px-3 py-2 text-sm text-muted-foreground">
        {engineNotice()}
      </p>

      {showFps && (
        <div className="flex flex-wrap items-end gap-4">
          <div className="space-y-1.5">
            <label htmlFor="anim-fps" className="block text-sm font-medium">
              Frames per second · {fps}
            </label>
            <input
              id="anim-fps"
              type="range"
              min={1}
              max={30}
              value={fps}
              onChange={(event) => {
                const next = Number(event.target.value);
                setFps(next);
              }}
              className="w-56"
            />
          </div>
          <p className="text-xs text-muted-foreground">
            {files.length} frame(s) at {fps} fps = {(files.length / fps).toFixed(2)} s. Maximum{" "}
            {ANIM_LIMITS.maxFrames} frames.
          </p>
        </div>
      )}

      <div className="flex flex-wrap items-center gap-2">
        <Button type="button" onClick={() => void run()} disabled={status === "running"}>
          {status === "running" ? `Converting… ${progress}%` : "Convert"}
        </Button>
        {result && (
          <Button type="button" onClick={() => downloadBlob(result.blob, result.filename)}>
            Download {result.filename}
          </Button>
        )}
        <Button type="button" variant="ghost" onClick={clear} disabled={status === "running"}>
          Start over
        </Button>
      </div>

      {status === "running" && (
        <div className="h-2 w-full overflow-hidden rounded-full bg-muted">
          <div className="h-full rounded-full bg-primary transition-[width]" style={{ width: `${progress}%` }} />
        </div>
      )}

      {message && (
        <div className="space-y-1 rounded-md border border-amber-300 bg-amber-50 px-3 py-2 text-sm text-amber-900 dark:border-amber-800 dark:bg-amber-950/40 dark:text-amber-200">
          <p>{message}</p>
          {fallbackHint && <p>{fallbackHint}</p>}
        </div>
      )}

      {result && (
        <p className="text-sm text-muted-foreground">
          Output: {result.filename} · {fmtBytes(result.blob.size)}. The file was produced on this device —
          download it to keep it.
        </p>
      )}
    </div>
  );
}
