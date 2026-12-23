"use client";

/** Rotating shift roster: repeat a pattern from a start date and read it day by day. */

import { useMemo, useState } from "react";
import { rotateShifts } from "@/lib/tools-kit/calendar-extra";

const WEEKDAYS = ["周日", "周一", "周二", "周三", "周四", "周五", "周六"];
const PRESETS = ["早,中,晚,休", "白,夜,休", "A,B,C,D"];

export default function RotatingShiftScheduleTool() {
  const now = new Date();
  const [start, setStart] = useState(
    `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`,
  );
  const [pattern, setPattern] = useState(PRESETS[0]);
  const [days, setDays] = useState(28);
  const [filter, setFilter] = useState("");

  const cells = useMemo(() => rotateShifts(start, pattern.split(/[,，、\s]+/), days), [start, pattern, days]);
  const shown = filter.trim() ? cells.filter((cell) => cell.shift === filter.trim()) : cells;
  const tally = useMemo(() => {
    const map = new Map<string, number>();
    for (const cell of cells) map.set(cell.shift, (map.get(cell.shift) ?? 0) + 1);
    return [...map.entries()];
  }, [cells]);

  function copyCsv() {
    const csv = ["日期,星期,班次", ...cells.map((cell) => {
      const date = new Date(`${cell.date}T12:00:00Z`);
      return `${cell.date},${WEEKDAYS[date.getUTCDay()]},${cell.shift}`;
    })].join("\n");
    void navigator.clipboard.writeText(csv);
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-end gap-2 text-sm">
        <label className="flex flex-col gap-1">
          <span className="text-xs text-muted-foreground">起始日期</span>
          <input type="date" className="h-9 rounded-md border bg-background px-2 tabular-nums" value={start} onChange={(event) => setStart(event.target.value)} />
        </label>
        <label className="flex flex-col gap-1">
          <span className="text-xs text-muted-foreground">班次序列（按顺序循环）</span>
          <input className="h-9 w-48 rounded-md border bg-background px-2" value={pattern} onChange={(event) => setPattern(event.target.value)} placeholder="早,中,晚,休" />
        </label>
        <label className="flex flex-col gap-1">
          <span className="text-xs text-muted-foreground">天数</span>
          <input
            type="number"
            className="h-9 w-20 rounded-md border bg-background px-2 tabular-nums"
            value={days}
            min={1}
            max={366}
            onChange={(event) => setDays(Math.min(366, Math.max(1, Number(event.target.value) || 1)))}
          />
        </label>
        <label className="flex flex-col gap-1">
          <span className="text-xs text-muted-foreground">只看某班次</span>
          <input className="h-9 w-24 rounded-md border bg-background px-2" value={filter} onChange={(event) => setFilter(event.target.value)} placeholder="早" />
        </label>
        <button type="button" className="h-9 rounded-md border px-3 text-xs" onClick={copyCsv}>
          复制 CSV
        </button>
      </div>

      <div className="flex flex-wrap gap-2 text-xs">
        {PRESETS.map((preset) => (
          <button key={preset} type="button" className="rounded-full border px-2 py-0.5 text-muted-foreground" onClick={() => setPattern(preset)}>
            {preset}
          </button>
        ))}
        {tally.map(([shift, count]) => (
          <span key={shift} className="rounded-full border px-2 py-0.5 tabular-nums">
            {shift} × {count}
          </span>
        ))}
      </div>

      <div className="overflow-hidden rounded-md border">
        <table className="w-full text-sm">
          <thead className="bg-muted/40 text-xs text-muted-foreground">
            <tr>
              <th className="p-2 text-left font-medium">日期</th>
              <th className="p-2 text-left font-medium">星期</th>
              <th className="p-2 text-left font-medium">班次</th>
              <th className="p-2 text-left font-medium">第几天</th>
            </tr>
          </thead>
          <tbody>
            {shown.map((cell) => {
              const date = new Date(`${cell.date}T12:00:00Z`);
              const weekend = date.getUTCDay() === 0 || date.getUTCDay() === 6;
              return (
                <tr key={cell.date} className={`border-t ${weekend ? "text-muted-foreground" : ""}`}>
                  <td className="p-2 tabular-nums">{cell.date}</td>
                  <td className="p-2">{WEEKDAYS[date.getUTCDay()]}</td>
                  <td className="p-2 font-medium">{cell.shift}</td>
                  <td className="p-2 tabular-nums text-muted-foreground">{cell.dayIndex + 1}</td>
                </tr>
              );
            })}
            {shown.length === 0 ? (
              <tr>
                <td colSpan={4} className="p-4 text-center text-xs text-muted-foreground">
                  没有匹配的班次，检查筛选值或序列是否为空。
                </td>
              </tr>
            ) : null}
          </tbody>
        </table>
      </div>

      <p className="text-xs text-muted-foreground">序列里逗号、顿号、空格都算分隔符；班次名自己定，休息日也可以直接写“休”。</p>
    </div>
  );
}
