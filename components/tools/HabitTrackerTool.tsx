"use client";

/** Month habit grid with click-to-toggle days, streak counters and local persistence. */

import { useEffect, useMemo, useState } from "react";
import { habitStreak, monthDates } from "@/lib/tools-kit/calendar-extra";

const STORAGE_KEY = "craftisle:habit-tracker:v1";
const WEEK_HEADERS = ["一", "二", "三", "四", "五", "六", "日"];

type Store = Record<string, string[]>;

function pad(value: number): string {
  return String(value).padStart(2, "0");
}

export default function HabitTrackerTool() {
  const now = new Date();
  const [year, setYear] = useState(now.getFullYear());
  const [month, setMonth] = useState(now.getMonth() + 1);
  const [habit, setHabit] = useState("阅读");
  const [store, setStore] = useState<Store>({});
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    try {
      const raw = window.localStorage.getItem(STORAGE_KEY);
      if (raw) setStore(JSON.parse(raw) as Store);
    } catch {
      setStore({});
    }
    setLoaded(true);
  }, []);

  useEffect(() => {
    if (!loaded) return;
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(store));
    } catch {
      /* storage disabled — the grid still works for the session */
    }
  }, [store, loaded]);

  const marks = store[habit] ?? [];
  const todayISO = `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
  const streak = useMemo(() => habitStreak(marks, todayISO), [marks.join(","), todayISO]);
  const dates = monthDates(year, month);
  const leading = new Date(Date.UTC(year, month - 1, 1)).getUTCDay();
  const offset = leading === 0 ? 6 : leading - 1;

  function toggle(date: string) {
    setStore((current) => {
      const days = current[habit] ?? [];
      const next = days.includes(date) ? days.filter((item) => item !== date) : [...days, date];
      return { ...current, [habit]: next };
    });
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-end gap-2 text-sm">
        <label className="flex flex-col gap-1">
          <span className="text-xs text-muted-foreground">习惯名称</span>
          <input
            className="h-9 w-36 rounded-md border bg-background px-2"
            value={habit}
            onChange={(event) => setHabit(event.target.value)}
            placeholder="阅读"
          />
        </label>
        <label className="flex flex-col gap-1">
          <span className="text-xs text-muted-foreground">年</span>
          <input
            type="number"
            className="h-9 w-24 rounded-md border bg-background px-2 tabular-nums"
            value={year}
            min={1970}
            max={2200}
            onChange={(event) => setYear(Math.min(2200, Math.max(1970, Number(event.target.value) || year)))}
          />
        </label>
        <select className="h-9 rounded-md border bg-background px-2 tabular-nums" value={month} onChange={(event) => setMonth(Number(event.target.value))}>
          {Array.from({ length: 12 }, (_, index) => index + 1).map((value) => (
            <option key={value} value={value}>{value} 月</option>
          ))}
        </select>
        <div className="ml-auto flex gap-2 text-xs text-muted-foreground">
          <span className="rounded-md border px-2 py-1 tabular-nums">本月 {marks.filter((date) => date.startsWith(`${year}-${pad(month)}`)).length} 天</span>
          <span className="rounded-md border px-2 py-1 tabular-nums">连续 {streak.current} 天</span>
          <span className="rounded-md border px-2 py-1 tabular-nums">最长 {streak.longest} 天</span>
        </div>
      </div>

      <div className="rounded-lg border p-3">
        <div className="grid grid-cols-7 gap-1 text-center text-[11px] text-muted-foreground">
          {WEEK_HEADERS.map((day) => (
            <div key={day} className="py-1">{day}</div>
          ))}
        </div>
        <div className="mt-1 grid grid-cols-7 gap-1">
          {Array.from({ length: offset }, (_, index) => (
            <div key={`blank-${index}`} />
          ))}
          {dates.map((date) => {
            const on = marks.includes(date);
            const isToday = date === todayISO;
            return (
              <button
                key={date}
                type="button"
                onClick={() => toggle(date)}
                className={`aspect-square rounded-md border text-xs tabular-nums transition ${
                  on ? "bg-primary text-primary-foreground" : "hover:bg-muted"
                } ${isToday ? "ring-1 ring-primary" : ""}`}
                aria-pressed={on}
                aria-label={date}
              >
                {Number(date.slice(-2))}
              </button>
            );
          })}
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
        <span>已记录的习惯：</span>
        {Object.keys(store).length === 0 ? <span>暂无</span> : null}
        {Object.keys(store).map((name) => (
          <button
            key={name}
            type="button"
            onClick={() => setHabit(name)}
            className={`rounded-full border px-2 py-0.5 ${name === habit ? "bg-muted font-medium" : ""}`}
          >
            {name}（{store[name].length}）
          </button>
        ))}
        {Object.keys(store).length ? (
          <button
            type="button"
            className="ml-auto rounded-md border px-2 py-1"
            onClick={() => {
              if (window.confirm(`清空「${habit}」的全部记录？`)) {
                setStore((current) => ({ ...current, [habit]: [] }));
              }
            }}
          >
            清空当前习惯
          </button>
        ) : null}
      </div>

      <p className="text-xs text-muted-foreground">记录只存在这台设备的浏览器里（localStorage），不会上传。</p>
    </div>
  );
}
