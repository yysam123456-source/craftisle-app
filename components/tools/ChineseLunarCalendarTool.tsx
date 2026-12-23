"use client";

/** Solar to lunar conversion with the year's festivals and the weekday arithmetic alongside. */

import { useMemo, useState } from "react";
import { lunarFestivalsOfYear, lunarToSolar, solarToLunar } from "@/lib/tools-kit/calendar-extra";

const WEEKDAYS = ["周日", "周一", "周二", "周三", "周四", "周五", "周六"];

function todayISO(): string {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;
}

function parseISO(value: string): { year: number; month: number; day: number } | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value.trim());
  if (!match) return null;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  if (month < 1 || month > 12 || day < 1 || day > 31) return null;
  return { year, month, day };
}

export default function ChineseLunarCalendarTool() {
  const [solar, setSolar] = useState(todayISO());
  const [lunarInput, setLunarInput] = useState("");
  const [leap, setLeap] = useState(false);

  const parts = parseISO(solar);
  const lunar = useMemo(() => (parts ? solarToLunar(parts.year, parts.month, parts.day) : null), [parts?.year, parts?.month, parts?.day]);
  const festivals = useMemo(() => (lunar ? lunarFestivalsOfYear(lunar.year) : []), [lunar?.year]);

  const back = useMemo(() => {
    const match = /^(\d{4})-(\d{1,2})-(\d{1,2})$/.exec(lunarInput.trim());
    if (!match) return null;
    return lunarToSolar(Number(match[1]), Number(match[2]), Number(match[3]), leap);
  }, [lunarInput, leap]);

  const weekday = parts ? new Date(Date.UTC(parts.year, parts.month - 1, parts.day)).getUTCDay() : null;
  const dayOfYear = parts ? Math.round((Date.UTC(parts.year, parts.month - 1, parts.day) - Date.UTC(parts.year, 0, 1)) / 86400000) + 1 : null;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end gap-3 text-sm">
        <label className="flex flex-col gap-1">
          <span className="text-muted-foreground">公历日期</span>
          <input
            type="date"
            className="h-9 rounded-md border bg-background px-2 tabular-nums"
            value={solar}
            onChange={(event) => setSolar(event.target.value)}
          />
        </label>
        <button type="button" className="h-9 rounded-md border px-3 text-xs" onClick={() => setSolar(todayISO())}>
          今天
        </button>
      </div>

      {lunar ? (
        <div className="space-y-3">
          <div className="rounded-lg border p-4">
            <p className="text-xs text-muted-foreground">{solar} · {weekday === null ? "" : WEEKDAYS[weekday]} · 一年中第 {dayOfYear} 天</p>
            <p className="mt-1 text-2xl font-medium tracking-wide">
              农历{lunar.monthName}
              {lunar.dayName}
            </p>
            <p className="mt-1 text-sm text-muted-foreground">
              {lunar.year} 年（{lunar.zodiac}年）
              {lunar.label ? <span className="ml-2 rounded-full border px-2 py-0.5 text-xs">{lunar.label}</span> : null}
            </p>
          </div>

          <div className="grid gap-2 sm:grid-cols-3">
            {[
              ["农历年", `${lunar.year}`],
              ["月", `${lunar.monthName}${lunar.leap ? "（闰）" : ""}`],
              ["日", `${lunar.dayName}（${lunar.day}）`],
            ].map(([label, value]) => (
              <div key={label} className="rounded-md border p-3">
                <p className="text-xs text-muted-foreground">{label}</p>
                <p className="mt-0.5 text-sm font-medium tabular-nums">{value}</p>
              </div>
            ))}
          </div>
        </div>
      ) : (
        <p className="rounded-md border border-destructive/40 p-3 text-sm text-destructive">日期格式应为 YYYY-MM-DD。</p>
      )}

      {festivals.length ? (
        <div className="space-y-2">
          <p className="text-sm font-medium">{lunar?.year} 年农历节日（公历日期）</p>
          <div className="overflow-hidden rounded-md border">
            <table className="w-full text-sm">
              <thead className="bg-muted/40 text-xs text-muted-foreground">
                <tr>
                  <th className="p-2 text-left font-medium">节日</th>
                  <th className="p-2 text-left font-medium">公历</th>
                  <th className="p-2 text-left font-medium">星期</th>
                </tr>
              </thead>
              <tbody>
                {festivals.map((hit) => {
                  const date = new Date(Date.UTC(hit.solar.year, hit.solar.month - 1, hit.solar.day));
                  return (
                    <tr key={hit.name} className="border-t">
                      <td className="p-2">{hit.name}</td>
                      <td className="p-2 tabular-nums">
                        {hit.solar.year}-{String(hit.solar.month).padStart(2, "0")}-{String(hit.solar.day).padStart(2, "0")}
                      </td>
                      <td className="p-2 text-muted-foreground">{WEEKDAYS[date.getUTCDay()]}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      ) : null}

      <div className="space-y-2 rounded-lg border p-3">
        <p className="text-sm font-medium">反过来查：农历转公历</p>
        <div className="flex flex-wrap items-center gap-2 text-sm">
          <input
            className="h-9 w-40 rounded-md border bg-background px-2 tabular-nums"
            placeholder="2026-8-15"
            value={lunarInput}
            onChange={(event) => setLunarInput(event.target.value)}
          />
          <label className="flex items-center gap-1 text-xs text-muted-foreground">
            <input type="checkbox" checked={leap} onChange={(event) => setLeap(event.target.checked)} />
            闰月
          </label>
          <span className="text-xs text-muted-foreground">格式：农历年-月-日，例如中秋 2026-8-15</span>
        </div>
        <p className="text-sm">
          {lunarInput.trim() === "" ? (
            <span className="text-muted-foreground">输入后显示对应的公历日期。</span>
          ) : back ? (
            <span className="font-medium tabular-nums">
              公历 {back.year}-{String(back.month).padStart(2, "0")}-{String(back.day).padStart(2, "0")}
            </span>
          ) : (
            <span className="text-destructive">该农历日期在这一年不存在，注意闰月与大小月。</span>
          )}
        </p>
      </div>
    </div>
  );
}
