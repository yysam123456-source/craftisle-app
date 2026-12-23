"use client";

/**
 * Microphone check: live level meter, peak hold, clipping counter and waveform
 * straight from getUserMedia. Nothing is uploaded and nothing is recorded.
 */

import { useCallback, useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { gainToDb } from "@/lib/tools-kit/audio-gen";

const CLIP_THRESHOLD = 0.99;

type Stats = {
  rmsDb: number;
  peakDb: number;
  peakHoldDb: number;
  clipCount: number;
  clipping: boolean;
};

const INITIAL: Stats = { rmsDb: -120, peakDb: -120, peakHoldDb: -120, clipCount: 0, clipping: false };

export default function MicrophoneTestTool() {
  const [running, setRunning] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [devices, setDevices] = useState<MediaDeviceInfo[]>([]);
  const [deviceId, setDeviceId] = useState("default");
  const [stats, setStats] = useState<Stats>(INITIAL);
  const [sampleRate, setSampleRate] = useState<number | null>(null);

  const streamRef = useRef<MediaStream | null>(null);
  const ctxRef = useRef<AudioContext | null>(null);
  const rafRef = useRef<number | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const holdRef = useRef(-120);
  const clipRef = useRef(0);

  const stop = useCallback(() => {
    if (rafRef.current !== null) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    streamRef.current?.getTracks().forEach((track) => track.stop());
    streamRef.current = null;
    void ctxRef.current?.close();
    ctxRef.current = null;
    setRunning(false);
    setStats((prev) => ({ ...prev, rmsDb: -120, peakDb: -120, clipping: false }));
  }, []);

  useEffect(() => stop, [stop]);

  const start = useCallback(async () => {
    setError(null);
    stop();
    holdRef.current = -120;
    clipRef.current = 0;
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: deviceId === "default" ? true : { deviceId: { exact: deviceId } },
      });
      streamRef.current = stream;
      const AudioCtor: typeof AudioContext =
        window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      const ctx = new AudioCtor();
      ctxRef.current = ctx;
      setSampleRate(ctx.sampleRate);
      const source = ctx.createMediaStreamSource(stream);
      const analyser = ctx.createAnalyser();
      analyser.fftSize = 2048;
      analyser.smoothingTimeConstant = 0;
      source.connect(analyser);

      const buffer = new Float32Array(analyser.fftSize);
      setRunning(true);

      const tick = () => {
        analyser.getFloatTimeDomainData(buffer);
        let sum = 0;
        let peak = 0;
        let clipped = false;
        for (let index = 0; index < buffer.length; index += 1) {
          const value = buffer[index];
          sum += value * value;
          const magnitude = Math.abs(value);
          if (magnitude > peak) peak = magnitude;
          if (magnitude >= CLIP_THRESHOLD) clipped = true;
        }
        const rms = Math.sqrt(sum / buffer.length);
        if (clipped) clipRef.current += 1;
        holdRef.current = Math.max(holdRef.current, gainToDb(peak));
        setStats({
          rmsDb: gainToDb(rms),
          peakDb: gainToDb(peak),
          peakHoldDb: holdRef.current,
          clipCount: clipRef.current,
          clipping: clipped,
        });
        drawWaveform(canvasRef.current, buffer);
        rafRef.current = requestAnimationFrame(tick);
      };
      rafRef.current = requestAnimationFrame(tick);

      const list = await navigator.mediaDevices.enumerateDevices();
      setDevices(list.filter((item) => item.kind === "audioinput"));
    } catch (cause) {
      setError(
        cause instanceof DOMException && cause.name === "NotAllowedError"
          ? "浏览器拒绝了麦克风权限。请在地址栏的权限设置里允许本站使用麦克风，然后重新开始。"
          : `打不开麦克风：${cause instanceof Error ? cause.message : String(cause)}`,
      );
      stop();
    }
  }, [deviceId, stop]);

  const resetPeak = () => {
    holdRef.current = -120;
    clipRef.current = 0;
    setStats(INITIAL);
  };

  return (
    <div className="space-y-6">
      <div className="rounded-lg border p-4 space-y-3">
        <p className="text-sm text-muted-foreground">
          对着麦克风说话，看电平是否正常：正常说话应在 −18 到 −6 dBFS 之间，长时间贴到 0 dBFS 并出现「削波」说明输入过载（离太近或系统增益太高）。
        </p>
        <div className="grid gap-3 sm:grid-cols-[1fr_auto_auto_auto] sm:items-center">
          <Select value={deviceId} onValueChange={setDeviceId} disabled={running}>
            <SelectTrigger>
              <SelectValue placeholder="默认麦克风" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="default">系统默认麦克风</SelectItem>
              {devices.map((device, index) => (
                <SelectItem key={device.deviceId || index} value={device.deviceId}>
                  {device.label || `麦克风 ${index + 1}`}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Button onClick={() => void start()} disabled={running}>
            开始检测
          </Button>
          <Button variant="outline" onClick={stop} disabled={!running}>
            停止
          </Button>
          <Button variant="ghost" onClick={resetPeak}>
            重置峰值
          </Button>
        </div>
        {sampleRate ? <p className="text-xs text-muted-foreground">设备采样率 {sampleRate} Hz</p> : null}
        {error ? <p className="text-sm text-destructive">{error}</p> : null}
      </div>

      <div className="rounded-lg border p-2">
        <canvas ref={canvasRef} className="h-40 w-full" role="img" aria-label="麦克风实时波形" />
      </div>

      <div className="grid gap-3 sm:grid-cols-4">
        <Metric label="当前电平" value={`${stats.rmsDb.toFixed(1)} dBFS`} hint="RMS，反映主观响度" />
        <Metric label="瞬时峰值" value={`${stats.peakDb.toFixed(1)} dBFS`} hint="每帧最大值" />
        <Metric label="峰值保持" value={`${stats.peakHoldDb.toFixed(1)} dBFS`} hint="点「重置峰值」清零" />
        <Metric
          label="削波帧数"
          value={String(stats.clipCount)}
          hint={stats.clipping ? "正在削波：声音已经失真" : "≥ 0.99 满刻度计一次"}
          danger={stats.clipping}
        />
      </div>

      <div className="space-y-2">
        <Meter label="RMS" db={stats.rmsDb} />
        <Meter label="峰值" db={stats.peakDb} />
      </div>
    </div>
  );
}

function Metric({ label, value, hint, danger }: { label: string; value: string; hint: string; danger?: boolean }) {
  return (
    <div className={`rounded-lg border p-3 ${danger ? "border-destructive" : ""}`}>
      <div className="text-xs text-muted-foreground">{label}</div>
      <div className={`font-medium tabular-nums ${danger ? "text-destructive" : ""}`}>{value}</div>
      <div className="text-xs text-muted-foreground">{hint}</div>
    </div>
  );
}

function Meter({ label, db }: { label: string; db: number }) {
  const ratio = Math.max(0, Math.min(1, (db + 60) / 60));
  const color = db > -3 ? "bg-red-500" : db > -12 ? "bg-amber-500" : "bg-emerald-500";
  return (
    <div className="flex items-center gap-3">
      <span className="w-10 text-xs text-muted-foreground">{label}</span>
      <div className="h-3 flex-1 overflow-hidden rounded bg-muted">
        <div className={`h-full ${color} transition-[width] duration-75`} style={{ width: `${ratio * 100}%` }} />
      </div>
      <span className="w-20 text-right text-xs tabular-nums">{db.toFixed(1)} dB</span>
    </div>
  );
}

function drawWaveform(canvas: HTMLCanvasElement | null, samples: Float32Array): void {
  if (!canvas) return;
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  const width = canvas.clientWidth || 640;
  const height = canvas.clientHeight || 160;
  if (canvas.width !== Math.round(width * dpr) || canvas.height !== Math.round(height * dpr)) {
    canvas.width = Math.round(width * dpr);
    canvas.height = Math.round(height * dpr);
  }
  const ctx = canvas.getContext("2d");
  if (!ctx) return;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.clearRect(0, 0, width, height);
  ctx.strokeStyle = "rgba(120,120,120,0.3)";
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(0, height / 2);
  ctx.lineTo(width, height / 2);
  ctx.stroke();

  ctx.strokeStyle = "rgb(16,185,129)";
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  for (let index = 0; index < samples.length; index += 1) {
    const x = (index / (samples.length - 1)) * width;
    const y = height / 2 - samples[index] * (height / 2 - 2);
    if (index === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.stroke();
}
