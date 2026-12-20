"use client";

/**
 * Camera — take a photo or a short clip from the webcam.
 *
 * CaptureShell owns the permission state machine (explain first, retry on
 * denial, stop every track on unmount); this file only owns the shutter and the
 * recorder. MediaRecorder's container is whatever the browser offers — WebM in
 * Chrome and Firefox, MP4 in Safari.
 */

import { useCallback, useEffect, useRef, useState } from "react";
import { CaptureShell } from "@/components/tools/shells/CaptureShell";
import { Button } from "@/components/ui/button";
import { downloadBlob } from "@/lib/tools-kit/download";
import { fmtBytes } from "@/lib/tools-kit/format";
import { encodeBitmap, bitmapFromCanvas, createCanvas } from "@/lib/tools-kit/image-canvas";
import {
  extensionForMime,
  formatElapsed,
  pickRecorderMimeType,
  requestCameraStream,
} from "@/lib/tools-kit/media-capture";

type PhotoFormat = "image/png" | "image/jpeg";

function VideoFeed({
  stream,
  videoRef,
}: {
  stream: MediaStream;
  videoRef: React.RefObject<HTMLVideoElement>;
}) {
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
  }, [stream, videoRef]);

  return (
    <video
      ref={videoRef}
      muted
      playsInline
      autoPlay
      className="h-auto w-full"
      aria-label="Live camera preview"
    />
  );
}

function CameraControls({
  stream,
  videoRef,
}: {
  stream: MediaStream;
  videoRef: React.RefObject<HTMLVideoElement>;
}) {
  const [format, setFormat] = useState<PhotoFormat>("image/png");
  const [note, setNote] = useState<string | null>(null);
  const [recording, setRecording] = useState(false);
  const [elapsed, setElapsed] = useState(0);
  const recorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const mimeType = pickRecorderMimeType();
  const canRecord = typeof MediaRecorder !== "undefined" && Boolean(mimeType);

  const stopTimer = useCallback(() => {
    if (timerRef.current !== null) {
      clearInterval(timerRef.current);
      timerRef.current = null;
    }
  }, []);

  useEffect(() => stopTimer, [stopTimer]);

  const takePhoto = useCallback(async () => {
    const video = videoRef.current;
    if (!video || !video.videoWidth) {
      setNote("The camera has not produced a frame yet — wait a moment and try again.");
      return;
    }
    const canvas = createCanvas(video.videoWidth, video.videoHeight);
    const ctx = canvas.getContext("2d");
    if (!ctx) {
      setNote("This browser did not provide a 2D canvas context.");
      return;
    }
    ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
    const bitmap = bitmapFromCanvas(canvas);
    if (!bitmap.ok) {
      setNote(bitmap.issues[0].message);
      return;
    }
    const encoded = await encodeBitmap(bitmap.value, format, 0.92);
    if (!encoded.ok) {
      setNote(encoded.issues[0].message);
      return;
    }
    const extension = format === "image/png" ? "png" : "jpg";
    downloadBlob(encoded.value, `camera-${Date.now()}.${extension}`);
    setNote(`Saved a ${canvas.width} × ${canvas.height} ${extension.toUpperCase()} (${fmtBytes(encoded.value.size)}).`);
  }, [format, videoRef]);

  const stopRecording = useCallback(() => {
    const recorder = recorderRef.current;
    if (recorder && recorder.state !== "inactive") recorder.stop();
    stopTimer();
    setRecording(false);
  }, [stopTimer]);

  const startRecording = useCallback(() => {
    if (!canRecord) {
      setNote("This browser has no MediaRecorder, so recording is not available here.");
      return;
    }
    const recorder = new MediaRecorder(stream, { mimeType });
    chunksRef.current = [];
    recorder.ondataavailable = (event) => {
      if (event.data.size > 0) chunksRef.current.push(event.data);
    };
    recorder.onstop = () => {
      const blob = new Blob(chunksRef.current, { type: mimeType });
      const extension = extensionForMime(mimeType);
      downloadBlob(blob, `camera-clip.${extension}`);
      setNote(`Saved a clip as ${extension.toUpperCase()} (${fmtBytes(blob.size)}).`);
    };
    recorder.start(1000);
    recorderRef.current = recorder;
    setRecording(true);
    setElapsed(0);
    stopTimer();
    timerRef.current = setInterval(() => setElapsed((value) => value + 1), 1000);
  }, [canRecord, mimeType, stopTimer, stream]);

  useEffect(
    () => () => {
      stopTimer();
      const recorder = recorderRef.current;
      if (recorder && recorder.state !== "inactive") recorder.stop();
    },
    [stopTimer]
  );

  return (
    <div className="space-y-3" aria-live="polite">
      <div className="flex flex-wrap items-end gap-3">
        <div className="space-y-1.5">
          <label htmlFor="camera-format" className="block text-sm font-medium">
            Photo format
          </label>
          <select
            id="camera-format"
            value={format}
            onChange={(event) => setFormat(event.target.value as PhotoFormat)}
            className="h-10 rounded-md border border-input bg-background px-3 text-sm"
          >
            <option value="image/png">PNG (lossless)</option>
            <option value="image/jpeg">JPEG (smaller)</option>
          </select>
        </div>
        <Button type="button" onClick={() => void takePhoto()}>
          Take photo
        </Button>
        {!recording ? (
          <Button type="button" variant="outline" onClick={startRecording} disabled={!canRecord}>
            Record clip
          </Button>
        ) : (
          <Button type="button" variant="destructive" onClick={stopRecording}>
            Stop recording · {formatElapsed(elapsed)}
          </Button>
        )}
      </div>

      {recording && elapsed >= 60 && (
        <p className="rounded-md border border-amber-300 bg-amber-50 px-3 py-2 text-sm text-amber-900 dark:border-amber-800 dark:bg-amber-950/40 dark:text-amber-200">
          You have been recording for over a minute. The clip is held in memory until you stop, so save it
          soon — a long recording can exhaust the tab.
        </p>
      )}

      {note && <p className="text-sm text-muted-foreground">{note}</p>}

      <p className="text-xs text-muted-foreground">
        Recording format: {canRecord ? mimeType || "browser default" : "not available in this browser"}. A
        clip has no audio unless the microphone track was granted.
      </p>
    </div>
  );
}

export default function CameraTool() {
  const videoRef = useRef<HTMLVideoElement | null>(null);

  const requestStream = useCallback(
    () => requestCameraStream({ withAudio: true, width: 1280, height: 720 }),
    []
  );

  return (
    <CaptureShell
      purpose="taking a photo or a short clip needs the camera, and recording a clip benefits from the microphone for sound."
      privacyNote="The preview and the files stay in this tab — nothing is uploaded, stored or sent anywhere. Pressing Stop and release frees the camera immediately."
      startLabel="Allow camera"
      stopLabel="Stop and release"
      requestStream={requestStream}
      renderPreview={(stream) => <VideoFeed stream={stream} videoRef={videoRef} />}
      renderControls={({ stream }) => <CameraControls stream={stream} videoRef={videoRef} />}
      retryHint="Click the padlock in the address bar, set Camera and Microphone to Allow, then press Try again. On macOS the browser also needs permission in System Settings → Privacy & Security."
    />
  );
}
