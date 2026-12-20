"use client";

/**
 * CaptureShell — the shared skeleton for permission-gated capture tools
 * (screen recorder, webcam test, and the camera/microphone diagnostics that
 * follow). Implements the state machine from the architecture doc §3.3:
 *
 *   idle ──(click Start)──▶ requesting ──ok──▶ live ──(Stop)──▶ done
 *                                 │
 *                                 ├─ NotAllowed     → denied     (explain + retry)
 *                                 ├─ NotFound       → nodevice   (explain + retry)
 *                                 └─ NotSupported   → unsupported(explain)
 *
 * Two hard rules enforced here so no tool can forget them:
 *   1. The permission prompt is never triggered on mount — only after a click.
 *   2. Every track is stopped on Stop *and* on unmount (no camera light left on).
 */

import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import { Video, VideoOff, ShieldCheck, RefreshCw } from "lucide-react";
import { Button } from "@/components/ui/button";

export type CaptureStatus =
  | "idle"
  | "requesting"
  | "live"
  | "done"
  | "denied"
  | "nodevice"
  | "unsupported"
  | "failed";

export interface CaptureShellProps {
  /** Why the permission is needed — shown before the browser prompt. */
  purpose: string;
  /** Where the data goes. Always: nowhere, it stays in the tab. */
  privacyNote: string;
  startLabel?: string;
  stopLabel?: string;
  /** Requests the stream. Only ever called from a user gesture. */
  requestStream: () => Promise<MediaStream>;
  /** Preview area rendered while live (video element, meter, …). */
  renderPreview?: (stream: MediaStream) => ReactNode;
  /** Controls rendered while live (device pickers, recorder buttons, …). */
  renderControls?: (ctx: { stream: MediaStream; restart: () => void }) => ReactNode;
  /** Called once a stream is granted (attach a recorder here). */
  onStreamStart?: (stream: MediaStream) => void;
  /** Called after the stream has been released. */
  onStreamStop?: () => void;
  /** Extra sentence telling the user how to re-enable the permission. */
  retryHint?: string;
}

/** Map a getUserMedia/getDisplayMedia rejection onto a state + sentence. */
function classifyError(error: unknown): { status: CaptureStatus; message: string } {
  const name =
    typeof error === "object" && error !== null && "name" in error
      ? String((error as { name?: unknown }).name ?? "")
      : "";
  if (name === "NotAllowedError" || name === "PermissionDeniedError" || name === "SecurityError") {
    return {
      status: "denied",
      message:
        "Permission was blocked. The browser did not share the device, so nothing was captured.",
    };
  }
  if (name === "NotFoundError" || name === "DevicesNotFoundError" || name === "OverconstrainedError") {
    return {
      status: "nodevice",
      message: "No matching device was found. Plug one in or pick a different source and try again.",
    };
  }
  if (name === "NotSupportedError" || name === "TypeError") {
    return {
      status: "unsupported",
      message:
        "This browser does not support the capture API this tool needs. Try a recent Chrome, Edge, Firefox or Safari.",
    };
  }
  const detail = error instanceof Error && error.message ? ` (${error.message})` : "";
  return {
    status: "failed",
    message: `The device could not be opened${detail}. Close other apps that may be using it and retry.`,
  };
}

export function CaptureShell({
  purpose,
  privacyNote,
  startLabel = "Start",
  stopLabel = "Stop",
  requestStream,
  renderPreview,
  renderControls,
  onStreamStart,
  onStreamStop,
  retryHint,
}: CaptureShellProps) {
  const [status, setStatus] = useState<CaptureStatus>("idle");
  const [message, setMessage] = useState<string | null>(null);
  const [stream, setStream] = useState<MediaStream | null>(null);
  const streamRef = useRef<MediaStream | null>(null);

  /** Release every track. Safe to call when there is nothing to release. */
  const release = useCallback(() => {
    const current = streamRef.current;
    if (!current) return;
    for (const track of current.getTracks()) {
      try {
        track.stop();
      } catch {
        // A track that is already ended throws on some browsers — ignore.
      }
    }
    streamRef.current = null;
    setStream(null);
    onStreamStop?.();
  }, [onStreamStop]);

  const start = useCallback(async () => {
    setStatus("requesting");
    setMessage(null);
    try {
      const next = await requestStream();
      streamRef.current = next;
      setStream(next);
      setStatus("live");
      onStreamStart?.(next);
    } catch (error) {
      const { status: nextStatus, message: nextMessage } = classifyError(error);
      setStatus(nextStatus);
      setMessage(nextMessage);
    }
  }, [requestStream, onStreamStart]);

  const stop = useCallback(() => {
    release();
    setStatus("done");
    setMessage(null);
  }, [release]);

  const restart = useCallback(() => {
    release();
    void start();
  }, [release, start]);

  // Hard rule: never leave the device open after the tool unmounts.
  useEffect(() => release, [release]);

  const isLive = status === "live" && stream !== null;
  const canRetry = status === "denied" || status === "nodevice" || status === "unsupported" || status === "failed";

  return (
    <div className="space-y-5">
      {/* ── Explanation shown before any permission request ─────────────── */}
      <div className="rounded-xl border border-dashed bg-muted/20 p-4 text-sm">
        <p className="flex items-start gap-2 text-foreground">
          <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
          <span>
            <strong className="font-semibold">Before you start:</strong> {purpose}
          </span>
        </p>
        <p className="mt-2 text-muted-foreground">{privacyNote}</p>
      </div>

      {/* ── Primary action ──────────────────────────────────────────────── */}
      <div className="flex flex-wrap items-center gap-2">
        {isLive ? (
          <Button type="button" variant="destructive" onClick={stop}>
            <VideoOff className="mr-1 h-3.5 w-3.5" /> {stopLabel}
          </Button>
        ) : (
          <Button type="button" onClick={() => void start()} disabled={status === "requesting"}>
            <Video className="mr-1 h-3.5 w-3.5" />
            {status === "requesting" ? "Waiting for permission…" : canRetry ? "Try again" : startLabel}
          </Button>
        )}
        {isLive && (
          <Button type="button" variant="ghost" onClick={restart}>
            <RefreshCw className="mr-1 h-3.5 w-3.5" /> Switch source
          </Button>
        )}
      </div>

      {/* ── Status / error area (never blank) ───────────────────────────── */}
      <div aria-live="polite" className="space-y-2">
        {message ? (
          <div className="rounded-md border border-amber-300 bg-amber-50 px-3 py-2 text-sm text-amber-900 dark:border-amber-800 dark:bg-amber-950/40 dark:text-amber-200">
            <p>{message}</p>
            {(status === "denied" || status === "nodevice" || status === "unsupported") && (
              <p className="mt-1">
                {retryHint ??
                  "Click the padlock in the address bar, set the permission to Allow, then press Try again."}
              </p>
            )}
          </div>
        ) : null}
        {status === "idle" && (
          <p className="text-sm text-muted-foreground">
            Nothing is captured until you press {startLabel}.
          </p>
        )}
        {status === "done" && (
          <p className="text-sm text-muted-foreground">
            Stopped and released. The device is free to use by other apps again.
          </p>
        )}
      </div>

      {/* ── Live preview + tool controls ────────────────────────────────── */}
      {isLive && stream && (
        <div className="space-y-4">
          {renderControls ? renderControls({ stream, restart }) : null}
          <div className="overflow-hidden rounded-xl border bg-black">
            {renderPreview ? renderPreview(stream) : null}
          </div>
        </div>
      )}
    </div>
  );
}
