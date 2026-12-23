"use client";

/** Loan amortisation: monthly payment, interest total, and the whole schedule. */

import { Button } from "@/components/ui/button";
import { FieldCalcShell } from "@/components/tools/shells/FieldCalcShell";
import { downloadText } from "@/lib/tools-kit/download";
import { amortize, type AmortResult } from "@/lib/tools-kit/finance-calc";
import { fail, ok, type FieldSpec, type ResultRow, type ToolOutcome } from "@/lib/tools-kit/types";

const fields: FieldSpec[] = [
  { kind: "number", key: "principal", label: "贷款金额", placeholder: "300000", hint: "本金，元" },
  { kind: "number", key: "rate", label: "年利率（%）", placeholder: "4.2", step: 0.01, hint: "填 4.2 表示 4.2%" },
  { kind: "number", key: "years", label: "期限（年）", placeholder: "20", hint: "支持半年期限：填 1.5 即 18 期" },
];

function money(value: number): string {
  return Number.isFinite(value) ? value.toLocaleString("zh-CN", { maximumFractionDigits: 2 }) : "—";
}

function compute(values: Record<string, string>): ToolOutcome<ResultRow[]> {
  const principal = Number(values.principal);
  const rate = Number(values.rate);
  const months = Math.round(Number(values.years) * 12);

  if (!Number.isFinite(principal) || principal <= 0) return fail("贷款金额要填大于 0 的数字。");
  if (!Number.isFinite(rate) || rate < 0) return fail("年利率不能为负；无息贷款填 0。");
  if (!Number.isFinite(months) || months < 1 || months > 600) return fail("期限要在 1 个月到 600 个月之间（0.09–50 年）。");

  const schedule = amortize(principal, rate, months);
  return ok([
    { label: "每月还款", value: `${money(schedule.payment)} 元` },
    { label: "期数", value: `${months} 期` },
    { label: "利息总额", value: `${money(schedule.totalInterest)} 元` },
    { label: "还款总额", value: `${money(schedule.totalPaid)} 元` },
    { label: "利息占比", value: `${((schedule.totalInterest / principal) * 100).toFixed(1)}%`, hint: "利息 / 本金" },
    { label: "首期利息", value: `${money(schedule.rows[0].interest)} 元` },
    { label: schedule.zeroRate ? "计息方式" : "利率", value: schedule.zeroRate ? "无息，本金均摊" : `年化 ${rate}%，按月计息` },
  ]);
}

function ScheduleFootnote({ values }: { values: Record<string, string> }) {
  const principal = Number(values.principal);
  const rate = Number(values.rate);
  const months = Math.round(Number(values.years) * 12);
  if (!Number.isFinite(principal) || principal <= 0 || !Number.isFinite(rate) || rate < 0) return null;
  if (!Number.isFinite(months) || months < 1 || months > 600) return null;

  const schedule: AmortResult = amortize(principal, rate, months);
  const csv = [
    "期数,月供,利息,本金,余额",
    ...schedule.rows.map((row) => [row.period, row.payment.toFixed(2), row.interest.toFixed(2), row.principal.toFixed(2), row.balance.toFixed(2)].join(",")),
  ].join("\n");

  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between">
        <p className="text-sm font-medium">还款计划（{months} 期，滚动查看）</p>
        <Button variant="outline" size="sm" onClick={() => downloadText("amortization.csv", csv, "text/csv;charset=utf-8")}>
          下载 CSV
        </Button>
      </div>
      <div className="max-h-72 overflow-auto rounded-lg border">
        <table className="w-full text-sm tabular-nums">
          <thead className="sticky top-0 bg-muted/60 text-left">
            <tr>
              <th className="p-2 font-medium">期</th>
              <th className="p-2 font-medium">月供</th>
              <th className="p-2 font-medium">利息</th>
              <th className="p-2 font-medium">本金</th>
              <th className="p-2 font-medium">余额</th>
            </tr>
          </thead>
          <tbody>
            {schedule.rows.map((row) => (
              <tr key={row.period} className="border-t">
                <td className="p-2">{row.period}</td>
                <td className="p-2">{money(row.payment)}</td>
                <td className="p-2">{money(row.interest)}</td>
                <td className="p-2">{money(row.principal)}</td>
                <td className="p-2">{money(row.balance)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

export default function LoanAmortizationCalculatorTool() {
  return (
    <FieldCalcShell
      fields={fields}
      initialValues={{ principal: "300000", rate: "4.2", years: "20" }}
      compute={compute}
      resultLabel="还款概览"
      footnote={(values) => <ScheduleFootnote values={values} />}
      resetLabel="重置"
    />
  );
}
