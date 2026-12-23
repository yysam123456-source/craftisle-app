"use client";

/** Hourly rate → annual salary, with unpaid weeks called out instead of assumed away. */

import { FieldCalcShell } from "@/components/tools/shells/FieldCalcShell";
import { hourlyToSalary } from "@/lib/tools-kit/finance-calc";
import { fail, ok, type FieldSpec, type ResultRow, type ToolOutcome } from "@/lib/tools-kit/types";

const fields: FieldSpec[] = [
  { kind: "number", key: "hourly", label: "时薪", placeholder: "25", step: 0.01 },
  { kind: "number", key: "hours", label: "每周工时", placeholder: "40", step: 0.5 },
  { kind: "number", key: "weeks", label: "每年计薪周数", placeholder: "52", hint: "多数合同按 52 周" },
  { kind: "number", key: "unpaid", label: "无薪周数", placeholder: "0", hint: "无薪假、淡季停工等，从 52 周里扣" },
];

function money(value: number): string {
  return Number.isFinite(value) ? value.toLocaleString("zh-CN", { maximumFractionDigits: 2 }) : "—";
}

function compute(values: Record<string, string>): ToolOutcome<ResultRow[]> {
  const hourly = Number(values.hourly);
  const hours = Number(values.hours);
  const weeks = Number(values.weeks || 52);
  const unpaid = Number(values.unpaid || 0);

  if (!Number.isFinite(hourly) || hourly <= 0) return fail("时薪要填大于 0 的数字。");
  if (!Number.isFinite(hours) || hours <= 0 || hours > 168) return fail("每周工时要在 0 到 168 之间。");
  if (!Number.isFinite(weeks) || weeks <= 0 || weeks > 53) return fail("每年计薪周数应在 1 到 53 之间。");
  if (!Number.isFinite(unpaid) || unpaid < 0 || unpaid >= weeks) return fail("无薪周数不能为负，也不能大于等于计薪周数。");

  const result = hourlyToSalary({ hourly, hoursPerWeek: hours, weeksPerYear: weeks, unpaidWeeks: unpaid });
  return ok([
    { label: "年收入", value: `${money(result.annual)} 元` },
    { label: "月均", value: `${money(result.monthly)} 元` },
    { label: "双周", value: `${money(result.biweekly)} 元`, hint: "按两周的工时算，不含无薪扣减" },
    { label: "每周", value: `${money(result.weekly)} 元` },
    { label: "年计薪工时", value: `${money(result.paidHoursPerYear)} 小时`, hint: `已扣 ${unpaid} 周无薪` },
    { label: "折算时薪", value: `${money(result.effectiveHourly)} 元`, hint: "把无薪周摊回全年后的实际时薪" },
  ]);
}

export default function HourlyToSalaryCalculatorTool() {
  return (
    <FieldCalcShell
      fields={fields}
      initialValues={{ hourly: "25", hours: "40", weeks: "52", unpaid: "0" }}
      compute={compute}
      resultLabel="年化结果"
      footnote={() => <p className="text-xs text-muted-foreground">只做算术，不含个税、社保与加班倍率；有 13 薪或年终奖请自行加到年收入上。</p>}
      resetLabel="重置"
    />
  );
}
