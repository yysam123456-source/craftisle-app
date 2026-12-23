"use client";

/** Debt-to-income: front-end and back-end ratios with the monthly remainder. */

import { FieldCalcShell } from "@/components/tools/shells/FieldCalcShell";
import { dtiBreakdown } from "@/lib/tools-kit/payout";
import { fail, ok, type ToolOutcome, type ResultRow } from "@/lib/tools-kit/types";

const FIELDS = [
  { kind: "number" as const, key: "housing", label: "每月房租房贷", placeholder: "2000", min: 0, step: 50 },
  { kind: "number" as const, key: "other", label: "其他每月还款", placeholder: "500", min: 0, step: 50, hint: "车贷、信用卡最低还款、助学贷款等" },
  { kind: "number" as const, key: "income", label: "税前月收入", placeholder: "8000", min: 0, step: 100 },
  { kind: "number" as const, key: "otherIncome", label: "其他稳定月收入", placeholder: "0", min: 0, step: 100, hint: "不计奖金与一次性收入" },
];

export default function DebtToIncomeCalculatorTool() {
  const compute = (values: Record<string, string>): ToolOutcome<ResultRow[]> => {
    const housing = Number(values.housing || 0);
    const other = Number(values.other || 0);
    const income = Number(values.income || 0) + Number(values.otherIncome || 0);
    if (!Number.isFinite(housing) || !Number.isFinite(other) || !Number.isFinite(income)) return fail("请填写数字。");
    if (income <= 0) return fail("月收入需要大于 0。");
    const result = dtiBreakdown(housing, other, income);
    return ok([
      { label: "前端比（仅住房）", value: `${result.frontEnd.toFixed(2)}%`, hint: "住房支出 / 月收入" },
      { label: "后端比（全部负债）", value: `${result.backEnd.toFixed(2)}%`, hint: "住房 + 其他还款" },
      { label: "每月剩余", value: result.remaining.toLocaleString("zh-CN", { minimumFractionDigits: 2, maximumFractionDigits: 2 }) },
      { label: "评估", value: result.band.label, hint: "常见门槛：36% 以内稳健，43% 以上偏紧" },
      { label: "可承受新增月供（至 36%）", value: Math.max(0, income * 0.36 - housing - other).toFixed(2) },
      { label: "可承受新增月供（至 43%）", value: Math.max(0, income * 0.43 - housing - other).toFixed(2) },
    ]);
  };

  return (
    <FieldCalcShell
      fields={FIELDS}
      initialValues={{ housing: "2000", other: "500", income: "8000", otherIncome: "0" }}
      compute={compute}
      resultLabel="负债收入比"
      footnote={
        <p>
          36% 与 43% 是常见的住房贷款门槛，不同机构与地区会在此基础上加减；自雇或收入波动大时，机构通常按两年平均收入计算，实际额度会低于上面的数字。
        </p>
      }
    />
  );
}
