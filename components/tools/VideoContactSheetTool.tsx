"use client";

/** Sample frames evenly across a video and lay them out as one labelled PNG grid. */

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { FileDropShell } from "@/components/tools/shells/FileDropShell";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { downloadBlob } from "@/lib/tools-kit/download";
import { MAX_BYTES } from "@/lib/tools-kit/types";

export default function VideoContactSheetTool() {
  return (
    <FileDropShell
      accept="video/*,.mp4,.webm,.mov,.m4v,.ogv"
      maxBytes={MAX_BYTES.audio}
      maxFiles={1}
      instructions="均匀抽取若干帧，拼成一张带时间码的缩略图总览。用于给客户看进度、给素材库做封面，或检查片头片尾。"
      renderResult={(files, { clear }) => <Sheet file={files[0]} clear={clear} />}
    />
  );
}

function Sheet({ file, clear }: { file: File; clear: () => void }) {
  const [count, setCount] = useState("12");
  const [columns, setColumns] = useState("4");
  const [tileWidth, setTileWidth] = useState("480");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<{ blob: Blob; url: string; duration: number } | null>(null);

  const build = async () => {
    setBusy(true);
    setError(null);
    const url = URL.createObjectURL(file);
    const video = document.createElement("video");
    video.preload = "auto";
    video.muted = true;
    video.src = url;
    try {
      await once(video, "loadedmetadata", 15000);
      const duration = video.duration;
      if (!Number.isFinite(duration) || duration <= 0) throw new Error("读不到视频时长，可能是容器不受支持。");

      const frames = Math.max(1, Math.min(60, Number(count) || 12));
      const cols = Math.max(1, Math.min(8, Number(columns) || 4));
      const width = Math.max(120, Math.min(960, Number(tileWidth) || 480));
      const ratio = video.videoHeight && video.videoWidth ? video.videoHeight / video.videoWidth : 9 / 16;
      const height = Math.round(width * ratio);
      const caption = 26;
      const gap = 12;
      const rows = Math.ceil(frames / cols);

      const canvas = document.createElement("canvas");
      canvas.width = cols * width + (cols + 1) * gap;
      canvas.height = rows * (height + caption) + (rows + 1) * gap;
      const ctx = canvas.getContext("2d");
      if (!ctx) throw new Error("画布不可用。");
      ctx.fillStyle = "#0b0f14";
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      ctx.font = "600 14px ui-sans-serif, system-ui, sans-serif";
      ctx.textBaseline = "middle";

      for (let index = 0; index < frames; index += 1) {
        const time = (duration * (index + 0.5)) / frames;
        await seek(video, time);
        const x = gap + (index % cols) * (width + gap);
        const y = gap + Math.floor(index / cols) * (height + caption + gap);
        ctx.drawImage(video, x, y, width, height);
        ctx.fillStyle = "rgba(255,255,255,0.9)";
        ctx.fillText(`${formatClock(time)}`, x + 2, y + height + caption / 2);
      }

      const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/png"));
      if (!blob) throw new Error("导出 PNG 失败。");
      setResult({ blob, url: URL.createObjectURL(blob), duration });
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "处理失败。");
    } finally {
      URL.revokeObjectURL(url);
      setBusy(false);
    }
  };

  return (
    <div className="space-y-4">
      <p className="text-sm text-muted-foreground">{file.name}</p>
      <div className="grid gap-4 sm:grid-cols-3">
        <div className="space-y-2">
          <Label htmlFor="count">帧数（1–60）</Label>
          <Input id="count" value={count} onChange={(event) => setCount(event.target.value)} inputMode="numeric" />
        </div>
        <div className="space-y-2">
          <Label htmlFor="cols">每行几张（1–8）</Label>
          <Input id="cols" value={columns} onChange={(event) => setColumns(event.target.value)} inputMode="numeric" />
        </div>
        <div className="space-y-2">
          <Label htmlFor="tile">单张宽度（px）</Label>
          <Input id="tile" value={tileWidth} onChange={(event) => setTileWidth(event.target.value)} inputMode="numeric" />
        </div>
      </div>
      <div className="flex gap-2">
        <Button onClick={build} disabled={busy}>
          {busy ? "正在抽帧…" : "生成总览图"}
        </Button>
        {result ? (
          <Button variant="outline" onClick={() => downloadBlob(result.blob, `${file.name.replace(/\.[^.]+$/, "")}-contact-sheet.png`)}>
            下载 PNG
          </Button>
        ) : null}
      </div>
      {error ? <p className="text-sm text-destructive">{error}</p> : null}
      {result ? (
        <div className="space-y-2">
          <p className="text-xs text-muted-foreground">时长 {formatClock(result.duration)} · 抽帧是在本机逐帧 seek，文件不会上传。</p>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={result.url} alt="视频缩略图总览" className="w-full rounded-lg border" />
        </div>
      ) : null}
      <button type="button" className="text-sm underline" onClick={clear}>
        换一个视频
      </button>
    </div>
  );
}

function once(target: HTMLVideoElement, event: string, timeout: number): Promise<void> {
  return new Promise((resolve, reject) => {
    const timer = window.setTimeout(() => {
      cleanup();
      reject(new Error("读取视频元数据超时。"));
    }, timeout);
    const cleanup = () => {
      window.clearTimeout(timer);
      target.removeEventListener(event, onDone);
      target.removeEventListener("error", onError);
    };
    const onDone = () => {
      cleanup();
      resolve();
    };
    const onError = () => {
      cleanup();
      reject(new Error("浏览器无法解码这个视频。"));
    };
    target.addEventListener(event, onDone, { once: true });
    target.addEventListener("error", onError, { once: true });
  });
}

function seek(video: HTMLVideoElement, time: number): Promise<void> {
  return new Promise((resolve) => {
    const done = () => {
      video.removeEventListener("seeked", done);
      resolve();
    };
    video.addEventListener("seeked", done);
    video.currentTime = Math.min(time, Math.max(0, (video.duration || 0) - 0.05));
    // Some browsers do not fire seeked for a no-op seek; the timer keeps the loop moving.
    window.setTimeout(done, 3000);
  });
}

function formatClock(seconds: number): string {
  const total = Math.max(0, seconds);
  const minutes = Math.floor(total / 60);
  const rest = total - minutes * 60;
  return `${String(minutes).padStart(2, "0")}:${rest.toFixed(2).padStart(5, "0")}`;
}
