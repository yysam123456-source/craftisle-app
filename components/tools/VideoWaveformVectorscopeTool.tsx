"use client";

/** Luma waveform and vectorscope, sampled from real frames of a clip. */

import { useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { FileDropShell } from "@/components/tools/shells/FileDropShell";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { analyzeRgba, type ScopeResult } from "@/lib/tools-kit/video-scope";
import { MAX_BYTES } from "@/lib/tools-kit/types";

export default function VideoWaveformVectorscopeTool() {
  return (
    <FileDropShell
      accept="video/*,.mp4,.webm,.mov,.m4v"
      maxBytes={MAX_BYTES.audio}
      maxFiles={1}
      instructions="抽若干帧算出亮度波形与色度矢量图：看曝光是否过曝、黑位是否抬灰、白平衡偏在哪边。全程在本机读像素。"
      renderResult={(files, { clear }) => <Scopes file={files[0]} clear={clear} />}
    />
  );
}

function Scopes({ file, clear }: { file: File; clear: () => void }) {
  const [frames, setFrames] = useState("6");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [scope, setScope] = useState<ScopeResult | null>(null);
  const waveRef = useRef<HTMLCanvasElement | null>(null);
  const vectorRef = useRef<HTMLCanvasElement | null>(null);

  const analyze = async () => {
    setBusy(true);
    setError(null);
    setScope(null);
    const url = URL.createObjectURL(file);
    const video = document.createElement("video");
    video.preload = "auto";
    video.muted = true;
    video.src = url;
    try {
      await new Promise<void>((resolve, reject) => {
        video.onloadedmetadata = () => resolve();
        video.onerror = () => reject(new Error("浏览器无法解码这个视频。"));
        window.setTimeout(() => reject(new Error("读取元数据超时。")), 15000);
      });
      const count = Math.max(1, Math.min(24, Number(frames) || 6));
      const width = 320;
      const height = Math.round(width * ((video.videoHeight || 9) / (video.videoWidth || 16)));
      const canvas = document.createElement("canvas");
      canvas.width = width;
      canvas.height = height;
      const ctx = canvas.getContext("2d", { willReadFrequently: true });
      if (!ctx) throw new Error("画布不可用。");

      // Average the scopes over the sampled frames so one bright frame does not dominate.
      let merged: ScopeResult | null = null;
      for (let index = 0; index < count; index += 1) {
        const time = ((video.duration || 0) * (index + 0.5)) / count;
        await new Promise<void>((resolve) => {
          const done = () => {
            video.removeEventListener("seeked", done);
            resolve();
          };
          video.addEventListener("seeked", done);
          video.currentTime = Math.min(time, Math.max(0, (video.duration || 0) - 0.05));
          window.setTimeout(done, 3000);
        });
        ctx.drawImage(video, 0, 0, width, height);
        const result = analyzeRgba(ctx.getImageData(0, 0, width, height), { columns: 128, sample: 2 });
        if (!merged) merged = result;
        else {
          for (let bin = 0; bin < merged.waveform.histogram.length; bin += 1) merged.waveform.histogram[bin] += result.waveform.histogram[bin];
          for (let cell = 0; cell < merged.vectorscope.grid.length; cell += 1) merged.vectorscope.grid[cell] += result.vectorscope.grid[cell];
          merged.luma.min = Math.min(merged.luma.min, result.luma.min);
          merged.luma.max = Math.max(merged.luma.max, result.luma.max);
          merged.luma.average = (merged.luma.average + result.luma.average) / 2;
          merged.luma.clipping = (merged.luma.clipping + result.luma.clipping) / 2;
          merged.chroma.saturationAverage = (merged.chroma.saturationAverage + result.chroma.saturationAverage) / 2;
        }
      }
      if (!merged) throw new Error("没有抽到任何帧。");
      setScope(merged);
      paint(merged, waveRef.current, vectorRef.current);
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
      <div className="grid gap-4 sm:grid-cols-[10rem_auto] sm:items-end">
        <div className="space-y-2">
          <Label htmlFor="frames">抽帧数（1–24）</Label>
          <Input id="frames" value={frames} onChange={(event) => setFrames(event.target.value)} inputMode="numeric" />
        </div>
        <Button onClick={analyze} disabled={busy}>
          {busy ? "正在测帧…" : "测量"}
        </Button>
      </div>
      {error ? <p className="text-sm text-destructive">{error}</p> : null}

      {scope ? (
        <div className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="rounded-lg border p-2">
              <div className="mb-1 text-xs text-muted-foreground">亮度波形（横轴画面、纵轴亮度）</div>
              <canvas ref={waveRef} className="w-full" aria-label="亮度波形" />
            </div>
            <div className="rounded-lg border p-2">
              <div className="mb-1 text-xs text-muted-foreground">色度矢量（中心=无彩，越远越饱和）</div>
              <canvas ref={vectorRef} className="w-full" aria-label="色度矢量图" />
            </div>
          </div>
          <div className="grid gap-3 text-sm sm:grid-cols-4">
            <Stat label="亮度最低" value={scope.luma.min.toFixed(0)} />
            <Stat label="亮度最高" value={scope.luma.max.toFixed(0)} />
            <Stat label="平均亮度" value={scope.luma.average.toFixed(1)} />
            <Stat label="削波比例" value={`${(scope.luma.clipping * 100).toFixed(2)}%`} />
          </div>
          <p className="text-xs text-muted-foreground">
            经验值：平均亮度落在 90–130 之间通常是正常曝光；削波比例超过 1% 说明高光已经在丢细节；矢量图里所有点挤在中心说明画面几乎没有色彩。
          </p>
        </div>
      ) : null}

      <button type="button" className="text-sm underline" onClick={clear}>
        换一个视频
      </button>
    </div>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-lg border p-3">
      <div className="text-xs text-muted-foreground">{label}</div>
      <div className="text-xl font-semibold tabular-nums">{value}</div>
    </div>
  );
}

function paint(scope: ScopeResult, waveCanvas: HTMLCanvasElement | null, vectorCanvas: HTMLCanvasElement | null): void {
  if (waveCanvas) {
    const width = 512;
    const height = 256;
    waveCanvas.width = width;
    waveCanvas.height = height;
    const ctx = waveCanvas.getContext("2d");
    if (ctx) {
      ctx.fillStyle = "#05070a";
      ctx.fillRect(0, 0, width, height);
      const columns = scope.waveform.columns;
      let peak = 1;
      for (const value of scope.waveform.histogram) if (value > peak) peak = value;
      for (let column = 0; column < columns; column += 1) {
        const x = Math.floor((column / columns) * width);
        for (let bin = 0; bin < 256; bin += 1) {
          const count = scope.waveform.histogram[column * 256 + bin];
          if (!count) continue;
          const alpha = Math.min(1, Math.pow(count / peak, 0.45));
          const y = height - 1 - Math.floor((bin / 255) * (height - 1));
          ctx.fillStyle = `rgba(120, 255, 190, ${alpha})`;
          ctx.fillRect(x, y, Math.ceil(width / columns), 1);
        }
      }
      ctx.strokeStyle = "rgba(255,255,255,0.18)";
      for (const level of [0.25, 0.5, 0.75]) {
        const y = height - 1 - Math.floor(level * (height - 1));
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(width, y);
        ctx.stroke();
      }
    }
  }

  if (vectorCanvas) {
    const size = 256;
    vectorCanvas.width = size;
    vectorCanvas.height = size;
    const ctx = vectorCanvas.getContext("2d");
    if (ctx) {
      ctx.fillStyle = "#05070a";
      ctx.fillRect(0, 0, size, size);
      ctx.strokeStyle = "rgba(255,255,255,0.2)";
      ctx.beginPath();
      ctx.arc(size / 2, size / 2, size / 2 - 6, 0, Math.PI * 2);
      ctx.stroke();
      let peak = 1;
      for (const value of scope.vectorscope.grid) if (value > peak) peak = value;
      const cells = scope.vectorscope.size;
      let maxUv = 0;
      for (let index = 0; index < scope.vectorscope.grid.length; index += 1) {
        const count = scope.vectorscope.grid[index];
        if (!count) continue;
        const ux = (index % cells) / (cells - 1);
        const vy = Math.floor(index / cells) / (cells - 1);
        const alpha = Math.min(1, Math.pow(count / peak, 0.45));
        const x = ux * size;
        const y = (1 - vy) * size;
        const hue = Math.atan2(vy - 0.5, ux - 0.5) * (180 / Math.PI) + 180;
        ctx.fillStyle = `hsla(${hue.toFixed(0)}, 85%, 65%, ${alpha})`;
        ctx.fillRect(x, y, size / cells + 1, size / cells + 1);
        maxUv = Math.max(maxUv, Math.hypot(ux - 0.5, vy - 0.5));
      }
      void maxUv;
    }
  }
}
