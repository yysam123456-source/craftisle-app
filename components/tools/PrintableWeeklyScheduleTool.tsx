"use client";

/** Week-at-a-glance printable grid: seven columns of empty boxes against hourly rows. */

import { useMemo, useState } from "react";
import { isoWeek, isoWeekRange } from "@/lib/tools-kit/time-calc";
import { scheduleRows } from "@/lib/tools-kit/calendar-extra";

const DAY_NAMES = ["周一", "周二", "周三", "周四", "周五", "周六", "周日"];
const STEPS = [
  { value: 30, label: "30 分钟" },
  { value: 60, label: "1 小时" },
  { value: 120, label: "2 小时" },
];

function pad(value: number): string {
  return String(value).padStart(2, "0");
}

export default function PrintableWeeklyScheduleTool() {
  const [startHour, setStartHour] = useState(8);
  const [endHour, setEndHour] = useState(20);
  const [step, setStep] = useState(60);
  const [mondayOffset, setMondayOffset] = useState(0);

  const { monday, week } = useMemo(() => {
    const base = new Date();
    base.setDate(base.getDate() + mondayOffset * 7);
    const range = isoWeekRange(base);
    return { monday: range.monday, week: isoWeek(base) };
  }, [mondayOffset]);

  const rows = scheduleRows(startHour, endHour, step);
  const dates = Array.from({ length: 7 }, (_, index) => {
    const date = new Date(monday.getTime() + index * 86400000);
    return `${pad(date.getUTCMonth() + 1)}/${pad(date.getUTCDate())}`;
  });

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2 text-sm print:hidden">
        <button type="button" className="h-9 rounded-md border px-3 text-xs" onClick={() => setMondayOffset(mondayOffset - 1)}>
          上一周
        </button>
        <button type="button" className="h-9 rounded-md border px-3 text-xs" onClick={() => setMondayOffset(0)}>
          本周
        </button>
        <button type="button" className="h-9 rounded-md border px-3 text-xs" onClick={() => setMondayOffset(mondayOffset + 1)}>
          下一周
        </button>
        <label className="flex items-center gap-1 text-xs text-muted-foreground">
          起
          <select className="h-9 rounded-md border bg-background px-2 tabular-nums" value={startHour} onChange={(event) => setStartHour(Number(event.target.value))}>
            {Array.from({ length: 24 }, (_, hour) => (
              <option key={hour} value={hour}>{pad(hour)}:00</option>
            ))}
          </select>
        </label>
        <label className="flex items-center gap-1 text-xs text-muted-foreground">
          止
          <select className="h-9 rounded-md border bg-background px-2 tabular-nums" value={endHour} onChange={(event) => setEndHour(Number(event.target.value))}>
            {Array.from({ length: 24 }, (_, index) => index + 1).map((hour) => (
              <option key={hour} value={hour}>{pad(hour)}:00</option>
            ))}
          </select>
        </label>
        <select className="h-9 rounded-md border bg-background px-2 text-xs" value={step} onChange={(event) => setStep(Number(event.target.value))}>
          {STEPS.map((item) => (
            <option key={item.value} value={item.value}>{item.label}</option>
          ))}
        </select>
        <button type="button" className="h-9 rounded-md border px-3 text-xs" onClick={() => window.print()}>
          打印
        </button>
      </div>

      <div className="overflow-x-auto rounded-lg border p-3 print:border-0 print:p-0">
        <p className="mb-2 text-center text-sm font-medium tabular-nums">
          {monday.getUTCFullYear()} 年 {pad(monday.getUTCMonth() + 1)} 月 {pad(monday.getUTCDate())} 日起 · 第 {week.week} 周
        </p>
        <table className="w-full table-fixed border-collapse text-xs">
          <thead>
            <tr>
              <th className="w-16 border bg-muted/40 p-1 font-medium text-muted-foreground">时间</th>
              {DAY_NAMES.map((day, index) => (
                <th key={day} className={`border bg-muted/40 p-1 font-medium ${index >= 5 ? "text-destructive/80" : ""}`}>
                  {day}
                  <span className="ml-1 font-normal text-muted-foreground tabular-nums">{dates[index]}</span>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => (
              <tr key={row.label}>
                <td className="border p-1 text-center align-top text-[11px] text-muted-foreground tabular-nums">{row.label}</td>
                {DAY_NAMES.map((day, index) => (
                  <td key={day} className={`h-10 border ${index >= 5 ? "bg-muted/10" : ""}`} />
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <p className="text-xs text-muted-foreground print:hidden">
        一份 A4 横向正好放下；打印时按钮与说明会被隐藏，只留表格和日期。
      </p>
    </div>
  );
}
