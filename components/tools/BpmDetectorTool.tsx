"use client";

/** Tempo estimate from the onset envelope, with a tap-tempo cross-check. */

import { useEffect, useMemo, useRef, useState } from "react";
import { FileDropShell } from "@/components/tools/shells/FileDropShell";
import { Button } from "@/components/ui/button";
import { useDecodedAudio } from "@/components/tools/audio/useDecodedAudio";
import { beatSeconds, detectTempo } from "@/lib/tools-kit/tempo";
import { durationSeconds, formatDuration } from "@/lib/tools-kit/wav";
import { MAX_BYTES } from "@/lib/tools-kit/types";

export default function BpmDetectorTool() {
  return (
    <FileDropShell
      accept="audio/*,.mp3,.wav,.m4a,.aac,.ogg,.flac"
      maxBytes={MAX_BYTES.audio}
      maxFiles={1}
      instructions="估算一个音频的速度：先算起音包络，再在 40–240 BPM 的滞后范围里做自相关。适合节拍稳定的曲子；爵士和自由速度只能当参考。"
      renderResult={(files, { clear }) => <Detector file={files[0]} clear={clear} />}
    />
  );
}

function Detector({ file, clear }: { file: File; clear: () => void }) {
  const { audio, loading, error } = useDecodedAudio(file);
  const [taps, setTaps] = useState<number[]>([]);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  const result = useMemo(() => (audio ? detectTempo(audio) : null), [audio]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || !result) return;
    drawEnvelope(canvas, result.envelope);
  }, [result]);

  const tapBpm = useMemo(() => {
    if (taps.length < 2) return null;
    const recent = taps.slice(-9);
    const span = recent[recent.length - 1] - recent[0];
    const average = span / (recent.length - 1);
    return average > 0 ? 60_000 / average : null;
  }, [taps]);

  return (
    <div className="space-y-4">
      <p className="text-sm text-muted-foreground">
        {file.name}
        {audio ? ` · ${formatDuration(durationSeconds(audio))} · ${audio.sampleRate} Hz` : " · 解码中"}
      </p>
      {loading ? <p className="text-sm">正在本机解码并分析…</p> : null}
      {error ? <p className="text-sm text-destructive">{error}</p> : null}

      {result ? (
        result.bpm > 0 ? (
          <div className="grid gap-3 sm:grid-cols-3">
            <div className="rounded-lg border p-4">
              <div className="text-xs text-muted-foreground">估计速度</div>
              <div className="text-3xl font-semibold tabular-nums">{result.bpm.toFixed(1)} BPM</div>
              <div className="text-xs text-muted-foreground">一拍 {beatSeconds(result.bpm).toFixed(3)} 秒</div>
            </div>
            <div className="rounded-lg border p-4">
              <div className="text-xs text-muted-foreground">把握度</div>
              <div className="text-3xl font-semibold tabular-nums">{Math.round(result.confidence * 100)}%</div>
              <div className="text-xs text-muted-foreground">主峰与次峰的能量比</div>
            </div>
            <div className="rounded-lg border p-4">
              <div className="text-xs text-muted-foreground">备选</div>
              <ul className="mt-1 space-y-0.5 text-sm tabular-nums">
                {result.candidates.slice(0, 4).map((candidate) => (
                  <li key={`${candidate.bpm}-${candidate.score}`}>{candidate.bpm.toFixed(1)} BPM</li>
                ))}
              </ul>
            </div>
          </div>
        ) : (
          <p className="text-sm text-amber-600">没有检测到明显的节拍：可能是纯人声、环境声，或者声音太轻。可以试试点按手动测速。</p>
        )
      ) : null}

      {result ? (
        <div className="rounded-lg border p-2">
          <canvas ref={canvasRef} className="h-28 w-full" role="img" aria-label="起音包络" />
          <p className="px-1 text-xs text-muted-foreground">起音包络（每 {Math.round(result.hopSeconds * 1000)} 毫秒一帧），峰越密越快</p>
        </div>
      ) : null}

      <div className="rounded-lg border p-4 space-y-2">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="text-sm">手动测速：跟着音乐点按钮</span>
          <span className="font-mono text-lg tabular-nums">{tapBpm ? `${tapBpm.toFixed(1)} BPM` : "—"}</span>
        </div>
        <div className="flex gap-2">
          <Button onPointerDown={() => setTaps((prev) => [...prev.slice(-11), performance.now()])}>点我（Tap）</Button>
          <Button variant="ghost" onClick={() => setTaps([])}>
            清零
          </Button>
        </div>
        <p className="text-xs text-muted-foreground">取最近 9 次间隔的平均值，停手两秒以上会开始失真，重新点前先清零。</p>
      </div>

      <button type="button" className="text-sm underline" onClick={clear}>
        换一个文件
      </button>
    </div>
  );
}

function drawEnvelope(canvas: HTMLCanvasElement, envelope: Float32Array): void {
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  const width = canvas.clientWidth || 640;
  const height = canvas.clientHeight || 112;
  canvas.width = Math.round(width * dpr);
  canvas.height = Math.round(height * dpr);
  const ctx = canvas.getContext("2d");
  if (!ctx) return;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.clearRect(0, 0, width, height);
  if (envelope.length === 0) return;
  ctx.fillStyle = "rgb(16,185,129)";
  const step = Math.max(1, Math.floor(envelope.length / width));
  for (let x = 0; x < width; x += 1) {
    const start = x * step;
    let maximum = 0;
    for (let index = start; index < Math.min(envelope.length, start + step); index += 1) {
      maximum = Math.max(maximum, envelope[index]);
    }
    const barHeight = maximum * (height - 4);
    ctx.fillRect(x, height - barHeight, 1, barHeight);
  }
}
