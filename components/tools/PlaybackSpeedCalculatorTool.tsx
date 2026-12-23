"use client";

/** Playback speed: new runtime, time saved per hour, and the trade-off at each step. */

import { FieldCalcShell } from "@/components/tools/shells/FieldCalcShell";
import { clockText, playback } from "@/lib/tools-kit/time-calc";
import { fail, ok, type FieldSpec, type ResultRow, type ToolOutcome } from "@/lib/tools-kit/types";

const SPEEDS = [0.75, 1, 1.25, 1.5, 1.75, 2, 2.5, 3];

const fields: FieldSpec[] = [
  { kind: "number", key: "minutes", label: "原始时长（分钟）", placeholder: "60", hint: "按原速播放的时长" },
  { kind: "select", key: "speed", label: "播放速度", options: SPEEDS.map((speed) => ({ value: String(speed), label: `${speed}×` })) },
];

function compute(values: Record<string, string>): ToolOutcome<ResultRow[]> {
  const minutes = Number(values.minutes);
  const speed = Number(values.speed || 1);
  if (!Number.isFinite(minutes) || minutes <= 0) return fail("原始时长要填大于 0 的分钟数。");
  if (!Number.isFinite(speed) || speed <= 0 || speed > 16) return fail("播放速度要在 0 到 16 倍之间。");

  const result = playback(minutes, speed);
  const totalSeconds = minutes * 60;
  const newSeconds = totalSeconds / speed;

  return ok([
    { label: "新时长", value: clockText(newSeconds), hint: `${result.minutes} 分 ${result.seconds} 秒` },
    { label: "节省时间", value: clockText(totalSeconds - newSeconds) },
    { label: "每听 1 小时省", value: `${result.perHourSaved.toFixed(1)} 分钟` },
    { label: "压缩比例", value: `${(result.savedShare * 100).toFixed(0)}%`, hint: "省掉的部分占原时长" },
    { label: "速度", value: `${speed}×`, hint: speed >= 2 ? "超过 2 倍时人耳对语音的辨识会明显下降" : "常用听播客区间" },
  ]);
}

export default function PlaybackSpeedCalculatorTool() {
  return (
    <FieldCalcShell
      fields={fields}
      initialValues={{ minutes: "60", speed: "1.5" }}
      compute={compute}
      resultLabel="时长结果"
      footnote={(values) => {
        const minutes = Number(values.minutes);
        if (!Number.isFinite(minutes) || minutes <= 0) return null;
        return (
          <div className="rounded-lg border">
            <p className="border-b bg-muted/40 p-2 text-sm font-medium">同一段内容在不同速度下</p>
            <ul className="grid grid-cols-2 gap-x-4 p-3 text-sm sm:grid-cols-4">
              {SPEEDS.map((speed) => (
                <li key={speed} className="tabular-nums text-muted-foreground">
                  {speed}× → {clockText((minutes * 60) / speed)}
                </li>
              ))}
            </ul>
          </div>
        );
      }}
      resetLabel="重置"
    />
  );
}
