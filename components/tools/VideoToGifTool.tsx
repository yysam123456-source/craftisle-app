"use client";

/**
 * Video → GIF.
 *
 * A GIF is a hard format: 256 colours per frame, no audio, and size grows with
 * width × height × frames. So the tool is deliberately narrow — pick a window of
 * a few seconds, a handful of frames per second and a small width, and the result
 * is something you can actually paste into a chat.
 *
 * Frames are grabbed by seeking a <video> element and drawing it to a canvas;
 * the encoding is the same zero-dependency GIF89a writer the image-frame GIF tool
 * uses (lib/gif-encoder), so nothing is uploaded and no wasm bundle is fetched.
 */

import { useCallback, useEffect, useRef, useState } from "react";
import { FileDropShell } from "@/components/tools/shells/FileDropShell";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { downloadBlob } from "@/lib/tools-kit/download";
import { fmtBytes } from "@/lib/tools-kit/format";
import { encodeGIF } from "@/lib/gif-encoder";

/** Local read limit: the file never leaves the tab, but a 2 GB video is not a GIF source. */
const MAX_VIDEO_BYTES = 500 * 1024 * 1024;
const MAX_FRAMES = 90;

function seekTo(video: HTMLVideoElement, time: number): Promise<void> {
  return new Promise((resolve, reject) => {
    const done = () => {
      video.removeEventListener("seeked", done);
      video.removeEventListener("error", failed);
      resolve();
    };
    const failed = () => {
      video.removeEventListener("seeked", done);
      video.removeEventListener("error", failed);
      reject(new Error("This video could not be seeked — the browser may not decode its codec."));
    };
    video.addEventListener("seeked", done, { once: true });
    video.addEventListener("error", failed, { once: true });
    video.currentTime = time;
  });
}

export default function VideoToGifTool() {
  return (
    <FileDropShell
      accept="video/*"
      maxBytes={MAX_VIDEO_BYTES}
      maxFiles={1}
      instructions="Turn a few seconds of video into a GIF, on this device. Pick a start point, a short window and a small width — a GIF that fills a screen also fills a mailbox."
      renderResult={(files, { clear }) => <Converter file={files[0]} clear={clear} />}
    />
  );
}

