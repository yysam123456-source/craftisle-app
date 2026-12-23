"use client";

/** SMPTE timecode arithmetic, drop-frame included. */

import { useMemo, useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import {
  FRAME_RATES,
  findFrameRate,
  formatDuration,
  framesToSeconds,
  framesToTimecode,
  parseTimecode,
  timecodeToFrames,
} from "@/lib/tools-kit/timecode";

export default function TimecodeCalculatorTool() {
  const [fpsText, setFpsText] = useState("29.97");
  const [dropFrame, setDropFrame] = useState(true);
  const [a, setA] = useState("01:00:00;00");
  const [b, setB] = useState("00:00:10;15");
  const [frames, setFrames] = useState("1800");
  const [secondsText, setSecondsText] = useState("90");

  const fps = Number(fpsText) || 25;
  const info = findFrameRate(fps);
  const dfAllowed = Boolean(info?.dropFrameCapable);
  const df = dropFrame && dfAllowed;

  const result = useMemo(() => {
    const left = parseTimecode(a);
    const right = parseTimecode(b);
    if (!left || !right) return { error: "时间码格式应为 时:分:秒:帧，例如 01:00:00:00 或 01:00:00;00（丢帧）。" };
    const leftFrames = timecodeToFrames(left, fps);
    const rightFrames = timecodeToFrames(right, fps);
    const sum = leftFrames + rightFrames;
    const diff = leftFrames - rightFrames;
    return {
      leftFrames,
      rightFrames,
      sumLabel: framesToTimecode(sum, fps, df),
      diffLabel: framesToTimecode(Math.abs(diff), fps, df),
      diffNegative: diff < 0,
      sumSeconds: framesToSeconds(sum, fps),
      diffSeconds: framesToSeconds(Math.abs(diff), fps),
      sumDuration: formatDuration((sum / fps) * 1000),
      diffDuration: formatDuration((Math.abs(diff) / fps) * 1000),
      sumFrames: sum,
    };
  }, [a, b, fps, df]);

  const fromFrames = useMemo(() => {
    const count = Number(frames);
    if (!Number.isFinite(count) || count < 0) return null;
    return {
      label: framesToTimecode(count, fps, df),
      seconds: framesToSeconds(count, fps),
      duration: formatDuration((count / fps) * 1000),
    };
  }, [frames, fps, df]);

  const fromSeconds = useMemo(() => {
    const value = Number(secondsText);
    if (!Number.isFinite(value) || value < 0) return null;
    return {
      frames: Math.round(value * fps),
      label: framesToTimecode(Math.round(value * fps), fps, df),
      duration: formatDuration(value * 1000),
    };
  }, [secondsText, fps, df]);

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader>
          <CardTitle>帧率</CardTitle>
        </CardHeader>
        <CardContent className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-2">
            <Label>剪辑帧率</Label>
            <Select
              value={fpsText}
              onValueChange={(value) => {
                setFpsText(value);
                const next = findFrameRate(Number(value));
                if (!next?.dropFrameCapable) setDropFrame(false);
              }}
            >
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {FRAME_RATES.map((rate) => (
                  <SelectItem key={rate.fps} value={String(rate.fps)}>
                    {rate.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-2">
            <Label htmlFor="df">丢帧（Drop-frame）</Label>
            <div className="flex items-center gap-2">
              <Switch id="df" checked={df} disabled={!dfAllowed} onCheckedChange={setDropFrame} />
              <span className="text-sm text-muted-foreground">
                {dfAllowed ? "29.97/59.94 才需要；标签跳号，帧不丢" : "这个帧率没有丢帧计时"}
              </span>
            </div>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>时间码运算</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-2">
              <Label htmlFor="tc-a">时间码 A</Label>
              <Input id="tc-a" value={a} onChange={(event) => setA(event.target.value)} placeholder="01:00:00:00" />
            </div>
            <div className="space-y-2">
              <Label htmlFor="tc-b">时间码 B</Label>
              <Input id="tc-b" value={b} onChange={(event) => setB(event.target.value)} placeholder="00:00:10:15" />
            </div>
          </div>

          {result.error ? (
            <p className="text-sm text-destructive">{result.error}</p>
          ) : (
            <div className="grid gap-3 sm:grid-cols-2">
              <Row label="A + B" value={result.sumLabel!} hint={`${result.sumFrames} 帧 · ${result.sumSeconds!.toFixed(3)} 秒`} />
              <Row
                label="A − B"
                value={`${result.diffNegative ? "−" : ""}${result.diffLabel}`}
                hint={`${result.diffNegative ? "结果为负，按绝对值显示 · " : ""}${result.diffSeconds!.toFixed(3)} 秒`}
              />
              <Row label="A 的帧数" value={`${result.leftFrames} 帧`} hint={formatDuration((result.leftFrames! / fps) * 1000)} />
              <Row label="B 的帧数" value={`${result.rightFrames} 帧`} hint={formatDuration((result.rightFrames! / fps) * 1000)} />
            </div>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>帧数 ↔ 时间码</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-2">
              <Label htmlFor="frames">帧数</Label>
              <Input id="frames" value={frames} onChange={(event) => setFrames(event.target.value)} inputMode="numeric" />
              {fromFrames ? (
                <p className="text-sm text-muted-foreground tabular-nums">
                  = {fromFrames.label} · {fromFrames.seconds.toFixed(3)} 秒 · {fromFrames.duration}
                </p>
              ) : (
                <p className="text-sm text-destructive">要填非负整数。</p>
              )}
            </div>
            <div className="space-y-2">
              <Label htmlFor="seconds">秒数</Label>
              <Input id="seconds" value={secondsText} onChange={(event) => setSecondsText(event.target.value)} inputMode="decimal" />
              {fromSeconds ? (
                <p className="text-sm text-muted-foreground tabular-nums">
                  = {fromSeconds.frames} 帧 · {fromSeconds.label} · {fromSeconds.duration}
                </p>
              ) : (
                <p className="text-sm text-destructive">要填非负数。</p>
              )}
            </div>
          </div>
          <p className="text-xs text-muted-foreground">
            29.97 与 59.94 的一小时分别是 107 892 与 215 784 帧；按整数 30/60 算会差 108/216 帧，约 3.6 秒。
          </p>
        </CardContent>
      </Card>
    </div>
  );
}

function Row({ label, value, hint }: { label: string; value: string; hint?: string }) {
  return (
    <div className="rounded-lg border p-3">
      <div className="text-xs text-muted-foreground">{label}</div>
      <div className="font-mono text-lg tabular-nums">{value}</div>
      {hint ? <div className="text-xs text-muted-foreground tabular-nums">{hint}</div> : null}
    </div>
  );
}
