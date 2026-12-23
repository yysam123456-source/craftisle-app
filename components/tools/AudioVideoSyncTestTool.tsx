"use client";

/** Compare a clip's sound against its picture and report the offset. */

import { useMemo, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { FileDropShell } from "@/components/tools/shells/FileDropShell";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { audioEnvelope, findLag, frameBrightness, resample, type SyncResult } from "@/lib/tools-kit/av-sync";
import { MAX_BYTES } from "@/lib/tools-kit/types";

export default function AudioVideoSyncTestTool() {
  return (
    <FileDropShell
      accept="video/*,.mp4,.webm,.mov,.m4v"
      maxBytes={MAX_BYTES.audio}
      maxFiles={1}
      instructions="把一段有拍手声、关门声或硬切的素材放进来，比较声音与画面的瞬态，报出偏移多少毫秒。只读像素和解码后的音频，不上传。"
      renderResult={(files, { clear }) => <Sync file={files[0]} clear={clear} />}
    />
  );
}

const STEP_MS = 40;

function Sync({ file, clear }: { file: File; clear: () => void }) {
  const [windowSeconds, setWindowSeconds] = useState("20");
  const [busy, setBusy] = useState(false);
  const [step, setStep] = useState("");
  const [result, setResult] = useState<SyncResult | null>(null);
  const [error, setError] = useState<string | null>(null);
  const curveRef = useRef<HTMLCanvasElement | null>(null);

  const notes = useMemo(() => {
    if (!result) return [];
    const lines: string[] = [];
    const lag = result.lagMs;
    lines.push(`画面比声音${lag >= 0 ? "晚" : "早"} ${Math.abs(lag)} 毫秒。`);
    if (Math.abs(lag) < STEP_MS) lines.push("在一帧级别上算同步。");
    else if (Math.abs(lag) <= 100) lines.push("属于肉眼能察觉的边缘，口型对不上时优先修这一段。");
    else lines.push("这个量级已经会影响观感：把音频往前或往后推这么多毫秒即可。");
    if (result.score < 0.25) lines.push("相关度偏低，素材里可能没有足够明显的瞬态，结论只能参考。");
    return lines;
  }, [result]);

  const run = async () => {
    setBusy(true);
    setError(null);
    setResult(null);
    setStep("");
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

      setStep("解码音轨…");
      const audioContext = new AudioContext();
      let samples: Float32Array | null = null;
      let sampleRate = 48000;
      try {
        const buffer = await audioContext.decodeAudioData(await file.arrayBuffer());
        samples = buffer.getChannelData(0);
        sampleRate = buffer.sampleRate;
      } catch {
        throw new Error("这个浏览器解不出这段素材的音轨（编码不常见）。换 MP4/AAC 或 WebM/Opus 再试。");
      } finally {
        void audioContext.close();
      }
      if (!samples) throw new Error("音轨为空。");

      const windowMs = Math.min((Number(windowSeconds) || 20) * 1000, (video.duration || 20) * 1000);
      const audio = resample(audioEnvelope(samples, sampleRate, STEP_MS), Math.round(windowMs / STEP_MS));

      setStep("抽帧测亮度…");
      const width = 160;
      const height = Math.max(2, Math.round(width * ((video.videoHeight || 9) / (video.videoWidth || 16))));
      const canvas = document.createElement("canvas");
      canvas.width = width;
      canvas.height = height;
      const ctx = canvas.getContext("2d", { willReadFrequently: true });
      if (!ctx) throw new Error("画布不可用。");
      const count = Math.round(windowMs / STEP_MS);
      const brightness: number[] = [];
      for (let index = 0; index < count; index += 1) {
        const time = (index * STEP_MS) / 1000;
        await new Promise<void>((resolve) => {
          const done = () => {
            video.removeEventListener("seeked", done);
            resolve();
          };
          video.addEventListener("seeked", done);
          video.currentTime = Math.min(time, Math.max(0, (video.duration || 0) - 0.03));
          window.setTimeout(done, 1200);
        });
        ctx.drawImage(video, 0, 0, width, height);
        brightness.push(frameBrightness(ctx.getImageData(0, 0, width, height).data));
      }

      const sync = findLag(audio, brightness, STEP_MS, 400);
      setResult(sync);
      paintCurve(sync, curveRef.current);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "处理失败。");
    } finally {
      URL.revokeObjectURL(url);
      setStep("");
      setBusy(false);
    }
  };

  return (
    <div className="space-y-4">
      <p className="text-sm text-muted-foreground">{file.name}</p>
      <div className="grid gap-4 sm:grid-cols-[10rem_auto] sm:items-end">
        <div className="space-y-2">
          <Label htmlFor="window">分析前几秒</Label>
          <Input id="window" value={windowSeconds} onChange={(event) => setWindowSeconds(event.target.value)} inputMode="numeric" />
        </div>
        <Button onClick={run} disabled={busy}>
          {busy ? step || "处理中…" : "开始比对"}
        </Button>
      </div>
      {error ? <p className="text-sm text-destructive">{error}</p> : null}

      {result ? (
        <div className="space-y-4">
          <div className="grid gap-3 sm:grid-cols-3">
            <Box label="偏移" value={`${result.lagMs > 0 ? "+" : ""}${result.lagMs} ms`} />
            <Box label="相关度" value={result.score.toFixed(2)} />
            <Box label="每格" value={`${STEP_MS} ms`} />
          </div>
          <ul className="list-disc space-y-1 pl-5 text-sm">
            {notes.map((line) => (
              <li key={line}>{line}</li>
            ))}
          </ul>
          <div className="rounded-lg border p-2">
            <div className="mb-1 text-xs text-muted-foreground">相关度曲线（左右=前后偏移）</div>
            <canvas ref={curveRef} className="w-full" aria-label="相关度曲线" />
          </div>
        </div>
      ) : null}

      <button type="button" className="text-sm underline" onClick={clear}>
        换一段素材
      </button>
    </div>
  );
}

function Box({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-lg border p-3">
      <div className="text-xs text-muted-foreground">{label}</div>
      <div className="text-xl font-semibold tabular-nums">{value}</div>
    </div>
  );
}

function paintCurve(sync: SyncResult, canvas: HTMLCanvasElement | null): void {
  if (!canvas) return;
  const width = 480;
  const height = 140;
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  if (!ctx) return;
  ctx.fillStyle = "#0b0f14";
  ctx.fillRect(0, 0, width, height);
  const points = sync.curve;
  if (points.length < 2) return;
  const minLag = points[0].lagMs;
  const maxLag = points[points.length - 1].lagMs;
  const span = Math.max(1, maxLag - minLag);
  const maxScore = Math.max(...points.map((point) => point.score), 0.0001);
  ctx.strokeStyle = "rgba(255,255,255,0.15)";
  ctx.beginPath();
  ctx.moveTo(width / 2, 0);
  ctx.lineTo(width / 2, height);
  ctx.stroke();
  ctx.strokeStyle = "#6ee7b7";
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  points.forEach((point, index) => {
    const x = ((point.lagMs - minLag) / span) * width;
    const y = height - (point.score / maxScore) * (height - 8) - 4;
    if (index === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  });
  ctx.stroke();
}
