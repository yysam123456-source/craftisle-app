"use client";

/** Large live clock with the local zone, UTC, epoch and the ISO week alongside. */

import { useEffect, useState } from "react";
import { isoWeek, zoneTimes } from "@/lib/tools-kit/time-calc";

const WEEKDAYS = ["星期日", "星期一", "星期二", "星期三", "星期四", "星期五", "星期六"];
const FOCUS_ZONES = ["Asia/Shanghai", "Asia/Tokyo", "Europe/London", "Europe/Berlin", "America/New_York", "America/Los_Angeles"];

function pad(value: number): string {
  return String(value).padStart(2, "0");
}

export default function OnlineClockTool() {
  const [now, setNow] = useState<Date | null>(null);
  const [big, setBig] = useState(true);

  useEffect(() => {
    setNow(new Date());
    const timer = setInterval(() => setNow(new Date()), 1000);
    return () => clearInterval(timer);
  }, []);

  if (!now) {
    return <p className="py-10 text-center text-sm text-muted-foreground">正在读取本机时钟…</p>;
  }

  const zone = Intl.DateTimeFormat().resolvedOptions().timeZone;
  const week = isoWeek(now);
  const dayOfYear = Math.round((Date.UTC(now.getFullYear(), now.getMonth(), now.getDate()) - Date.UTC(now.getFullYear(), 0, 1)) / 86400000) + 1;
  const zones = zoneTimes(now, FOCUS_ZONES);

  return (
    <div className="space-y-5">
      <div className="rounded-lg border p-6 text-center">
        <p className={`font-medium tabular-nums tracking-tight ${big ? "text-6xl sm:text-7xl" : "text-4xl"}`}>
          {pad(now.getHours())}:{pad(now.getMinutes())}
          <span className="align-top text-2xl text-muted-foreground">:{pad(now.getSeconds())}</span>
        </p>
        <p className="mt-2 text-sm text-muted-foreground tabular-nums">
          {now.getFullYear()} 年 {now.getMonth() + 1} 月 {now.getDate()} 日 {WEEKDAYS[now.getDay()]} · {zone}
        </p>
        <button type="button" className="mt-3 rounded-md border px-3 py-1 text-xs" onClick={() => setBig((current) => !current)}>
          {big ? "缩小字号" : "放大字号"}
        </button>
      </div>

      <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
        {[
          ["ISO 周", `${week.year}-W${pad(week.week)}`],
          ["一年中第", `${dayOfYear} 天`],
          ["Unix 时间戳", String(Math.floor(now.getTime() / 1000))],
          ["UTC", now.toISOString().slice(11, 19)],
        ].map(([label, value]) => (
          <div key={label} className="rounded-md border p-3">
            <p className="text-xs text-muted-foreground">{label}</p>
            <p className="mt-0.5 text-sm font-medium tabular-nums">{value}</p>
          </div>
        ))}
      </div>

      <div className="overflow-hidden rounded-md border">
        <table className="w-full text-sm">
          <thead className="bg-muted/40 text-xs text-muted-foreground">
            <tr>
              <th className="p-2 text-left font-medium">时区</th>
              <th className="p-2 text-left font-medium">当地时间</th>
              <th className="p-2 text-left font-medium">日期</th>
              <th className="p-2 text-left font-medium">与 UTC 相差</th>
            </tr>
          </thead>
          <tbody>
            {zones.map((item) => (
              <tr key={item.zone} className="border-t">
                <td className="p-2">{item.label}</td>
                <td className="p-2 tabular-nums">{item.time}</td>
                <td className="p-2 tabular-nums text-muted-foreground">{item.date}</td>
                <td className="p-2 tabular-nums text-muted-foreground">
                  {item.offsetMinutes >= 0 ? "+" : "−"}
                  {pad(Math.floor(Math.abs(item.offsetMinutes) / 60))}:{pad(Math.abs(item.offsetMinutes) % 60)}
                  {item.dayShift !== 0 ? `（${item.dayShift > 0 ? "次日" : "前日"}）` : ""}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <p className="text-xs text-muted-foreground">
        时钟读的是本机系统时间；时区偏移由浏览器的时区数据库给出，夏令时会自动切换。
      </p>
    </div>
  );
}
