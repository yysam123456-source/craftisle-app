"use client";

/** Retirement funding: corpus at retirement, safe income, and the gap. */

import { FieldCalcShell } from "@/components/tools/shells/FieldCalcShell";
import { retirementPlan } from "@/lib/tools-kit/finance-plan";
import { fail, ok, type FieldSpec, type ResultRow, type ToolOutcome } from "@/lib/tools-kit/types";

const fields: FieldSpec[] = [
  { kind: "number", key: "currentAge", label: "当前年龄", placeholder: "35" },
  { kind: "number", key: "retirementAge", label: "预计退休年龄", placeholder: "60" },
  { kind: "number", key: "currentSavings", label: "现有储备", placeholder: "200000" },
  { kind: "number", key: "monthly", label: "每月投入", placeholder: "3000" },
  { kind: "number", key: "rate", label: "年化收益（%）", placeholder: "5", step: 0.1 },
  { kind: "number", key: "spending", label: "退休后年支出", placeholder: "120000" },
  { kind: "number", key: "withdrawal", label: "提取率（%）", placeholder: "4", step: 0.1, hint: "常用 4%" },
];

function money(value: number): string {
  if (!Number.isFinite(value)) return "—";
  return Math.round(value).toLocaleString("zh-CN");
}

function compute(values: Record<string, string>): ToolOutcome<ResultRow[]> {
  const currentAge = Number(values.currentAge);
  const retirementAge = Number(values.retirementAge);
  const currentSavings = Number(values.currentSavings || 0);
  const monthly = Number(values.monthly || 0);
  const rate = Number(values.rate || 0);
  const spending = Number(values.spending);
  const withdrawal = Number(values.withdrawal);

  if (!Number.isFinite(currentAge) || currentAge < 16 || currentAge > 90) return fail("当前年龄要在 16–90 之间。");
  if (!Number.isFinite(retirementAge) || retirementAge <= currentAge || retirementAge > 95) {
    return fail("退休年龄要大于当前年龄，且不超过 95。");
  }
  if (!Number.isFinite(currentSavings) || currentSavings < 0) return fail("现有储备不能为负。");
  if (!Number.isFinite(monthly) || monthly < 0) return fail("每月投入不能为负。");
  if (!Number.isFinite(rate) || rate < 0 || rate > 30) return fail("年化收益要在 0–30% 之间。");
  if (!Number.isFinite(spending) || spending <= 0) return fail("退休后年支出要大于 0。");
  if (!Number.isFinite(withdrawal) || withdrawal <= 0 || withdrawal > 20) return fail("提取率要在 0–20% 之间。");

  const plan = retirementPlan({
    currentAge,
    retirementAge,
    currentSavings,
    monthlyContribution: monthly,
    annualRatePercent: rate,
    annualSpending: spending,
    withdrawalRatePercent: withdrawal,
  });

  return ok([
    { label: "距离退休", value: `${plan.yearsToRetire} 年` },
    { label: "预计可积累", value: money(plan.projectedCorpus) },
    { label: "所需本金", value: money(plan.requiredCorpus), hint: `按年支出 ÷ ${withdrawal}%` },
    { label: "达成率", value: `${(plan.fundedRatio * 100).toFixed(0)}%` },
    { label: "可支撑年收入", value: money(plan.safeAnnualIncome) },
    {
      label: plan.gap > 0 ? "年缺口" : "年余量",
      value: money(Math.abs(plan.gap)),
      hint: plan.gap > 0 ? "低于目标年支出" : "高于目标年支出",
    },
  ]);
}

export default function RetirementCalculatorTool() {
  return (
    <FieldCalcShell
      fields={fields}
      initialValues={{ currentAge: "35", retirementAge: "60", currentSavings: "200000", monthly: "3000", rate: "5", spending: "120000", withdrawal: "4" }}
      compute={compute}
      resultLabel="退休测算"
      footnote={(values) => {
        const currentAge = Number(values.currentAge);
        const currentSavings = Number(values.currentSavings || 0);
        const monthly = Number(values.monthly || 0);
        const rate = Number(values.rate || 0);
        const spending = Number(values.spending);
        const withdrawal = Number(values.withdrawal);
        if (!Number.isFinite(currentAge) || !Number.isFinite(spending) || spending <= 0) return null;
        if (!Number.isFinite(withdrawal) || withdrawal <= 0) return null;

        const ages = [55, 58, 60, 63, 65];
        return (
          <div className="rounded-lg border">
            <p className="border-b bg-muted/40 p-2 text-sm font-medium">不同退休年龄的达成率</p>
            <ul className="grid grid-cols-1 gap-y-1 p-3 text-sm sm:grid-cols-2">
              {ages.map((age) => {
                const plan = retirementPlan({
                  currentAge,
                  retirementAge: Math.max(age, currentAge + 1),
                  currentSavings,
                  monthlyContribution: monthly,
                  annualRatePercent: rate,
                  annualSpending: spending,
                  withdrawalRatePercent: withdrawal,
                });
                return (
                  <li key={age} className="flex justify-between tabular-nums text-muted-foreground">
                    <span>{age} 岁退休</span>
                    <span>
                      {(plan.fundedRatio * 100).toFixed(0)}% · {money(plan.projectedCorpus)}
                    </span>
                  </li>
                );
              })}
            </ul>
            <p className="px-3 pb-2 text-xs text-muted-foreground">收益率与投入保持不变，只改退休年份。</p>
          </div>
        );
      }}
      resetLabel="重置"
    />
  );
}
