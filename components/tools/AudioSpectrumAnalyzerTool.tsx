"use client";

/**
 * Spectrum analyser for a file: one FFT block at a chosen position, drawn on a
 * log frequency axis with octave-band levels and a tuner-style peak readout.
 */

import { useEffect, useMemo, useRef, useState } from "react";
import { FileDropShell } from "@/components/tools/shells/FileDropShell";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useDecodedAudio } from "@/components/tools/audio/useDecodedAudio";
import { bandLevels, hzToNote, peakBin, refinePeakHz, spectrumOf, type Spectrum } from "@/lib/tools-kit/fft";
import { durationSeconds, formatDuration } from "@/lib/tools-kit/wav";
import { MAX_BYTES } from "@/lib/tools-kit/types";

const MIN_HZ = 20;
const MAX_HZ = 20000;
const MIN_DB = -96;
const MAX_DB = 0;

export default function AudioSpectrumAnalyzerTool() {
  return (
    <FileDropShell
      accept="audio/*,.mp3,.wav,.m4a,.aac,.ogg,.flac"
      maxBytes={MAX_BYTES.audio}
      maxFiles={1}
      instructions="看一个音频文件里到底有哪些频率：选一个位置取一块做 FFT，横轴对数频率、纵轴 dBFS，并给出主频、音名与倍频程能量。文件不出本机。"
      renderResult={(files, { clear }) => <Analyzer file={files[0]} clear={clear} />}
    />
  );
}

