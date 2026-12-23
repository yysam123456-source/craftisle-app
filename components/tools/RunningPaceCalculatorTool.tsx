"use client";

/** Running pace: per-km and per-mile pace, speed, and cumulative splits. */

import { FieldCalcShell } from "@/components/tools/shells/FieldCalcShell";
import { clockText, pace } from "@/lib/tools-kit/time-calc";
import { fail, ok, type FieldSpec, type ResultRow, type ToolOutcome } from "@/lib/tools-kit/types";

const fields: FieldSpec[] = [
  { kind: "number", key: "distance", label: "距离（公里）", placeholder: "10", step: 0.01 },
  { kind: "number", key: "hours", label: "用时 · 小时", placeholder: "0" },
  { kind: "number", key: "minutes", label: "用时 · 分", placeholder: "50" },
  { kind: "number", key: "seconds", label: "用时 · 秒", placeholder: "0" },
];

function compute(values: Record<string, string>): ToolOutcome<ResultRow[]> {
  const distance = Number(values.distance);
  const total =
    Number(values.hours || 0) * 3600 + Number(values.minutes || 0) * 60 + Number(values.seconds || 0);

  if (!Number.isFinite(distance) || distance <= 0) return fail("距离要填大于 0 的公里数。");
  if (!Number.isFinite(total) || total <= 0) return fail("用时至少要有 1 秒。");
  if (distance > 500) return fail("距离超过 500 公里，检查一下单位。");

  const result = pace({ distanceKm: distance, seconds: total });
  return ok([
    { label: "配速", value: `${clockText(result.paceSecondsPerKm)} /km` },
    { label: "配速（英里）", value: `${clockText(result.paceSecondsPerMile)} /mi` },
    { label: "时速", value: `${result.speedKmh.toFixed(2)} km/h` },
    { label: "总用时", value: clockText(total) },
    { label: "全程距离", value: `${distance.toFixed(2)} km` },
  ]);
}

export default function RunningPaceCalculatorTool() {
  return (
    <FieldCalcShell
      fields={fields}
      initialValues={{ distance: "10", hours: "0", minutes: "50", seconds: "0" }}
      compute={compute}
      resultLabel="配速结果"
      footnote={(values) => {
        const distance = Number(values.distance);
        const total =
          Number(values.hours || 0) * 3600 + Number(values.minutes || 0) * 60 + Number(values.seconds || 0);
        if (!Number.isFinite(distance) || distance <= 0 || !Number.isFinite(total) || total <= 0) return null;
        const result = pace({ distanceKm: distance, seconds: total });
        return (
          <div className="rounded-lg border">
            <p className="border-b bg-muted/40 p-2 text-sm font-medium">匀速分段（累计时间）</p>
            <ul className="grid grid-cols-3 gap-x-4 p-3 text-sm sm:grid-cols-5">
              {result.splits.map((split) => (
                <li key={split.km} className="tabular-nums text-muted-foreground">
                  {split.km} km · {clockText(split.seconds)}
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
