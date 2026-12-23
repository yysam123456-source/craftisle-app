"use client";

/** Rental yield: gross, net, and the monthly cash flow after costs and mortgage. */

import { FieldCalcShell } from "@/components/tools/shells/FieldCalcShell";
import { rentalYield } from "@/lib/tools-kit/finance-more";
import { fail, ok, type FieldSpec, type ResultRow, type ToolOutcome } from "@/lib/tools-kit/types";

const fields: FieldSpec[] = [
  { kind: "number", key: "price", label: "房产总价", placeholder: "2000000" },
  { kind: "number", key: "rent", label: "月租金", placeholder: "6000" },
  { kind: "number", key: "costs", label: "年支出合计", placeholder: "12000", hint: "物业、维修、保险、税费" },
  { kind: "number", key: "vacancy", label: "年空置周数", placeholder: "2", step: 0.5, hint: "没有空置填 0" },
  { kind: "number", key: "loan", label: "月供", placeholder: "7000", hint: "全款购房填 0" },
];

function money(value: number): string {
  if (!Number.isFinite(value)) return "—";
  return Math.round(value).toLocaleString("zh-CN");
}

function compute(values: Record<string, string>): ToolOutcome<ResultRow[]> {
  const price = Number(values.price);
  const rent = Number(values.rent);
  const costs = Number(values.costs || 0);
  const vacancy = Number(values.vacancy || 0);
  const loan = Number(values.loan || 0);

  if (!Number.isFinite(price) || price <= 0) return fail("房产总价要填大于 0 的数字。");
  if (!Number.isFinite(rent) || rent <= 0) return fail("月租金要填大于 0 的数字。");
  if (!Number.isFinite(costs) || costs < 0) return fail("年支出不能为负。");
  if (!Number.isFinite(vacancy) || vacancy < 0 || vacancy > 52) return fail("空置周数要在 0–52 之间。");
  if (!Number.isFinite(loan) || loan < 0) return fail("月供不能为负。");

  const result = rentalYield({ price, monthlyRent: rent, annualCosts: costs, vacancyWeeks: vacancy, loanPaymentMonthly: loan });

  return ok([
    { label: "毛租金收益率", value: `${result.grossYield.toFixed(2)}%`, hint: "年租金 ÷ 总价" },
    { label: "净租金收益率", value: `${result.netYield.toFixed(2)}%`, hint: "扣空置与支出" },
    { label: "实际年租金", value: money(result.effectiveRent) },
    { label: "年净收入", value: money(result.netIncome) },
    { label: "月现金流", value: `${money(result.monthlyCashFlow)} 元`, hint: "扣月供后" },
    { label: "年现金流", value: money(result.annualCashFlow) },
    {
      label: "回本年限",
      value: result.netIncome > 0 ? `${(price / result.netIncome).toFixed(1)} 年` : "净收入为负，无法回本",
      hint: "按净收入算，不含房价涨跌",
    },
  ]);
}

export default function RentalYieldCalculatorTool() {
  return (
    <FieldCalcShell
      fields={fields}
      initialValues={{ price: "2000000", rent: "6000", costs: "12000", vacancy: "2", loan: "7000" }}
      compute={compute}
      resultLabel="租金收益"
      footnote={(values) => {
        const price = Number(values.price);
        const rent = Number(values.rent);
        const costs = Number(values.costs || 0);
        const vacancy = Number(values.vacancy || 0);
        if (!Number.isFinite(price) || price <= 0 || !Number.isFinite(rent) || rent <= 0) return null;

        const rows = [0.8, 0.9, 1, 1.1, 1.2].map((factor) => ({
          factor,
          netYield: rentalYield({ price, monthlyRent: rent * factor, annualCosts: costs, vacancyWeeks: vacancy }).netYield,
        }));
        return (
          <div className="rounded-lg border">
            <p className="border-b bg-muted/40 p-2 text-sm font-medium">租金上下浮动 20% 的净收益率</p>
            <ul className="grid grid-cols-2 gap-x-4 gap-y-1 p-3 text-sm sm:grid-cols-5">
              {rows.map((row) => (
                <li key={row.factor} className="tabular-nums text-muted-foreground">
                  {money(rent * row.factor)}/月 → {row.netYield.toFixed(2)}%
                </li>
              ))}
            </ul>
            <p className="px-3 pb-2 text-xs text-muted-foreground">净收益率低于贷款利率时，杠杆在放大亏损。</p>
          </div>
        );
      }}
      resetLabel="重置"
    />
  );
}
