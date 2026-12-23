"use client";

/** Savings goal: months to reach it, or the deposit the deadline demands. */

import { FieldCalcShell } from "@/components/tools/shells/FieldCalcShell";
import { monthlyForGoal, monthsToGoal } from "@/lib/tools-kit/finance-calc2";
import { fail, ok, type FieldSpec, type ResultRow, type ToolOutcome } from "@/lib/tools-kit/types";

const fields: FieldSpec[] = [
  { kind: "number", key: "target", label: "目标金额", placeholder: "100000" },
  { kind: "number", key: "current", label: "已有本金", placeholder: "20000" },
  { kind: "number", key: "monthly", label: "每月存入", placeholder: "3000" },
  { kind: "number", key: "rate", label: "年化收益（%）", placeholder: "3", step: 0.1, hint: "存储活期就填 0" },
  { kind: "number", key: "deadlineMonths", label: "希望几个月内达成", placeholder: "24", hint: "用来算需要每月存多少" },
];

function money(value: number): string {
  return value.toLocaleString("zh-CN", { minimumFractionDigits: 0, maximumFractionDigits: 2 });
}

function compute(values: Record<string, string>): ToolOutcome<ResultRow[]> {
  const target = Number(values.target);
  const current = Number(values.current || 0);
  const monthly = Number(values.monthly || 0);
  const rate = Number(values.rate || 0);
  const deadline = Number(values.deadlineMonths || 0);

  if (!Number.isFinite(target) || target <= 0) return fail("目标金额要填大于 0 的数字。");
  if (!Number.isFinite(current) || current < 0) return fail("已有本金不能为负。");
  if (!Number.isFinite(monthly) || monthly < 0) return fail("每月存入不能为负。");
  if (!Number.isFinite(rate) || rate < 0 || rate > 100) return fail("年化收益要在 0–100% 之间。");
  if (!Number.isFinite(deadline) || deadline < 1) return fail("希望期限至少 1 个月。");

  const plan = monthsToGoal({ target, current, monthly, annualRatePercent: rate });
  const needed = monthlyForGoal({ target, current, months: deadline, annualRatePercent: rate });
  const years = Math.floor(plan.months / 12);
  const monthsLeft = plan.months % 12;

  return ok([
    {
      label: "预计达成",
      value: plan.reached ? (years > 0 ? `${years} 年 ${monthsLeft} 个月` : `${monthsLeft} 个月`) : "120 年内无法达成",
      hint: plan.reached ? `共 ${plan.months} 个月` : "提高月存或收益率",
    },
    { label: "存入本金合计", value: money(plan.contributions) },
    { label: "利息收益", value: money(plan.interest) },
    { label: "达成时余额", value: money(plan.finalBalance) },
    { label: `${deadline} 个月需每月存`, value: `${money(needed.monthly)} 元`, hint: "按同样收益率" },
    {
      label: "差额",
      value: needed.monthly > monthly ? `每月还差 ${money(needed.monthly - monthly)} 元` : `每月可少存 ${money(monthly - needed.monthly)} 元`,
    },
  ]);
}

export default function SavingsGoalCalculatorTool() {
  return (
    <FieldCalcShell
      fields={fields}
      initialValues={{ target: "100000", current: "20000", monthly: "3000", rate: "3", deadlineMonths: "24" }}
      compute={compute}
      resultLabel="储蓄计划"
      footnote={(values) => {
        const target = Number(values.target);
        const current = Number(values.current || 0);
        const monthly = Number(values.monthly || 0);
        const rate = Number(values.rate || 0);
        if (!Number.isFinite(target) || target <= 0) return null;

        const rows = [12, 24, 36, 60].map((months) => ({
          months,
          monthly: monthlyForGoal({ target, current, months, annualRatePercent: rate }).monthly,
        }));
        const base = monthsToGoal({ target, current, monthly, annualRatePercent: rate });
        return (
          <div className="rounded-lg border">
            <p className="border-b bg-muted/40 p-2 text-sm font-medium">不同期限所需的月存金额</p>
            <ul className="grid grid-cols-2 gap-x-4 gap-y-1 p-3 text-sm sm:grid-cols-4">
              {rows.map((row) => (
                <li key={row.months} className="tabular-nums text-muted-foreground">
                  {row.months} 个月 → {money(row.monthly)} 元
                </li>
              ))}
            </ul>
            <p className="px-3 pb-2 text-xs text-muted-foreground">
              按当前节奏需 {base.reached ? `${base.months} 个月` : "超过 100 年"}
            </p>
          </div>
        );
      }}
      resetLabel="重置"
    />
  );
}
