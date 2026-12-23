"use client";

/** ISO 8601 week number: which week a date is in, and where that week starts. */

import { FieldCalcShell } from "@/components/tools/shells/FieldCalcShell";
import { isoWeek, isoWeekRange, isoWeeksInYear } from "@/lib/tools-kit/time-calc";
import { fail, ok, type FieldSpec, type ResultRow, type ToolOutcome } from "@/lib/tools-kit/types";

const fields: FieldSpec[] = [
  { kind: "date", key: "date", label: "日期", hint: "按当地日历日期计算，不看时区" },
];

const WEEKDAY_NAMES = ["", "周一", "周二", "周三", "周四", "周五", "周六", "周日"];

function ymd(date: Date): string {
  return `${date.getUTCFullYear()}-${String(date.getUTCMonth() + 1).padStart(2, "0")}-${String(date.getUTCDate()).padStart(2, "0")}`;
}

function compute(values: Record<string, string>): ToolOutcome<ResultRow[]> {
  const text = (values.date ?? "").trim();
  if (!/^\d{4}-\d{2}-\d{2}$/.test(text)) return fail("选一个日期。");
  const [y, m, d] = text.split("-").map(Number);
  const date = new Date(y, m - 1, d);
  if (date.getFullYear() !== y || date.getMonth() !== m - 1 || date.getDate() !== d) return fail("这个日期不存在。");

  const week = isoWeek(date);
  const range = isoWeekRange(date);
  const total = isoWeeksInYear(week.year);

  return ok([
    { label: "ISO 周", value: `${week.year}-W${String(week.week).padStart(2, "0")}` },
    { label: "周内第几天", value: `${WEEKDAY_NAMES[week.weekday]}（${week.weekday}/7）` },
    { label: "本周起止", value: `${ymd(range.monday)} → ${ymd(range.sunday)}` },
    { label: "该年周数", value: `${total} 周`, hint: total === 53 ? "这一年有 53 个 ISO 周" : "平年 52 周" },
    { label: "自然年", value: String(date.getFullYear()), hint: week.year !== date.getFullYear() ? `ISO 周落在 ${week.year} 年` : "与 ISO 年一致" },
  ]);
}

export default function IsoWeekNumberCalculatorTool() {
  return (
    <FieldCalcShell
      fields={fields}
      initialValues={{ date: "2026-01-01" }}
      compute={compute}
      resultLabel="周次结果"
      footnote={() => (
        <p className="text-xs text-muted-foreground">
          用的是 ISO 8601：周一为一周第一天，包含当年第一个周四的那周是第 1 周，所以 12 月底可能已经是下一年的第 1 周。
        </p>
      )}
      resetLabel="重置"
    />
  );
}
