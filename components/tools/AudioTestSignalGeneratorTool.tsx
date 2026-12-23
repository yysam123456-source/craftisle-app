"use client";

/** Reference tones, log sweeps and channel checks, generated locally. */

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { generateChannelTest, generateSweep, generateTone } from "@/lib/tools-kit/audio-gen";
import type { AudioData, BitDepth } from "@/lib/tools-kit/wav";
import { AudioPreview } from "@/components/tools/audio/AudioPreview";

type Mode = "tone" | "sweep" | "channel";

const TONE_PRESETS = [
  { hz: "1000", label: "1 kHz — 参考电平" },
  { hz: "440", label: "440 Hz — A4 调音" },
  { hz: "100", label: "100 Hz — 低频 / 低音炮" },
  { hz: "10000", label: "10 kHz — 高频单元" },
  { hz: "60", label: "60 Hz — 嗡声 / 接地问题" },
];

export default function AudioTestSignalGeneratorTool() {
  const [mode, setMode] = useState<Mode>("tone");
  const [frequency, setFrequency] = useState("1000");
  const [startHz, setStartHz] = useState("20");
  const [endHz, setEndHz] = useState("20000");
  const [seconds, setSeconds] = useState("10");
  const [peakDb, setPeakDb] = useState("-6");
  const [sampleRate, setSampleRate] = useState("48000");
  const [bitDepth, setBitDepth] = useState<BitDepth>(16);
  const [built, setBuilt] = useState<{ audio: AudioData; name: string } | null>(null);
  const [error, setError] = useState<string | null>(null);

  function generate() {
    setError(null);
    const length = Number(seconds);
    const rate = Number(sampleRate);
    const level = Number(peakDb);
    if (!Number.isFinite(length) || length <= 0) {
      setError("时长需要大于 0 秒。");
      return;
    }
    try {
      let audio: AudioData;
      let name: string;
      if (mode === "tone") {
        audio = generateTone({ frequency: Number(frequency), seconds: length, sampleRate: rate, peakDb: level });
        name = `tone-${Math.round(Number(frequency))}hz-${length}s.wav`;
      } else if (mode === "sweep") {
        audio = generateSweep(Number(startHz), Number(endHz), length, rate, level);
        name = `sweep-${Math.round(Number(startHz))}-${Math.round(Number(endHz))}hz-${length}s.wav`;
      } else {
        audio = generateChannelTest(length, rate, level);
        name = `channel-test-left-${length}s.wav`;
      }
      setBuilt({ audio, name });
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "生成失败。");
    }
  }

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader>
          <CardTitle>信号类型</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-2">
              <Label>模式</Label>
              <Select value={mode} onValueChange={(value) => setMode(value as Mode)}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="tone">单频正弦波</SelectItem>
                  <SelectItem value="sweep">对数扫频（20 Hz → 20 kHz）</SelectItem>
                  <SelectItem value="channel">声道测试（只有左声道发声）</SelectItem>
                </SelectContent>
              </Select>
            </div>
            {mode === "tone" ? (
              <div className="space-y-2">
                <Label htmlFor="tone-hz">频率（Hz）</Label>
                <Input id="tone-hz" value={frequency} onChange={(event) => setFrequency(event.target.value)} inputMode="decimal" />
                <div className="flex flex-wrap gap-1">
                  {TONE_PRESETS.map((preset) => (
                    <Button
                      key={preset.hz}
                      type="button"
                      size="sm"
                      variant="outline"
                      onClick={() => setFrequency(preset.hz)}
                    >
                      {preset.label}
                    </Button>
                  ))}
                </div>
              </div>
            ) : null}
            {mode === "sweep" ? (
              <>
                <div className="space-y-2">
                  <Label htmlFor="sweep-start">起始频率（Hz）</Label>
                  <Input id="sweep-start" value={startHz} onChange={(event) => setStartHz(event.target.value)} inputMode="decimal" />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="sweep-end">结束频率（Hz）</Label>
                  <Input id="sweep-end" value={endHz} onChange={(event) => setEndHz(event.target.value)} inputMode="decimal" />
                </div>
              </>
            ) : null}
            <div className="space-y-2">
              <Label htmlFor="signal-seconds">时长（秒）</Label>
              <Input id="signal-seconds" value={seconds} onChange={(event) => setSeconds(event.target.value)} inputMode="decimal" />
            </div>
            <div className="space-y-2">
              <Label htmlFor="signal-peak">电平（dBFS）</Label>
              <Input id="signal-peak" value={peakDb} onChange={(event) => setPeakDb(event.target.value)} inputMode="numeric" />
              <p className="text-xs text-muted-foreground">默认 −6 dBFS：给播放链留 6 dB 余量，避免功放削波</p>
            </div>
            <div className="space-y-2">
              <Label>采样率</Label>
              <Select value={sampleRate} onValueChange={setSampleRate}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="44100">44 100 Hz</SelectItem>
                  <SelectItem value="48000">48 000 Hz</SelectItem>
                  <SelectItem value="96000">96 000 Hz</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label>位深</Label>
              <Select value={String(bitDepth)} onValueChange={(value) => setBitDepth(Number(value) as BitDepth)}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="16">16 位 PCM</SelectItem>
                  <SelectItem value="24">24 位 PCM</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>
          <div className="flex items-center gap-3">
            <Button type="button" onClick={generate}>
              生成
            </Button>
            <span className="text-xs text-muted-foreground">先降音量再点试听：满电平正弦波很刺耳，也会伤高音单元</span>
          </div>
          {error ? <p className="text-sm text-destructive">{error}</p> : null}
        </CardContent>
      </Card>

      {built ? <AudioPreview audio={built.audio} filename={built.name} bitDepth={bitDepth} /> : null}
    </div>
  );
}