function Converter({ file, clear }: { file: File; clear: () => void }) {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const [url, setUrl] = useState<string | null>(null);
  const [duration, setDuration] = useState(0);
  const [start, setStart] = useState(0);
  const [span, setSpan] = useState(3);
  const [fps, setFps] = useState(12);
  const [width, setWidth] = useState(320);
  const [busy, setBusy] = useState(false);
  const [progress, setProgress] = useState("");
  const [gif, setGif] = useState<{ url: string; blob: Blob; frames: number; w: number; h: number } | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const objectUrl = URL.createObjectURL(file);
    setUrl(objectUrl);
    return () => URL.revokeObjectURL(objectUrl);
  }, [file]);

  const onLoaded = useCallback(() => {
    const video = videoRef.current;
    if (!video) return;
    setDuration(Number.isFinite(video.duration) ? video.duration : 0);
    // Default window: the shortest of 3 s and the whole clip.
    setSpan((current) => Math.max(1, Math.min(current, video.duration || current)));
  }, []);

  async function run() {
    const video = videoRef.current;
    if (!video || !url) return;
    setBusy(true);
    setError(null);
    setGif(null);

    try {
      video.pause();
      const total = Math.max(0.5, Math.min(span, Math.max(0.5, duration - start)));
      const wanted = Math.max(2, Math.min(MAX_FRAMES, Math.round(total * fps)));
      const step = total / wanted;
      const height = Math.round((width * (video.videoHeight || 9)) / (video.videoWidth || 16));

      const canvas = document.createElement("canvas");
      canvas.width = width;
      canvas.height = Math.max(2, height);
      const context = canvas.getContext("2d", { willReadFrequently: true });
      if (!context) throw new Error("This browser has no usable 2D canvas.");

      const frames: ImageData[] = [];
      for (let index = 0; index < wanted; index += 1) {
        setProgress(`Grabbing frame ${index + 1} of ${wanted}…`);
        await seekTo(video, Math.min(duration - 0.02, start + index * step));
        context.drawImage(video, 0, 0, canvas.width, canvas.height);
        frames.push(context.getImageData(0, 0, canvas.width, canvas.height));
      }

      setProgress(`Encoding ${frames.length} frames…`);
      const blob = await encodeGIF(frames, canvas.width, canvas.height, {
        delay: Math.max(2, Math.round(100 / fps)),
        repeat: 0,
        onProgress: (pct) => setProgress(`Encoding ${Math.round(pct)}%…`),
      });

      setGif((previous) => {
        if (previous) URL.revokeObjectURL(previous.url);
        return { url: URL.createObjectURL(blob), blob, frames: frames.length, w: canvas.width, h: canvas.height };
      });
      canvas.width = 0;
      canvas.height = 0;
    } catch (cause) {
      setError((cause as Error).message);
    } finally {
      setBusy(false);
      setProgress("");
    }
  }

  const estimated = Math.round(Math.max(2, Math.min(MAX_FRAMES, span * fps)));

  return (
    <div className="space-y-4">
      {/* The video is the decoder; it is never shown larger than a thumbnail. */}
      <video
        ref={videoRef}
        src={url ?? undefined}
        onLoadedMetadata={onLoaded}
        muted
        playsInline
        preload="metadata"
        className="max-h-48 rounded-md border border-input"
      />

      <div className="flex flex-wrap items-end gap-3">
        <div className="flex flex-col gap-1 text-sm">
          <Label htmlFor="start">Start (s)</Label>
          <input
            id="start"
            type="number"
            min={0}
            max={Math.max(0, Math.floor(duration))}
            step={0.1}
            value={start}
            onChange={(event) => setStart(Math.max(0, Number(event.target.value) || 0))}
            className="w-24 rounded-md border border-input bg-background px-2 py-1 text-sm"
          />
        </div>
        <div className="flex flex-col gap-1 text-sm">
          <Label htmlFor="window">Length (s)</Label>
          <input
            id="window"
            type="number"
            min={0.5}
            max={10}
            step={0.5}
            value={span}
            onChange={(event) => setSpan(Math.max(0.5, Math.min(10, Number(event.target.value) || 1)))}
            className="w-24 rounded-md border border-input bg-background px-2 py-1 text-sm"
          />
        </div>
        <div className="flex flex-col gap-1 text-sm">
          <Label htmlFor="fps">Frames per second</Label>
          <select
            id="fps"
            value={fps}
            onChange={(event) => setFps(Number(event.target.value))}
            className="rounded-md border border-input bg-background px-2 py-1 text-sm"
          >
            <option value={8}>8 — small and choppy</option>
            <option value={12}>12 — normal</option>
            <option value={16}>16 — smoother, bigger</option>
          </select>
        </div>
        <div className="flex flex-col gap-1 text-sm">
          <Label htmlFor="width">Width</Label>
          <select
            id="width"
            value={width}
            onChange={(event) => setWidth(Number(event.target.value))}
            className="rounded-md border border-input bg-background px-2 py-1 text-sm"
          >
            <option value={240}>240 px — chat sticker</option>
            <option value={320}>320 px — messages</option>
            <option value={480}>480 px — posts</option>
          </select>
        </div>
        <Button onClick={run} disabled={busy || !duration}>
          {busy ? progress || "Working…" : "Make the GIF"}
        </Button>
        <Button variant="ghost" onClick={clear}>
          Choose another video
        </Button>
      </div>

      <p className="text-xs text-muted-foreground">
        {duration > 0 ? `${duration.toFixed(1)} s long · ` : ""}
        {estimated} frames of {width} px. A GIF holds 256 colours, so gradients band — keep it short.
      </p>

      {error && (
        <p role="alert" className="text-sm text-destructive">
          {error}
        </p>
      )}

      {gif && (
        <div className="space-y-3">
          <p className="text-sm">
            {gif.frames} frames · {gif.w}×{gif.h} · {fmtBytes(gif.blob.size)}
          </p>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={gif.url}
            alt="Your GIF"
            className="max-h-64 rounded-md border border-input"
          />
          <Button size="sm" onClick={() => downloadBlob(gif.blob, `${file.name.replace(/\.\w+$/, "")}.gif`)}>
            Download GIF
          </Button>
        </div>
      )}
    </div>
  );
}