function Analyzer({ file, clear }: { file: File; clear: () => void }) {
  const { audio, loading, error } = useDecodedAudio(file);
  const [size, setSize] = useState("4096");
  const [position, setPosition] = useState("0.5");
  const [channel, setChannel] = useState("0");
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  const block = useMemo(() => {
    if (!audio) return null;
    const rate = audio.sampleRate;
    const fftSize = Number(size);
    const total = audio.channels[0].length;
    const start = Math.max(0, Math.min(total - 1, Math.round(Number(position) * Math.max(0, total - fftSize))));
    const index = Math.min(audio.channels.length - 1, Number(channel) || 0);
    return { samples: audio.channels[index].slice(start, start + fftSize), start, rate };
  }, [audio, size, position, channel]);

  const spectrum: Spectrum | null = useMemo(
    () => (block ? spectrumOf(block.samples, block.rate, Number(size)) : null),
    [block, size],
  );

  const peak = useMemo(() => {
    if (!spectrum) return null;
    const found = peakBin(spectrum);
    const hz = refinePeakHz(spectrum, found.bin);
    return { ...found, hz, note: hzToNote(hz) };
  }, [spectrum]);

  const bands = useMemo(() => (spectrum ? bandLevels(spectrum) : []), [spectrum]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || !spectrum) return;
    drawSpectrum(canvas, spectrum);
  }, [spectrum]);

  const seconds = audio ? durationSeconds(audio) : 0;

  return (
    <div className="space-y-4">
      <div className="text-sm text-muted-foreground">
        {file.name}
        {audio ? ` · ${formatDuration(seconds)} · ${audio.sampleRate} Hz · ${audio.channels.length} 声道` : " · 解码中"}
      </div>
      {loading ? <p className="text-sm">正在本机解码…</p> : null}
      {error ? <p className="text-sm text-destructive">{error}</p> : null}

      {audio ? (
        <div className="grid gap-4 sm:grid-cols-3">
          <div className="space-y-2">
            <Label>FFT 长度</Label>
            <Select value={size} onValueChange={setSize}>
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="1024">1024（约 {(audio.sampleRate / 1024).toFixed(1)} Hz/bin，时间分辨率高）</SelectItem>
                <SelectItem value="2048">2048（约 {(audio.sampleRate / 2048).toFixed(1)} Hz/bin）</SelectItem>
                <SelectItem value="4096">4096（约 {(audio.sampleRate / 4096).toFixed(1)} Hz/bin，默认）</SelectItem>
                <SelectItem value="8192">8192（约 {(audio.sampleRate / 8192).toFixed(1)} Hz/bin，低频更清楚）</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-2">
            <Label htmlFor="position">取块位置（占全长的比例）</Label>
            <Input id="position" value={position} onChange={(event) => setPosition(event.target.value)} inputMode="decimal" />
            <p className="text-xs text-muted-foreground tabular-nums">
              {block ? `${formatDuration(block.start / block.rate)} 开始` : ""}
            </p>
          </div>
          <div className="space-y-2">
            <Label>声道</Label>
            <Select value={channel} onValueChange={setChannel}>
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {audio.channels.map((_, index) => (
                  <SelectItem key={index} value={String(index)}>
                    {index === 0 ? "左 / 单" : index === 1 ? "右" : `声道 ${index + 1}`}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </div>
      ) : null}

      <div className="rounded-lg border p-2">
        <canvas ref={canvasRef} className="h-64 w-full" aria-label="频谱图：横轴对数频率，纵轴 dBFS" role="img" />
      </div>

      {peak && spectrum ? (
        <div className="grid gap-3 sm:grid-cols-3">
          <Metric label="主频" value={`${peak.hz.toFixed(1)} Hz`} hint={`bin ${peak.bin} · 分辨率 ${spectrum.binHz.toFixed(2)} Hz`} />
          <Metric label="最接近的音" value={`${peak.note.note}${peak.note.octave}`} hint={`${peak.note.cents >= 0 ? "+" : ""}${peak.note.cents} 音分`} />
          <Metric label="主频电平" value={`${peak.db.toFixed(1)} dBFS`} hint="0 dBFS = 满刻度正弦" />
        </div>
      ) : null}

      {bands.length > 0 ? (
        <div className="space-y-2">
          <h3 className="text-sm font-medium">倍频程能量</h3>
          <div className="grid grid-cols-5 gap-2 sm:grid-cols-10">
            {bands.map((item) => {
              const ratio = Math.max(0, Math.min(1, (item.db - MIN_DB) / (MAX_DB - MIN_DB)));
              return (
                <div key={item.band.label} className="space-y-1">
                  <div className="flex h-24 items-end rounded bg-muted">
                    <div className="w-full rounded bg-emerald-500/70" style={{ height: `${ratio * 100}%` }} />
                  </div>
                  <div className="text-center text-[10px] text-muted-foreground">{item.band.label}</div>
                  <div className="text-center text-[10px] tabular-nums">{item.db.toFixed(0)}</div>
                </div>
              );
            })}
          </div>
        </div>
      ) : null}

      <button type="button" className="text-sm underline" onClick={clear}>
        换一个文件
      </button>
    </div>
  );
}

function Metric({ label, value, hint }: { label: string; value: string; hint?: string }) {
  return (
    <div className="rounded-lg border p-3">
      <div className="text-xs text-muted-foreground">{label}</div>
      <div className="font-medium tabular-nums">{value}</div>
      {hint ? <div className="text-xs text-muted-foreground tabular-nums">{hint}</div> : null}
    </div>
  );
}

function drawSpectrum(canvas: HTMLCanvasElement, spectrum: Spectrum): void {
  const dpr = typeof window === "undefined" ? 1 : Math.min(2, window.devicePixelRatio || 1);
  const width = canvas.clientWidth || 640;
  const height = canvas.clientHeight || 256;
  canvas.width = Math.round(width * dpr);
  canvas.height = Math.round(height * dpr);
  const ctx = canvas.getContext("2d");
  if (!ctx) return;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.clearRect(0, 0, width, height);

  const xOf = (hz: number) => (Math.log10(Math.max(hz, MIN_HZ) / MIN_HZ) / Math.log10(MAX_HZ / MIN_HZ)) * width;
  const yOf = (db: number) => height - ((Math.max(MIN_DB, Math.min(MAX_DB, db)) - MIN_DB) / (MAX_DB - MIN_DB)) * height;

  ctx.strokeStyle = "rgba(120,120,120,0.25)";
  ctx.fillStyle = "rgba(120,120,120,0.9)";
  ctx.font = "10px system-ui, sans-serif";
  ctx.lineWidth = 1;
  for (const hz of [20, 50, 100, 200, 500, 1000, 2000, 5000, 10000, 20000]) {
    const x = xOf(hz);
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, height);
    ctx.stroke();
    ctx.fillText(hz >= 1000 ? `${hz / 1000}k` : String(hz), Math.min(width - 20, x + 2), height - 3);
  }
  for (const db of [0, -20, -40, -60, -80]) {
    const y = yOf(db);
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(width, y);
    ctx.stroke();
    ctx.fillText(`${db}`, 2, Math.max(10, y - 2));
  }

  ctx.strokeStyle = "rgb(16,185,129)";
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  let started = false;
  for (let bin = 1; bin < spectrum.db.length; bin += 1) {
    const hz = spectrum.frequencies[bin];
    if (hz < MIN_HZ) continue;
    if (hz > MAX_HZ) break;
    const x = xOf(hz);
    const y = yOf(spectrum.db[bin]);
    if (!started) {
      ctx.moveTo(x, y);
      started = true;
    } else {
      ctx.lineTo(x, y);
    }
  }
  ctx.stroke();
}
