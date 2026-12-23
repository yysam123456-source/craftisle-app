"use client";

/** Alarm clock that counts down to the next occurrence of a chosen time and beeps in the page. */

import { useEffect, useMemo, useRef, useState } from "react";
import { formatDuration, nextAlarmDelay } from "@/lib/tools-kit/calendar-extra";

const DAY_LABELS = ["日", "一", "二", "三", "四", "五", "六"];

function pad(value: number): string {
  return String(value).padStart(2, "0");
}

export default function OnlineAlarmClockTool() {
  const [hour, setHour] = useState(8);
  const [minute, setMinute] = useState(0);
  const [days, setDays] = useState<number[]>([]);
  const [now, setNow] = useState<Date | null>(null);
  const [armedAt, setArmedAt] = useState<number | null>(null);
  const [ringing, setRinging] = useState(false);
  const audio = useRef<AudioContext | null>(null);

  useEffect(() => {
    setNow(new Date());
    const timer = setInterval(() => setNow(new Date()), 1000);
    return () => clearInterval(timer);
  }, []);

  const delay = useMemo(() => (now ? nextAlarmDelay(now, hour, minute, days) : 0), [now?.getTime(), hour, minute, days.join(",")]);

  useEffect(() => {
    if (armedAt === null) return;
    const target = armedAt;
    const timer = setInterval(() => {
      if (Date.now() >= target) {
        setRinging(true);
        clearInterval(timer);
        const context = new AudioContext();
        audio.current = context;
        const oscillator = context.createOscillator();
        const gain = context.createGain();
        oscillator.type = "sine";
        oscillator.frequency.value = 880;
        gain.gain.value = 0.15;
        oscillator.connect(gain).connect(context.destination);
        oscillator.start();
        setTimeout(() => {
          oscillator.stop();
          void context.close();
        }, 6000);
      }
    }, 500);
    return () => clearInterval(timer);
  }, [armedAt]);

  function toggle(day: number) {
    setDays((current) => (current.includes(day) ? current.filter((item) => item !== day) : [...current, day].sort()));
  }

  function arm() {
    if (!now) return;
    setRinging(false);
    setArmedAt(Date.now() + nextAlarmDelay(now, hour, minute, days));
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end gap-3 text-sm">
        <label className="flex flex-col gap-1">
          <span className="text-muted-foreground">时</span>
          <select className="h-9 rounded-md border bg-background px-2 tabular-nums" value={hour} onChange={(event) => setHour(Number(event.target.value))}>
            {Array.from({ length: 24 }, (_, value) => (
              <option key={value} value={value}>{pad(value)}</option>
            ))}
          </select>
        </label>
        <label className="flex flex-col gap-1">
          <span className="text-muted-foreground">分</span>
          <select className="h-9 rounded-md border bg-background px-2 tabular-nums" value={minute} onChange={(event) => setMinute(Number(event.target.value))}>
            {Array.from({ length: 60 }, (_, value) => (
              <option key={value} value={value}>{pad(value)}</option>
            ))}
          </select>
        </label>
        <div className="flex flex-col gap-1">
          <span className="text-muted-foreground">重复（不选＝每天）</span>
          <div className="flex gap-1">
            {DAY_LABELS.map((label, index) => {
              const on = days.includes(index);
              return (
                <button
                  key={label}
                  type="button"
                  onClick={() => toggle(index)}
                  className={`h-9 w-9 rounded-md border text-xs ${on ? "bg-primary text-primary-foreground" : "text-muted-foreground"}`}
                  aria-pressed={on}
                >
                  {label}
                </button>
              );
            })}
          </div>
        </div>
        <button type="button" className="h-9 rounded-md border px-3 text-sm" onClick={arm}>
          设闹钟
        </button>
        {armedAt !== null ? (
          <button
            type="button"
            className="h-9 rounded-md border px-3 text-sm"
            onClick={() => {
              setArmedAt(null);
              setRinging(false);
            }}
          >
            取消
          </button>
        ) : null}
      </div>

      <div className="rounded-lg border p-6 text-center">
        {ringing ? (
          <p className="text-3xl font-medium">时间到了</p>
        ) : armedAt !== null && now ? (
          <>
            <p className="text-xs text-muted-foreground">距 {pad(hour)}:{pad(minute)} 还有</p>
            <p className="mt-1 text-6xl font-medium tabular-nums">{formatDuration(Math.max(0, armedAt - now.getTime()))}</p>
          </>
        ) : (
          <>
            <p className="text-xs text-muted-foreground">下次响铃</p>
            <p className="mt-1 text-4xl font-medium tabular-nums">
              {pad(hour)}:{pad(minute)}
            </p>
            <p className="mt-1 text-sm text-muted-foreground">约 {formatDuration(delay)} 后</p>
          </>
        )}
      </div>

      <p className="text-xs text-muted-foreground">
        页面需要保持打开，标签页切到后台时倒计时可能被浏览器节流；声音只是短促提示音，不会绕过系统静音。刷新页面会清空已设的闹钟。
      </p>
    </div>
  );
}
