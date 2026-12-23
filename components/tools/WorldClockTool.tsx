"use client";

/** World clock from the platform tz database, plus overlap with a 9–17 Shanghai day. */

import { useEffect, useState } from "react";
import { overlapHours, zoneTimes, WORLD_ZONES, type ZoneTime } from "@/lib/tools-kit/time-calc";

const BASE = "Asia/Shanghai";

function offsetText(minutes: number): string {
  const sign = minutes < 0 ? "-" : "+";
  const abs = Math.abs(minutes);
  const h = Math.floor(abs / 60);
  const m = abs % 60;
  return `UTC${sign}${h}${m ? `:${String(m).padStart(2, "0")}` : ""}`;
}

export default function WorldClockTool() {
  const [now, setNow] = useState<Date | null>(null);
  const [zone, setZone] = useState(BASE);

  useEffect(() => {
    setNow(new Date());
    const timer = setInterval(() => setNow(new Date()), 1000);
    return () => clearInterval(timer);
  }, []);

  if (!now) return <p className="text-sm text-muted-foreground">正在读取时区…</p>;

  const zones: ZoneTime[] = zoneTimes(now, WORLD_ZONES);
  const base = zones.find((entry) => entry.zone === zone) ?? zones[0];

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-3 text-sm">
        <label className="flex items-center gap-2">
          <span className="text-muted-foreground">以哪里为基准</span>
          <select
            className="h-9 rounded-md border bg-background px-2 text-sm"
            value={zone}
            onChange={(event) => setZone(event.target.value)}
          >
            {zones.map((entry) => (
              <option key={entry.zone} value={entry.zone}>
                {entry.label}
              </option>
            ))}
          </select>
        </label>
        <span className="text-muted-foreground">
          基准工作时间按 09:00–17:00，跨时区重叠按同一瞬间换算
        </span>
      </div>

      <div className="overflow-x-auto rounded-lg border">
        <table className="w-full min-w-[560px] text-sm">
          <thead className="bg-muted/50 text-left">
            <tr>
              <th className="p-2 font-medium">城市</th>
              <th className="p-2 font-medium">当地时间</th>
              <th className="p-2 font-medium">日期</th>
              <th className="p-2 font-medium">与 UTC</th>
              <th className="p-2 font-medium">与基准重叠</th>
            </tr>
          </thead>
          <tbody>
            {zones.map((entry) => {
              const overlap = overlapHours(9 * 3600, 17 * 3600, base.offsetMinutes, 9 * 3600, 17 * 3600, entry.offsetMinutes);
              return (
                <tr key={entry.zone} className={entry.zone === zone ? "border-t bg-muted/30" : "border-t"}>
                  <td className="p-2 font-medium">{entry.label}</td>
                  <td className="p-2 tabular-nums">{entry.time}</td>
                  <td className="p-2 tabular-nums text-muted-foreground">
                    {entry.date}
                    {entry.dayShift !== 0 ? <span className="ml-1 text-xs">{entry.dayShift > 0 ? "明天" : "昨天"}</span> : null}
                  </td>
                  <td className="p-2 tabular-nums text-muted-foreground">{offsetText(entry.offsetMinutes)}</td>
                  <td className="p-2 tabular-nums">
                    {overlap > 0 ? `${overlap.toFixed(1)} 小时` : <span className="text-muted-foreground">无重叠</span>}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      <p className="text-xs text-muted-foreground">
        时间来自浏览器自带的 IANA 时区数据，含夏令时；重叠按两边 09:00–17:00 的工作窗口计算，不扣午休。
      </p>
    </div>
  );
}
