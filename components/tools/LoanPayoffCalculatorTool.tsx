"use client";

/** Payoff speed: months to clear a balance at a fixed payment. */

import { FieldCalcShell } from "@/components/tools/shells/FieldCalcShell";
import { loanPayoff } from "@/lib/tools-kit/finance-plan";
import { fail, ok, type FieldSpec, type ResultRow, type ToolOutcome } from "@/lib/tools-kit/types";

const fields: FieldSpec[] = [
  { kind: "number", key: "balance", label: "当前余额", placeholder: "120000" },
  { kind: "number", key: "rate", label: "年利率（%）", placeholder: "4.9", step: 0.01 },
  { kind: "number", key: "payment", label: "每月还款", placeholder: "2500" },
];

function money(value: number): string {
  if (!Number.isFinite(value)) return "—";
  return value.toLocaleString("zh-CN", { maximumFractionDigits: 2 });
}

function monthsText(months: number): string {
  if (!Number.isFinite(months)) return "永远还不完";
  if (months <= 0) return "已经没有余额";
  const years = Math.floor(months / 12);
  const rest = months % 12;
  return years > 0 ? `${years} 年 ${rest} 个月（${months} 期）` : `${rest} 个月`;
}

function compute(values: Record<string, string>): ToolOutcome<ResultRow[]> {
  const balance = Number(values.balance);
  const rate = Number(values.rate || 0);
  const payment = Number(values.payment);

  if (!Number.isFinite(balance) || balance <= 0) return fail("余额要填大于 0 的数字。");
  if (!Number.isFinite(rate) || rate < 0) return fail("年利率不能为负。");
  if (!Number.isFinite(payment) || payment <= 0) return fail("每月还款要填大于 0 的数字。");

  const result = loanPayoff({ balance, annualRatePercent: rate, payment });
  if (!result.feasible) {
    return fail("每月还款不足以覆盖当期利息，余额会越还越多。提高月供或先降息。");
  }

  return ok([
    { label: "还清时间", value: monthsText(result.months) },
    { label: "利息总额", value: money(result.totalInterest) },
    { label: "还款总额", value: money(result.totalPaid) },
    { label: "利息占本金", value: `${((result.totalInterest / balance) * 100).toFixed(1)}%` },
    {
      label: "多还 10% 可省",
      value: money(loanPayoff({ balance, annualRatePercent: rate, payment: payment * 1.1 }).totalInterest < result.totalInterest
        ? result.totalInterest - loanPayoff({ balance, annualRatePercent: rate, payment: payment * 1.1 }).totalInterest
        : 0),
      hint: "月供提到 110% 时的利息差",
    },
  ]);
}

export default function LoanPayoffCalculatorTool() {
  return (
    <FieldCalcShell
      fields={fields}
      initialValues={{ balance: "120000", rate: "4.9", payment: "2500" }}
      compute={compute}
      resultLabel="还清进度"
      footnote={(values) => {
        const balance = Number(values.balance);
        const rate = Number(values.rate || 0);
        const payment = Number(values.payment);
        if (!Number.isFinite(balance) || balance <= 0 || !Number.isFinite(payment) || payment <= 0) return null;

        const steps = [1, 1.1, 1.25, 1.5, 2].map((factor) => {
          const result = loanPayoff({ balance, annualRatePercent: rate, payment: payment * factor });
          return { factor, result };
        });
        return (
          <div className="rounded-lg border">
            <p className="border-b bg-muted/40 p-2 text-sm font-medium">加大月供的差别</p>
            <div className="overflow-x-auto">
              <table className="w-full text-sm tabular-nums">
                <thead className="bg-muted/30 text-left">
                  <tr>
                    <th className="p-2 font-medium">月供</th>
                    <th className="p-2 font-medium">还清时间</th>
                    <th className="p-2 font-medium">利息总额</th>
                  </tr>
                </thead>
                <tbody>
                  {steps.map(({ factor, result }) => (
                    <tr key={factor} className="border-t">
                      <td className="p-2">
                        {money(payment * factor)}
                        {factor === 1 ? "（当前）" : `（×${factor}）`}
                      </td>
                      <td className="p-2">{monthsText(result.months)}</td>
                      <td className="p-2">{money(result.totalInterest)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        );
      }}
      resetLabel="重置"
    />
  );
}
