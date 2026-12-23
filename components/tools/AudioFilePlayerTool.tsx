"use client";

/** Play an audio file with a waveform, A/B marks and speed control. */

import { useEffect, useMemo, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { FileDropShell } from "@/components/tools/shells/FileDropShell";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { fmtBytes } from "@/lib/tools-kit/format";
import { MAX_BYTES } from "@/lib/tools-kit/types";

export default function AudioFilePlayerTool() {
  return (
    <FileDropShell
      accept="audio/*,.wav,.mp3,.m4a,.aac,.ogg,.opus,.flac"
      maxBytes={MAX_BYTES.audio}
      maxFiles={1}
      instructions="拖一段音频进来就有波形、任意点跳转、A/B 循环和变速。练听、校对、找咔哒声都用得上，文件不出本机。"
      renderResult={(files, { clear }) => <Player file={files[0]} clear={clear} />}
    />
  );
}

function Player({ file, clear }: { file: File; clear: () => void }) {
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const peaksRef = useRef<{ min: number[]; max: number[] }>({ min: [], max: [] });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [duration, setDuration] = useState(0);
  const [position, setPosition] = useState(0);
  const [rate, setRate] = useState("1");
  const [pointA, setPointA] = useState<number | null>(null);
  const [pointB, setPointB] = useState<number | null>(null);
  const [looping, setLooping] = useState(false);

  const url = useMemo(() => URL.createObjectURL(file), [file]);
  useEffect(() => () => URL.revokeObjectURL(url), [url]);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const context = new AudioContext();
        const buffer = await context.decodeAudioData(await file.arrayBuffer());
        await context.close();
        if (cancelled) return;
        setDuration(buffer.duration);
        const data = buffer.getChannelData(0);
        const columns = 900;
        const step = Math.max(1, Math.floor(data.length / columns));
        const min: number[] = [];
        const max: number[] = [];
        for (let column = 0; column < columns; column += 1) {
          const from = column * step;
          const to = Math.min(data.length, from + step);
          let low = 0;
          let high = 0;
          for (let at = from; at < to; at += 1) {
            const value = data[at];
            if (value < low) low = value;
            if (value > high) high = value;
          }
          min.push(low);
          max.push(high);
        }
        peaksRef.current = { min, max };
        paint(canvasRef.current, peaksRef.current, 0, pointA, pointB);
        setLoading(false);
      } catch {
        if (!cancelled) {
          setError("这个浏览器解不开这段音频（编码不常见）。换成 WAV / MP3 / M4A 再试。");
          setLoading(false);
        }
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [file, pointA, pointB]);

  useEffect(() => {
    const audio = audioRef.current;
    if (!audio) return;
    const onTime = () => {
      setPosition(audio.currentTime);
      paint(canvasRef.current, peaksRef.current, audio.duration ? audio.currentTime / audio.duration : 0, pointA, pointB);
      if (!looping) return;
      const end = pointB ?? audio.duration;
      if (end && audio.currentTime >= end) audio.currentTime = pointA ?? 0;
    };
    audio.addEventListener("timeupdate", onTime);
    return () => audio.removeEventListener("timeupdate", onTime);
  }, [looping, pointA, pointB]);

  const seek = (event: React.MouseEvent<HTMLCanvasElement>) => {
    const audio = audioRef.current;
    const canvas = canvasRef.current;
    if (!audio || !canvas || !duration) return;
    const rect = canvas.getBoundingClientRect();
    const ratio = Math.min(1, Math.max(0, (event.clientX - rect.left) / rect.width));
    audio.currentTime = ratio * duration;
    setPosition(audio.currentTime);
  };

  const mark = (which: "a" | "b") => {
    if (which === "a") setPointA(position);
    else setPointB(position);
  };

  return (
    <div className="space-y-4">
      <p className="text-sm text-muted-foreground">
        {file.name} · {fmtBytes(file.size)} · {duration ? formatTime(duration) : "—"}
      </p>
      {error ? <p className="text-sm text-destructive">{error}</p> : null}

      <canvas
        ref={canvasRef}
        onClick={seek}
        className="h-28 w-full cursor-crosshair rounded-lg border bg-muted/30"
        aria-label="波形，点击跳转"
      />

      {loading ? <p className="text-xs text-muted-foreground">正在解码波形…</p> : null}

      <audio
        ref={audioRef}
        src={url}
        controls
        className="w-full"
        preload="metadata"
        onPlay={(event) => {
          event.currentTarget.playbackRate = Number(rate) || 1;
        }}
      />

      <div className="grid gap-4 sm:grid-cols-4">
        <div className="space-y-2">
          <Label htmlFor="rate">倍速</Label>
          <Input
            id="rate"
            value={rate}
            onChange={(event) => {
              setRate(event.target.value);
              if (audioRef.current) audioRef.current.playbackRate = Number(event.target.value) || 1;
            }}
            inputMode="decimal"
          />
        </div>
        <div className="space-y-2">
          <Label>A 点 / B 点</Label>
          <div className="flex gap-2">
            <Button size="sm" variant="outline" onClick={() => mark("a")}>
              A {pointA === null ? "—" : formatTime(pointA)}
            </Button>
            <Button size="sm" variant="outline" onClick={() => mark("b")}>
              B {pointB === null ? "—" : formatTime(pointB)}
            </Button>
          </div>
        </div>
        <div className="space-y-2">
          <Label>循环</Label>
          <Button size="sm" variant={looping ? "default" : "outline"} onClick={() => setLooping((value) => !value)}>
            {looping ? "循环中" : "只播一次"}
          </Button>
        </div>
        <div className="space-y-2">
          <Label>位置</Label>
          <div className="text-sm tabular-nums">
            {formatTime(position)} / {formatTime(duration)}
          </div>
        </div>
      </div>

      <p className="text-xs text-muted-foreground">
        波形按整段取峰值包络，A/B 之间就是循环区间。变速用的是播放器的重采样，音高会跟着变。
      </p>

      <button type="button" className="text-sm underline" onClick={clear}>
        换一个文件
      </button>
    </div>
  );
}

