"use client";

/** Stamp text onto every frame and record the result. */

import { useEffect, useMemo, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { FileDropShell } from "@/components/tools/shells/FileDropShell";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { downloadBlob } from "@/lib/tools-kit/download";
import { drawWatermark, extensionForMime, startCanvasRecording, type Recording, type WatermarkOptions } from "@/lib/tools-kit/overlay";
import { MAX_BYTES } from "@/lib/tools-kit/types";

const POSITIONS: WatermarkOptions["position"][] = ["top-left", "top-right", "bottom-left", "bottom-right", "center"];
const LABELS: Record<string, string> = { "top-left": "左上", "top-right": "右上", "bottom-left": "左下", "bottom-right": "右下", center: "居中" };

export default function VideoWatermarkTool() {
  return (
    <FileDropShell
      accept="video/*,.mp4,.webm,.mov,.m4v"
      maxBytes={MAX_BYTES.audio}
      maxFiles={1}
      instructions="把一行字做成水印压到画面上，录成 WebM。位置、透明度、字号都能调，先看静帧再决定录整条。"
      renderResult={(files, { clear }) => <Stamper file={files[0]} clear={clear} />}
    />
  );
}

function Stamper({ file, clear }: { file: File; clear: () => void }) {
  const [text, setText] = useState("@yourhandle");
  const [position, setPosition] = useState<NonNullable<WatermarkOptions["position"]>>("bottom-right");
  const [opacity, setOpacity] = useState("70");
  const [size, setSize] = useState("0");
  const [busy, setBusy] = useState(false);
  const [progress, setProgress] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [still, setStill] = useState<string | null>(null);
  const [movie, setMovie] = useState<string | null>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const recordingRef = useRef<Recording | null>(null);

  const url = useMemo(() => URL.createObjectURL(file), [file]);
  useEffect(() => () => URL.revokeObjectURL(url), [url]);

  const options = (width: number): WatermarkOptions => ({
    fontSize: Number(size) > 0 ? Number(size) : Math.max(14, Math.round(width * 0.032)),
    opacity: Math.max(0.05, Math.min(1, (Number(opacity) || 70) / 100)),
    position,
  });

  const preview = () => {
    const video = videoRef.current;
    const canvas = canvasRef.current;
    if (!video || !canvas) return;
    canvas.width = video.videoWidth || 640;
    canvas.height = video.videoHeight || 360;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
    if (text.trim()) drawWatermark(ctx, text.trim(), canvas.width, canvas.height, options(canvas.width));
    canvas.toBlob((blob) => {
      if (blob) setStill(URL.createObjectURL(blob));
    }, "image/png");
  };

  const record = async () => {
    const video = videoRef.current;
    const canvas = canvasRef.current;
    if (!video || !canvas) return;
    setBusy(true);
    setError(null);
    setProgress(0);
    try {
      if (!video.videoWidth) {
        await new Promise<void>((resolve) => {
          video.onloadedmetadata = () => resolve();
        });
      }
      canvas.width = video.videoWidth;
      canvas.height = video.videoHeight;
      const ctx = canvas.getContext("2d");
      if (!ctx) throw new Error("画布不可用。");
      const mark = options(canvas.width);
      const recording = startCanvasRecording(canvas, video, { fps: 30, videoBitsPerSecond: 8_000_000 });
      recordingRef.current = recording;
      let raf = 0;
      const draw = () => {
        ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
        if (text.trim()) drawWatermark(ctx, text.trim(), canvas.width, canvas.height, mark);
        setProgress(video.duration ? video.currentTime / video.duration : 0);
        if (!video.ended) raf = requestAnimationFrame(draw);
      };
      video.currentTime = 0;
      await video.play();
      raf = requestAnimationFrame(draw);
      await new Promise<void>((resolve) => {
        const done = () => {
          video.removeEventListener("ended", done);
          resolve();
        };
        video.addEventListener("ended", done);
        window.setTimeout(done, Math.max(5000, (video.duration || 0) * 1000 + 8000));
      });
      cancelAnimationFrame(raf);
      const blob = await recording.stop();
      recordingRef.current = null;
      setMovie(URL.createObjectURL(blob));
      setProgress(1);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "录制失败。");
      await recordingRef.current?.stop().catch(() => undefined);
      recordingRef.current = null;
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-4">
      <p className="text-sm text-muted-foreground">{file.name}</p>
      {error ? <p className="text-sm text-destructive">{error}</p> : null}

      <video ref={videoRef} src={url} className="w-full rounded-lg border" controls playsInline crossOrigin="anonymous" />
      <canvas ref={canvasRef} className="hidden" />

      <div className="grid gap-4 sm:grid-cols-2">
        <div className="space-y-2">
          <Label htmlFor="mark">水印文字</Label>
          <Input id="mark" value={text} onChange={(event) => setText(event.target.value)} />
        </div>
        <div className="space-y-2">
          <Label htmlFor="pos">位置</Label>
          <select
            id="pos"
            value={position}
            onChange={(event) => setPosition(event.target.value as NonNullable<WatermarkOptions["position"]>)}
            className="h-9 w-full rounded-md border bg-background px-2 text-sm"
          >
            {POSITIONS.map((value) => (
              <option key={value} value={value}>
                {LABELS[value ?? "bottom-right"]}
              </option>
            ))}
          </select>
        </div>
        <div className="space-y-2">
          <Label htmlFor="opacity">透明度（%）</Label>
          <Input id="opacity" value={opacity} onChange={(event) => setOpacity(event.target.value)} inputMode="numeric" />
        </div>
        <div className="space-y-2">
          <Label htmlFor="fontsize">字号（0=按画面自动）</Label>
          <Input id="fontsize" value={size} onChange={(event) => setSize(event.target.value)} inputMode="numeric" />
        </div>
      </div>

      <div className="flex flex-wrap gap-2">
        <Button variant="outline" onClick={preview} disabled={busy}>
          看静帧
        </Button>
        <Button onClick={record} disabled={busy || !text.trim()}>
          {busy ? `录制中 ${Math.round(progress * 100)}%` : "压水印并录音"}
        </Button>
      </div>

      {busy ? (
        <div className="h-2 w-full overflow-hidden rounded-full bg-muted">
          <div className="h-full bg-primary transition-all" style={{ width: `${Math.round(progress * 100)}%` }} />
        </div>
      ) : null}

      {still ? (
        <figure className="space-y-2">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={still} alt="静帧预览" className="w-full rounded-lg border" />
          <figcaption className="text-xs text-muted-foreground">当前帧加水印的效果，位置和透明度就是录制时会用的值。</figcaption>
        </figure>
      ) : null}

      {movie ? (
        <div className="space-y-2">
          <video src={movie} controls className="w-full rounded-lg border" />
          <Button
            variant="outline"
            onClick={async () => {
              const blob = await (await fetch(movie)).blob();
              downloadBlob(blob, `${file.name.replace(/\.[^.]+$/, "")}-watermarked.${extensionForMime(blob.type)}`);
            }}
          >
            下载成片
          </Button>
          <p className="text-xs text-muted-foreground">录制按实时速度走，水印位置在整条里保持不动。</p>
        </div>
      ) : null}

      <button type="button" className="text-sm underline" onClick={clear}>
        换一个视频
      </button>
    </div>
  );
}
