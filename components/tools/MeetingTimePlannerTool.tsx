"use client";

/** Cross-time-zone meeting search scored on everyone's local working window. */

import { useMemo, useState } from "react";
import { findMeetingSlots, formatSlotClock, MEETING_ZONES } from "@/lib/tools-kit/meeting";

const DEFAULT_ZONES = ["Asia/Shanghai", "Europe/London", "America/Los_Angeles"];

const LABELS: Record<string, string> = {
  "Asia/Shanghai": "北京",
  "Asia/Tokyo": "东京",
  "Asia/Seoul": "首尔",
  "Asia/Singapore": "新加坡",
  "Asia/Kolkata": "班加罗尔",
  "Asia/Dubai": "迪拜",
  "Europe/London": "伦敦",
  "Europe/Paris": "巴黎",
  "Europe/Berlin": "柏林",
  "Europe/Moscow": "莫斯科",
  "America/New_York": "纽约",
  "America/Chicago": "芝加哥",
  "America/Denver": "丹佛",
  "America/Los_Angeles": "洛杉矶",
  "America/Sao_Paulo": "圣保罗",
  "Australia/Sydney": "悉尼",
  "Pacific/Auckland": "奥克兰",
  UTC: "UTC",
};

export default function MeetingTimePlannerTool() {
  const [zones, setZones] = useState<string[]>(DEFAULT_ZONES);
  const [workStart, setWorkStart] = useState(9);
  const [workEnd, setWorkEnd] = useState(18);
  const [minutes, setMinutes] = useState(60);

  const slots = useMemo(() => {
    const from = new Date();
    return findMeetingSlots({
      from,
      zones: zones.length ? zones : ["UTC"],
      startHour: workStart,
      endHour: Math.max(workStart + 1, workEnd),
      durationMinutes: minutes,
      days: 7,
      stepMinutes: 30,
      limit: 8,
    });
  }, [zones, workStart, workEnd, minutes]);

  function toggle(zone: string) {
    setZones((current) => (current.includes(zone) ? current.filter((item) => item !== zone) : [...current, zone]));
  }

  return (
    <div className="space-y-4">
      <div className="space-y-2">
        <p className="text-sm font-medium">参会时区</p>
        <div className="flex flex-wrap gap-1">
          {MEETING_ZONES.map((zone) => {
            const on = zones.includes(zone);
            return (
              <button
                key={zone}
                type="button"
                onClick={() => toggle(zone)}
                className={`rounded-full border px-2 py-1 text-xs ${on ? "bg-primary text-primary-foreground" : "bg-background text-muted-foreground"}`}
                aria-pressed={on}
              >
                {LABELS[zone] ?? zone}
              </button>
            );
          })}
        </div>
      </div>

      <div className="flex flex-wrap items-end gap-3 text-sm">
        <label className="flex flex-col gap-1">
          <span className="text-muted-foreground">舒适时段</span>
          <span className="flex items-center gap-1">
            <select className="h-9 rounded-md border bg-background px-2" value={workStart} onChange={(event) => setWorkStart(Number(event.target.value))}>
              {Array.from({ length: 24 }, (_, hour) => (
                <option key={hour} value={hour}>{`${String(hour).padStart(2, "0")}:00`}</option>
              ))}
            </select>
            <span>–</span>
            <select className="h-9 rounded-md border bg-background px-2" value={workEnd} onChange={(event) => setWorkEnd(Number(event.target.value))}>
              {Array.from({ length: 24 }, (_, hour) => hour + 1).map((hour) => (
                <option key={hour} value={hour}>{`${String(hour).padStart(2, "0")}:00`}</option>
              ))}
            </select>
          </span>
        </label>
        <label className="flex flex-col gap-1">
          <span className="text-muted-foreground">会议时长</span>
          <select className="h-9 rounded-md border bg-background px-2" value={minutes} onChange={(event) => setMinutes(Number(event.target.value))}>
            {[30, 45, 60, 90, 120].map((value) => (
              <option key={value} value={value}>{`${value} 分钟`}</option>
            ))}
          </select>
        </label>
        <label className="flex flex-col gap-1">
          <span className="text-muted-foreground">基准时区</span>
          <span className="h-9 rounded-md border bg-muted/40 px-2 leading-9 text-xs">北京（固定）</span>
        </label>
      </div>

      <div className="overflow-x-auto rounded-lg border">
        <table className="w-full min-w-[640px] text-sm">
          <thead className="bg-muted/50 text-left">
            <tr>
              <th className="p-2 font-medium">北京时间</th>
              {slots[0]?.clocks.map((clock) => (
                <th key={clock.zone} className="p-2 font-medium">
                  {clock.label}
                </th>
              ))}
              <th className="p-2 font-medium">代价</th>
            </tr>
          </thead>
          <tbody>
            {slots.map((slot) => {
              const base = slot.clocks.find((clock) => clock.zone === "Asia/Shanghai");
              return (
                <tr key={slot.start.toISOString()} className={slot.totalPenalty === 0 ? "border-t bg-emerald-500/5" : "border-t"}>
                  <td className="p-2 tabular-nums">
                    {base ? formatSlotClock(base) : slot.start.toISOString().slice(11, 16)}
                    <span className="ml-1 text-xs text-muted-foreground">
                      {slot.start.toLocaleDateString("zh-CN", { month: "2-digit", day: "2-digit" })}
                    </span>
                  </td>
                  {slot.clocks.map((clock) => (
                    <td key={clock.zone} className={`p-2 tabular-nums ${clock.penalty > 0 ? "text-destructive" : ""}`}>
                      {formatSlotClock(clock)}
                    </td>
                  ))}
                  <td className="p-2 text-xs text-muted-foreground">
                    {slot.totalPenalty === 0 ? "全部在工作时段" : `偏离 ${slot.totalPenalty} 小时`}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      <p className="text-xs text-muted-foreground">
        未来 7 天、每 30 分钟一档；因为时段按舒适区间对齐，时长只影响提示，不改变候选。次日/前日表示当地跨了一天。
      </p>
    </div>
  );
}
