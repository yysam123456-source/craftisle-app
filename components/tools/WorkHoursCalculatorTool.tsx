"use client";

/** Billable hours between two stamps: weekends, lunch and daily ceilings applied per day. */

import { FieldCalcShell } from "@/components/tools/shells/FieldCalcShell";
import { workHours } from "@/lib/tools-kit/time-calc";
import { fail, ok, type FieldSpec, type ResultRow, type ToolOutcome } from "@/lib/tools-kit/types";

const fields: FieldSpec[] = [
  { kind: "text", key: "start", label: "开始", placeholder: "2026-01-05 09:00", hint: "YYYY-MM-DD HH:MM" },
  { kind: "text", key: "end", label: "结束", placeholder: "2026-01-05 17:30", hint: "跨天也支持，会按天拆分" },
  { kind: "select", key: "weekend", label: "周末", options: [
    { value: "skip", label: "跳过周六周日" },
    { value: "count", label: "照常计入" },
  ] },
  { kind: "number", key: "break", label: "每天扣休息（分钟）", placeholder: "60", hint: "每个有工时的自然日扣一次" },
  { kind: "number", key: "cap", label: "每天最多算几小时", placeholder: "0", hint: "0 表示不封顶" },
];

function parse(text: string): Date | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})(?:[ T](\d{1,2}):(\d{2}))?$/.exec(text.trim());
  if (!match) return null;
  const date = new Date(
    Number(match[1]),
    Number(match[2]) - 1,
    Number(match[3]),
    match[4] ? Number(match[4]) : 0,
    match[5] ? Number(match[5]) : 0,
  );
  return Number.isNaN(date.getTime()) ? null : date;
}

function compute(values: Record<string, string>): ToolOutcome<ResultRow[]> {
  const start = parse(values.start ?? "");
  const end = parse(values.end ?? "");
  if (!start) return fail("开始时间用 2026-01-05 09:00 这种格式。");
  if (!end) return fail("结束时间用 2026-01-05 17:30 这种格式。");
  if (end.getTime() <= start.getTime()) return fail("结束时间要晚于开始时间。");

  const brk = Number(values.break || 0);
  const cap = Number(values.cap || 0);
  if (!Number.isFinite(brk) || brk < 0 || brk > 720) return fail("休息时长要在 0 到 720 分钟之间。");
  if (!Number.isFinite(cap) || cap < 0 || cap > 24) return fail("每天上限要在 0 到 24 小时之间。");

  const result = workHours({
    start,
    end,
    skipWeekends: (values.weekend ?? "skip") === "skip",
    breakMinutes: brk,
    maxHoursPerDay: cap,
  });

  return ok([
    { label: "净工时", value: `${result.hours.toFixed(2)} 小时` },
    { label: "毛时长", value: `${result.rawHours.toFixed(2)} 小时`, hint: "未扣休息、未封顶" },
    { label: "扣除休息", value: `${result.breakHours.toFixed(2)} 小时` },
    { label: "计薪天数", value: `${result.days} 天` },
    { label: "跳过的周末", value: `${result.weekendDays} 天` },
    { label: "日历跨度", value: `${((end.getTime() - start.getTime()) / 86400000).toFixed(2)} 天` },
  ]);
}

export default function WorkHoursCalculatorTool() {
  return (
    <FieldCalcShell
      fields={fields}
      initialValues={{ start: "2026-01-05 09:00", end: "2026-01-05 17:30", weekend: "skip", break: "60", cap: "0" }}
      compute={compute}
      resultLabel="工时结果"
      footnote={(values) => {
        const start = parse(values.start ?? "");
        const end = parse(values.end ?? "");
        if (!start || !end || end.getTime() <= start.getTime()) return null;
        const result = workHours({
          start,
          end,
          skipWeekends: (values.weekend ?? "skip") === "skip",
          breakMinutes: Number(values.break || 0),
          maxHoursPerDay: Number(values.cap || 0),
        });
        if (result.perDay.length === 0) return null;
        return (
          <div className="rounded-lg border">
            <p className="border-b bg-muted/40 p-2 text-sm font-medium">按天拆分</p>
            <ul className="grid grid-cols-2 gap-x-4 p-3 text-sm sm:grid-cols-4">
              {result.perDay.map((day) => (
                <li key={day.date} className={day.skipped ? "text-muted-foreground line-through" : "tabular-nums"}>
                  {day.date} · {day.skipped ? "跳过" : `${day.hours.toFixed(2)} h`}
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
