"use client";

/** Build a waveform by summing harmonics, then export it as WAV. */

import { useEffect, useMemo, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { AudioPreview } from "@/components/tools/audio/AudioPreview";
import { PRESETS, buildHarmonics, synthesize } from "@/lib/tools-kit/synth";

export default function FourierWaveformSynthesizerTool() {
  const [preset, setPreset] = useState("saw");
  const [frequency, setFrequency] = useState("220");
  const [seconds, setSeconds] = useState("2");
  const [peakDb, setPeakDb] = useState("-6");
  const [count, setCount] = useState("16");
  const [amplitudes, setAmplitudes] = useState<number[]>([]);
  const [audio, setAudio] = useState<{ sampleRate: number; channels: Float32Array[] } | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  const presetHarmonics = useMemo(() => buildHarmonics(preset, Number(count) || 16), [preset, count]);

  useEffect(() => {
    const table: number[] = Array.from({ length: Number(count) || 16 }, () => 0);
    for (const harmonic of presetHarmonics) table[harmonic.n - 1] = harmonic.amplitude;
    setAmplitudes(table);
  }, [presetHarmonics, count]);

  const current = useMemo(
    () => buildHarmonics(preset, Number(count) || 16).map((harmonic) => ({ ...harmonic, amplitude: amplitudes[harmonic.n - 1] ?? harmonic.amplitude })),
    [preset, count, amplitudes],
  );

  useEffect(() => {
    drawWaveform(canvasRef.current, frequency, current);
  }, [frequency, current]);

  const generate = () => {
    const result = synthesize({
      frequency: Number(frequency) || 220,
      seconds: Math.min(60, Number(seconds) || 2),
      sampleRate: 44100,
      harmonics: current,
      peakDb: Number(peakDb) || -6,
    });
    setAudio(result as never);
  };

  return (
    <div className="space-y-6">
      <div className="grid gap-4 sm:grid-cols-4">
        <div className="space-y-2">
          <Label>预设波形</Label>
          <Select value={preset} onValueChange={setPreset}>
            <SelectTrigger>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {PRESETS.map((item) => (
                <SelectItem key={item.id} value={item.id}>
                  {item.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        <div className="space-y-2">
          <Label htmlFor="freq">基频（Hz）</Label>
          <Input id="freq" value={frequency} onChange={(event) => setFrequency(event.target.value)} inputMode="decimal" />
        </div>
        <div className="space-y-2">
          <Label htmlFor="sec">时长（秒，≤60）</Label>
          <Input id="sec" value={seconds} onChange={(event) => setSeconds(event.target.value)} inputMode="decimal" />
        </div>
        <div className="space-y-2">
          <Label htmlFor="peak">峰值（dBFS）</Label>
          <Input id="peak" value={peakDb} onChange={(event) => setPeakDb(event.target.value)} inputMode="decimal" />
        </div>
      </div>

      <div className="rounded-lg border p-2">
        <canvas ref={canvasRef} className="h-28 w-full" role="img" aria-label="波形预览：约 3 个周期" />
        <p className="px-1 text-xs text-muted-foreground">预览约 3 个周期；超 Nyquist 的谐波会自动略过，不会折返成怪声。</p>
      </div>

      <div className="space-y-2">
        <div className="flex items-center justify-between">
          <Label>各次谐波幅度（第 n 次）</Label>
          <div className="flex items-center gap-2 text-sm">
            <span className="text-muted-foreground">数量</span>
            <Input value={count} onChange={(event) => setCount(event.target.value)} className="w-16" inputMode="numeric" />
          </div>
        </div>
        <div className="grid grid-cols-4 gap-2 sm:grid-cols-8">
          {amplitudes.map((value, index) => (
            <div key={index} className="space-y-1">
              <div className="text-center text-[10px] text-muted-foreground">{index + 1}×</div>
              <Input
                value={value.toFixed(3)}
                onChange={(event) => {
                  const next = Number(event.target.value);
                  setAmplitudes((prev) => prev.map((item, itemIndex) => (itemIndex === index ? (Number.isFinite(next) ? next : 0) : item)));
                }}
                className="px-1 text-center text-xs"
              />
            </div>
          ))}
        </div>
      </div>

      <div className="flex flex-wrap gap-2">
        <Button onClick={generate}>生成 WAV</Button>
        <Button
          variant="ghost"
          onClick={() => {
            const table = Array.from({ length: Number(count) || 16 }, () => 0);
            for (const harmonic of buildHarmonics(preset, Number(count) || 16)) table[harmonic.n - 1] = harmonic.amplitude;
            setAmplitudes(table);
          }}
        >
          恢复预设幅度
        </Button>
      </div>

      {audio ? <AudioPreview audio={audio} filename={`wave-${preset}-${frequency}hz.wav`} bitDepth={16} /> : null}
    </div>
  );
}

function drawWaveform(canvas: HTMLCanvasElement | null, frequencyText: string, harmonics: { n: number; amplitude: number }[]): void {
  if (!canvas) return;
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  const width = canvas.clientWidth || 640;
  const height = canvas.clientHeight || 112;
  canvas.width = Math.round(width * dpr);
  canvas.height = Math.round(height * dpr);
  const ctx = canvas.getContext("2d");
  if (!ctx) return;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.clearRect(0, 0, width, height);

  const frequency = Number(frequencyText) || 220;
  const cycles = 3;
  const total = harmonics.reduce((sum, harmonic) => sum + harmonic.amplitude, 0) || 1;
  ctx.strokeStyle = "rgb(16,185,129)";
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  for (let x = 0; x < width; x += 1) {
    const phase = (x / width) * cycles * 2 * Math.PI;
    let value = 0;
    for (const harmonic of harmonics) value += harmonic.amplitude * Math.sin(phase * harmonic.n);
    const y = height / 2 - (value / total) * (height / 2 - 4);
    if (x === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.stroke();
  void frequency;
}
