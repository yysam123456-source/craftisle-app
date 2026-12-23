"use client";

/** Mosaic a video: still frame to PNG, whole clip re-recorded through a canvas. */

import { useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { FileDropShell } from "@/components/tools/shells/FileDropShell";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { downloadBlob } from "@/lib/tools-kit/download";
import { pixelateRgba } from "@/lib/tools-kit/video-scope";
import { MAX_BYTES } from "@/lib/tools-kit/types";

function pickMime(): string {
  const candidates = ["video/webm;codecs=vp9", "video/webm;codecs=vp8", "video/webm"];
  for (const mime of candidates) {
    if (typeof MediaRecorder !== "undefined" && MediaRecorder.isTypeSupported(mime)) return mime;
  }
  return "video/webm";
}

export default function VideoPixelationTool() {
  return (
    <FileDropShell
      accept="video/*,.mp4,.webm,.mov,.m4v"
      maxBytes={MAX_BYTES.audio}
      maxFiles={1}
      instructions="把画面打成马赛克：先看一帧效果，满意后整段重录成 WebM。用于打码路人的脸、遮住车牌或屏幕上的账号。"
      renderResult={(files, { clear }) => <Pixelator file={files[0]} clear={clear} />}
    />
  );
}

function Pixelator({ file, clear }: { file: File; clear: () => void }) {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [block, setBlock] = useState("16");
  const [width, setWidth] = useState("640");
  const [busy, setBusy] = useState(false);
  const [progress, setProgress] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<{ blob: Blob; url: string; name: string } | null>(null);
  const [still, setStill] = useState<string | null>(null);

  const drawFrame = (): HTMLCanvasElement | null => {
    const video = videoRef.current;
    const canvas = canvasRef.current;
    if (!video || !canvas || !video.videoWidth) return null;
    const targetWidth = Math.max(160, Math.min(1280, Number(width) || 640));
    const scale = targetWidth / video.videoWidth;
    const w = Math.round(video.videoWidth * scale);
    const h = Math.round(video.videoHeight * scale);
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext("2d");
    if (!ctx) return null;
    ctx.drawImage(video, 0, 0, w, h);
    const image = ctx.getImageData(0, 0, w, h);
    const processed = pixelateRgba(image, Number(block) || 16);
    ctx.putImageData(new ImageData(processed.data, w, h), 0, 0);
    return canvas;
  };

  const grabStill = () => {
    const canvas = drawFrame();
    if (!canvas) return;
    setStill(canvas.toDataURL("image/png"));
  };

  const recordAll = async () => {
    const video = videoRef.current;
    const canvas = canvasRef.current;
    if (!video || !canvas || !video.videoWidth) return;
    setBusy(true);
    setError(null);
    setProgress(0);
    setResult(null);
    try {
      const stream = canvas.captureStream(30);
      const anyVideo = video as HTMLVideoElement & { captureStream?: () => MediaStream };
      if (anyVideo.captureStream) {
        try {
          for (const track of anyVideo.captureStream().getAudioTracks()) stream.addTrack(track);
        } catch {
          // Audio capture is not available everywhere; the recording then has no sound.
        }
      }
      const mime = pickMime();
      const recorder = new MediaRecorder(stream, { mimeType: mime, videoBitsPerSecond: 4_000_000 });
      const chunks: Blob[] = [];
      recorder.ondataavailable = (event) => {
        if (event.data.size) chunks.push(event.data);
      };
      const stopped = new Promise<void>((resolve) => {
        recorder.onstop = () => resolve();
      });

      video.currentTime = 0;
      await video.play();
      recorder.start(250);

      const loop = () => {
        if (video.ended || video.paused) return;
        drawFrame();
        setProgress(video.duration ? video.currentTime / video.duration : 0);
        requestAnimationFrame(loop);
      };
      requestAnimationFrame(loop);

      await new Promise<void>((resolve) => {
        video.onended = () => resolve();
      });
      recorder.stop();
      await stopped;
      video.pause();
      const blob = new Blob(chunks, { type: mime });
      setResult({ blob, url: URL.createObjectURL(blob), name: `${file.name.replace(/\.[^.]+$/, "")}-mosaic.webm` });
      setProgress(1);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "录制失败。");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-4">
      <p className="text-sm text-muted-foreground">{file.name}</p>
      {/* eslint-disable-next-line jsx-a11y/media-has-caption */}
      <video ref={videoRef} src={URL.createObjectURL(file)} controls muted playsInline className="w-full rounded-lg border bg-black" />

      <div className="grid gap-4 sm:grid-cols-3">
        <div className="space-y-2">
          <Label htmlFor="block">马赛克块大小（px）</Label>
          <Input id="block" value={block} onChange={(event) => setBlock(event.target.value)} inputMode="numeric" />
        </div>
        <div className="space-y-2">
          <Label htmlFor="width">输出宽度（px）</Label>
          <Input id="width" value={width} onChange={(event) => setWidth(event.target.value)} inputMode="numeric" />
        </div>
        <div className="flex items-end gap-2">
          <Button variant="outline" onClick={grabStill}>
            截一帧看效果
          </Button>
          <Button onClick={recordAll} disabled={busy}>
            {busy ? `录制中 ${(progress * 100).toFixed(0)}%` : "整段重录"}
          </Button>
        </div>
      </div>

      {still ? (
        <div className="space-y-2">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={still} alt="马赛克预览" className="w-full rounded-lg border" />
          <Button
            size="sm"
            variant="outline"
            onClick={() => {
              const link = document.createElement("a");
              link.href = still;
              link.download = `${file.name.replace(/\.[^.]+$/, "")}-mosaic.png`;
              link.click();
            }}
          >
            下载这一帧
          </Button>
        </div>
      ) : null}

      <canvas ref={canvasRef} className="hidden" />

      {error ? <p className="text-sm text-destructive">{error}</p> : null}

      {result ? (
        <div className="space-y-2 rounded-lg border p-3">
          <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
            <span>{busy ? "处理中" : "完成"} · WebM / VP9</span>
            <Button size="sm" onClick={() => downloadBlob(result.blob, result.name)}>
              下载 {(result.blob.size / 1024 / 1024).toFixed(1)} MB
            </Button>
          </div>
          <video src={result.url} controls className="w-full rounded" />
          <p className="text-xs text-muted-foreground">
            重录是实时进行的，时长等于原片时长，所以不要在后台切走标签页。浏览器只能编码 WebM/VP9，需要 MP4 就用剪辑软件转一道。
          </p>
        </div>
      ) : null}

      <button type="button" className="text-sm underline" onClick={clear}>
        换一个视频
      </button>
    </div>
  );
}
