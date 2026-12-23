"use client";

/** Auto loan: what is actually financed once trade-in, down payment and tax are counted. */

import { FieldCalcShell } from "@/components/tools/shells/FieldCalcShell";
import { autoLoan } from "@/lib/tools-kit/finance-calc";
import { fail, ok, type FieldSpec, type ResultRow, type ToolOutcome } from "@/lib/tools-kit/types";

const fields: FieldSpec[] = [
  { kind: "number", key: "price", label: "车价", placeholder: "150000" },
  { kind: "number", key: "tradeIn", label: "旧车折价", placeholder: "0", hint: "抵扣金额，没有就填 0" },
  { kind: "number", key: "down", label: "首付（现金）", placeholder: "45000" },
  { kind: "number", key: "tax", label: "购置税率（%）", placeholder: "10", hint: "按（车价 − 旧车折价）计税" },
  { kind: "number", key: "rate", label: "年利率（%）", placeholder: "3.8", step: 0.01 },
  { kind: "number", key: "months", label: "期数（月）", placeholder: "36" },
];

function money(value: number): string {
  return Number.isFinite(value) ? value.toLocaleString("zh-CN", { maximumFractionDigits: 2 }) : "—";
}

function compute(values: Record<string, string>): ToolOutcome<ResultRow[]> {
  const price = Number(values.price);
  const down = Number(values.down || 0);
  const tradeIn = Number(values.tradeIn || 0);
  const taxPercent = Number(values.tax || 0);
  const rate = Number(values.rate || 0);
  const months = Math.round(Number(values.months || 0));

  if (!Number.isFinite(price) || price <= 0) return fail("车价要填大于 0 的数字。");
  if (!Number.isFinite(down) || down < 0 || !Number.isFinite(tradeIn) || tradeIn < 0) return fail("首付和旧车折价不能为负。");
  if (!Number.isFinite(rate) || rate < 0) return fail("年利率不能为负。");
  if (!Number.isFinite(months) || months < 6 || months > 120) return fail("期数要在 6 到 120 个月之间。");

  const result = autoLoan({ price, downPayment: down, tradeIn, annualRatePercent: rate, months, taxPercent });
  if (result.amountFinanced <= 0) {
    return ok([
      { label: "结论", value: "首付加折价已经覆盖车款，不需要贷款" },
      { label: "落地价", value: `${money(price + result.tax)} 元` },
      { label: "现金支出", value: `${money(result.outOfPocket)} 元` },
    ]);
  }

  return ok([
    { label: "每月还款", value: `${money(result.payment)} 元` },
    { label: "贷款本金", value: `${money(result.amountFinanced)} 元` },
    { label: "购置税", value: `${money(result.tax)} 元` },
    { label: "落地价", value: `${money(price + result.tax)} 元` },
    { label: "首付现金", value: `${money(result.outOfPocket)} 元` },
    { label: "利息总额", value: `${money(result.totalInterest)} 元` },
    { label: "还款总额", value: `${money(result.totalPaid)} 元` },
    { label: "首付比例", value: `${(((down + tradeIn) / price) * 100).toFixed(1)}%`, hint: "首付 + 折价 / 车价" },
  ]);
}

export default function AutoLoanCalculatorTool() {
  return (
    <FieldCalcShell
      fields={fields}
      initialValues={{ price: "150000", tradeIn: "0", down: "45000", tax: "10", rate: "3.8", months: "36" }}
      compute={compute}
      resultLabel="贷款概览"
      footnote={(values, rows) => {
        const first = rows[0];
        return first && first.label === "每月还款" ? (
          <p className="text-xs text-muted-foreground">
            税按（车价 − 旧车折价）计，首付是签约时现金支出；月供按等额本息，末期吸收尾差。
          </p>
        ) : null;
      }}
      resetLabel="重置"
    />
  );
}
