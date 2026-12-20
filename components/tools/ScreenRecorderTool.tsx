"use client";

/**
 * Screen Recorder — records a screen, window or tab with MediaRecorder.
 *
 * The permission prompt is only triggered by a click (CaptureShell enforces
 * that), the recording never leaves the tab, and every track is stopped when
 * you press Stop so the browser's sharing indicator goes away.
 */

import { useCallback, useEffect, useRef, useState } from "react";
import { CaptureShell } from "@/components/tools/shells/CaptureShell";
import { Button } from "@/components/ui/button";
import { downloadBlob } from "@/lib/tools-kit/download";
import { fmtBytes } from "@/lib/tools-kit/format";
import {
  canRecord,
  extensionForMime,
  formatElapsed,
  pickRecorderMimeType,
  requestDisplayStream,
} from "@/lib/tools-kit/media-capture";

/** Video element that mirrors a live MediaStream. */
function StreamPreview({ stream }: { stream: MediaStream }) {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  useEffect(() => {
    const video = videoRef.current;
    if (!video) return;
    video.srcObject = stream;
    const play = () => void video.play().catch(() => undefined);
    video.addEventListener("loadedmetadata", play);
    play();
    return () => {
      video.removeEventListener("loadedmetadata", play);
      if (video.srcObject === stream) video.srcObject = null;
    };
  }, [stream]);
  return (
    <video
      ref={videoRef}
      muted
      playsInline
      autoPlay
      className="h-auto w-full"
      aria-label="Live screen preview"
    />
  );
}

function RecorderControls({ stream }: { stream: MediaStream }) {
  const mimeType = pickRecorderMimeType();
  const [recording, setRecording] = useState(false);
  const [paused, setPaused] = useState(false);
  const [elapsed, setElapsed] = useState(0);
  const [size, setSize] = useState(0);
  const [blob, setBlob] = useState<Blob | null>(null);
  const [note, setNote] = useState<string | null>(null);

  const recorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);

  const stopTimer = useCallback(() => {
    if (timerRef.current !== null) {
      clearInterval(timerRef.current);
      timerRef.current = null;
    }
  }, []);

  const startRecording = useCallback(() => {
    if (!canRecord()) {
      setNote("This browser has no MediaRecorder, so recording is not possible here.");
      return;
    }
    setNote(null);
    setBlob(null);
    setElapsed(0);
    setSize(0);
    chunksRef.current = [];

    let recorder: MediaRecorder;
    try {
      recorder = mimeType ? new MediaRecorder(stream, { mimeType }) : new MediaRecorder(stream);
    } catch {
      setNote("The recorder could not start with this stream. Try a different screen source.");
      return;
    }

    recorder.ondataavailable = (event) => {
      if (event.data && event.data.size > 0) {
        chunksRef.current.push(event.data);
        setSize((previous) => previous + event.data.size);
      }
    };
    recorder.onstop = () => {
      const type = recorder.mimeType || mimeType || "video/webm";
      const recorded = new Blob(chunksRef.current, { type });
      setBlob(recorded);
      setRecording(false);
      setPaused(false);
      stopTimer();
    };

    recorder.start(1000);
    recorderRef.current = recorder;
    setRecording(true);
    stopTimer();
    timerRef.current = setInterval(() => setElapsed((value) => value + 1), 1000);
  }, [mimeType, stream, stopTimer]);

  const stopRecording = useCallback(() => {
    const recorder = recorderRef.current;
    if (recorder && recorder.state !== "inactive") recorder.stop();
    stopTimer();
  }, [stopTimer]);

  const togglePause = useCallback(() => {
    const recorder = recorderRef.current;
    if (!recorder) return;
    if (recorder.state === "recording") {
      recorder.pause();
      setPaused(true);
    } else if (recorder.state === "paused") {
      recorder.resume();
      setPaused(false);
    }
  }, []);

  // The stream can be released by CaptureShell (Stop button or unmount).
  useEffect(() => {
    if (stream.active) return;
    stopRecording();
  }, [stream, stopRecording]);

  useEffect(
    () => () => {
      stopTimer();
      const recorder = recorderRef.current;
      if (recorder && recorder.state !== "inactive") recorder.stop();
    },
    [stopTimer]
  );

  const extension = extensionForMime(mimeType || blob?.type || "video/webm");

  return (
    <div className="space-y-3" aria-live="polite">
      <div className="flex flex-wrap items-center gap-2">
        {!recording ? (
          <Button type="button" onClick={startRecording}>
            Start recording
          </Button>
        ) : (
          <Button type="button" variant="destructive" onClick={stopRecording}>
            Stop recording
          </Button>
        )}
        {recording && (
          <Button type="button" variant="outline" onClick={togglePause}>
            {paused ? "Resume" : "Pause"}
          </Button>
        )}
        {blob && (
          <Button
            type="button"
            onClick={() => downloadBlob(blob, `screen-recording.${extension}`)}
          >
            Download .{extension}
          </Button>
        )}
        <span className="text-sm text-muted-foreground">
          {recording ? `${paused ? "Paused" : "Recording"} · ${formatElapsed(elapsed)}` : "Idle"}
          {size > 0 ? ` · ${fmtBytes(size)}` : ""}
        </span>
      </div>

      {elapsed >= 300 && recording && (
        <p className="rounded-md border border-amber-300 bg-amber-50 px-3 py-2 text-sm text-amber-900 dark:border-amber-800 dark:bg-amber-950/40 dark:text-amber-200">
          You have been recording for five minutes. The clip is held in memory until you download it,
          so stop and save if you are recording a long session.
        </p>
      )}

      {note && (
        <p className="rounded-md border border-amber-300 bg-amber-50 px-3 py-2 text-sm text-amber-900 dark:border-amber-800 dark:bg-amber-950/40 dark:text-amber-200">
          {note}
        </p>
      )}

      {blob && (
        <p className="text-sm text-muted-foreground">
          Recorded {fmtBytes(blob.size)} as {extension.toUpperCase()}. The file has not been
          uploaded — download it to keep it.
        </p>
      )}
    </div>
  );
}

export default function ScreenRecorderTool() {
  return (
    <CaptureShell
      purpose="recording needs access to the screen, window or tab you pick. Your browser shows its own sharing picker — you choose the surface, and you can stop sharing from the browser bar at any time."
      privacyNote="The recording is assembled in this tab's memory and saved straight to your device. Nothing is uploaded, and no part of the screen is captured until you press Start."
      startLabel="Choose what to record"
      stopLabel="Stop and release"
      requestStream={requestDisplayStream}
      renderPreview={(stream) => <StreamPreview stream={stream} />}
      renderControls={({ stream }) => <RecorderControls stream={stream} />}
      retryHint="If the sharing picker was dismissed, press Try again. On macOS also check System Settings → Privacy & Security → Screen Recording for your browser."
    />
  );
}
