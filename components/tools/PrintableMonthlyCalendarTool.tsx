"use client";

/** Printable month calendar with a monochrome print layout. */

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { monthGrid } from "@/lib/tools-kit/meeting";

const MONTHS = ["一月", "二月", "三月", "四月", "五月", "六月", "七月", "八月", "九月", "十月", "十一月", "十二月"];

export default function PrintableMonthlyCalendarTool() {
  const today = new Date();
  const [year, setYear] = useState(today.getFullYear());
  const [month, setMonth] = useState(today.getMonth() + 1);

  const grid = monthGrid(year, month);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2 text-sm">
        <Button variant="outline" size="sm" onClick={() => (month === 1 ? (setYear(year - 1), setMonth(12)) : setMonth(month - 1))}>
          上一月
        </Button>
        <select className="h-9 rounded-md border bg-background px-2" value={month} onChange={(event) => setMonth(Number(event.target.value))}>
          {MONTHS.map((name, index) => (
            <option key={name} value={index + 1}>
              {name}
            </option>
          ))}
        </select>
        <input
          type="number"
          className="h-9 w-24 rounded-md border bg-background px-2 tabular-nums"
          value={year}
          min={1900}
          max={2200}
          onChange={(event) => setYear(Math.min(2200, Math.max(1900, Number(event.target.value) || today.getFullYear())))}
          aria-label="年份"
        />
        <Button variant="outline" size="sm" onClick={() => (month === 12 ? (setYear(year + 1), setMonth(1)) : setMonth(month + 1))}>
          下一月
        </Button>
        <Button variant="ghost" size="sm" onClick={() => window.print()}>
          打印
        </Button>
        <Button
          variant="ghost"
          size="sm"
          onClick={() => {
            setYear(today.getFullYear());
            setMonth(today.getMonth() + 1);
          }}
        >
          回到本月
        </Button>
      </div>

      <div className="rounded-lg border p-4 print:border-0 print:p-0">
        <p className="mb-3 text-center text-lg font-medium tracking-wide">
          {year} 年 {MONTHS[month - 1]}
        </p>
        <div className="grid grid-cols-7 gap-px border bg-border text-xs text-muted-foreground">
          {grid.weekdayHeaders.map((day, index) => (
            <div key={day} className={`bg-muted/40 p-2 text-center font-medium ${index >= 5 ? "text-destructive/80" : ""}`}>
              {day}
            </div>
          ))}
        </div>
        <div className="grid grid-cols-7 gap-px border-x border-b bg-border">
          {grid.weeks.flat().map((day, index) => {
            const isToday = day === today.getDate() && month === today.getMonth() + 1 && year === today.getFullYear();
            const weekend = index % 7 >= 5;
            return (
              <div
                key={index}
                className={`min-h-[96px] bg-background p-2 text-sm ${weekend ? "text-destructive/80" : ""} ${day ? "" : "bg-muted/20"}`}
              >
                {day ? (
                  <span className={`inline-flex h-6 min-w-6 items-center justify-center rounded-full px-1 tabular-nums ${isToday ? "bg-primary text-primary-foreground" : ""}`}>
                    {day}
                  </span>
                ) : null}
              </div>
            );
          })}
        </div>
      </div>

      <p className="text-xs text-muted-foreground print:hidden">
        每周从周一开始；周末列用浅色标出，方便手写排期。打印时浏览器会去掉边框和按钮。
      </p>
    </div>
  );
}
