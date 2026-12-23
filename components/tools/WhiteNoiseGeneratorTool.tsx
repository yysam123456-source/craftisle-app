"use client";

/** White / pink / brown noise generator — deterministic, so files are reproducible. */

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { generateNoise, type NoiseColor } from "@/lib/tools-kit/audio-gen";
import type { AudioData, BitDepth } from "@/lib/tools-kit/wav";
import { AudioPreview } from "@/components/tools/audio/AudioPreview";

const COLORS: { value: NoiseColor; label: string; hint: string }[] = [
  { value: "white", label: "白噪声", hint: "各频率能量相同，像雨声或风扇，掩蔽高频说话声最有效" },
  { value: "pink", label: "粉红噪声", hint: "每倍频程降 3 dB，最接近人耳听感，助眠与声学测试常用" },
  { value: "brown", label: "布朗噪声", hint: "每倍频程降 6 dB，低频更重，像远处车流" },
];

export default function WhiteNoiseGeneratorTool() {
  const [color, setColor] = useState<NoiseColor>("pink");
  const [minutes, setMinutes] = useState("5");
  const [sampleRate, setSampleRate] = useState("44100");
  const [peakDb, setPeakDb] = useState("-12");
  const [channels, setChannels] = useState("2");
  const [bitDepth, setBitDepth] = useState<BitDepth>(16);
  const [seed, setSeed] = useState("1");
  const [built, setBuilt] = useState<{ audio: AudioData; name: string } | null>(null);
  const [error, setError] = useState<string | null>(null);

  function generate() {
    setError(null);
    const seconds = Number(minutes) * 60;
    if (!Number.isFinite(seconds) || seconds <= 0) {
      setError("时长需要大于 0 分钟。");
      return;
    }
    if (seconds > 120) {
      setError("单次最长 120 分钟：再长浏览器内存会吃紧，建议分段生成。");
      return;
    }
    try {
      const audio = generateNoise(
        color,
        seconds,
        Number(sampleRate),
        Number(peakDb),
        Number(seed) || 1,
        Number(channels) === 1 ? 1 : 2,
      );
      setBuilt({ audio, name: `${color}-noise-${Math.round(seconds)}s-${sampleRate}hz.wav` });
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "生成失败。");
    }
  }

  const active = COLORS.find((item) => item.value === color);
  const estimatedMb = (Number(minutes) * 60 * Number(sampleRate) * (bitDepth / 8) * (Number(channels) === 1 ? 1 : 2)) / 1024 / 1024;

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader>
          <CardTitle>生成参数</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-2">
              <Label>噪声类型</Label>
              <Select value={color} onValueChange={(value) => setColor(value as NoiseColor)}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {COLORS.map((item) => (
                    <SelectItem key={item.value} value={item.value}>
                      {item.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <p className="text-xs text-muted-foreground">{active?.hint}</p>
            </div>
            <div className="space-y-2">
              <Label htmlFor="noise-minutes">时长（分钟）</Label>
              <Input id="noise-minutes" value={minutes} onChange={(event) => setMinutes(event.target.value)} inputMode="decimal" />
            </div>
            <div className="space-y-2">
              <Label>采样率</Label>
              <Select value={sampleRate} onValueChange={setSampleRate}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="22050">22 050 Hz（语音够用）</SelectItem>
                  <SelectItem value="44100">44 100 Hz（CD）</SelectItem>
                  <SelectItem value="48000">48 000 Hz（视频工程）</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label htmlFor="noise-peak">峰值电平（dBFS）</Label>
              <Input id="noise-peak" value={peakDb} onChange={(event) => setPeakDb(event.target.value)} inputMode="numeric" />
            </div>
            <div className="space-y-2">
              <Label>声道</Label>
              <Select value={channels} onValueChange={setChannels}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="2">立体声（左右去相关，更自然）</SelectItem>
                  <SelectItem value="1">单声道</SelectItem>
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
          <div className="flex flex-wrap items-center gap-3">
            <Button type="button" onClick={generate}>
              生成
            </Button>
            <span className="text-xs text-muted-foreground">
              预计约 {estimatedMb.toFixed(1)} MB · 同一随机种子每次生成的文件完全一致，可当参考噪声用
            </span>
          </div>
          {error ? <p className="text-sm text-destructive">{error}</p> : null}
        </CardContent>
      </Card>

      {built ? <AudioPreview audio={built.audio} filename={built.name} bitDepth={bitDepth} /> : null}
    </div>
  );
}