function paint(canvas: HTMLCanvasElement | null, peaks: { min: number[]; max: number[] }, progress: number, a: number | null, b: number | null): void {
  if (!canvas) return;
  const width = canvas.clientWidth || 900;
  const height = canvas.clientHeight || 112;
  canvas.width = width * 2;
  canvas.height = height * 2;
  const ctx = canvas.getContext("2d");
  if (!ctx) return;
  ctx.scale(2, 2);
  ctx.clearRect(0, 0, width, height);
  const columns = peaks.max.length;
  if (!columns) return;
  const middle = height / 2;
  ctx.fillStyle = "rgba(110, 231, 183, 0.9)";
  for (let column = 0; column < columns; column += 1) {
    const x = Math.floor((column / columns) * width);
    const top = middle - peaks.max[column] * middle;
    const bottom = middle - peaks.min[column] * middle;
    ctx.fillRect(x, top, 1, Math.max(1, bottom - top));
  }
  if (a !== null || b !== null) {
    ctx.fillStyle = "rgba(59, 130, 246, 0.18)";
    const left = (a ?? 0) * width;
    const right = (b ?? 1) * width;
    ctx.fillRect(left, 0, Math.max(1, right - left), height);
  }
  ctx.fillStyle = "rgba(239, 68, 68, 0.9)";
  ctx.fillRect(progress * width, 0, 1.5, height);
}

function formatTime(seconds: number): string {
  if (!Number.isFinite(seconds)) return "—";
  const total = Math.max(0, seconds);
  const minutes = Math.floor(total / 60);
  const rest = total % 60;
  return `${minutes}:${rest.toFixed(1).padStart(4, "0")}`;
}
