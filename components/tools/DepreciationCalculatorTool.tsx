"use client";

/** Depreciation: straight line, declining balance and sum-of-years side by side. */

import { FieldCalcShell } from "@/components/tools/shells/FieldCalcShell";
import { decliningBalance, straightLine, sumOfYearsDigits, type DepResult } from "@/lib/tools-kit/finance-calc2";
import { fail, ok, type FieldSpec, type ResultRow, type ToolOutcome } from "@/lib/tools-kit/types";

const fields: FieldSpec[] = [
  { kind: "number", key: "cost", label: "原值", placeholder: "100000", hint: "购入成本" },
  { kind: "number", key: "salvage", label: "残值", placeholder: "10000", hint: "报废时可收回的金额" },
  { kind: "number", key: "lifeYears", label: "使用年限", placeholder: "5" },
  {
    kind: "select",
    key: "method",
    label: "折旧方法",
    options: [
      { value: "straight", label: "直线法" },
      { value: "declining", label: "余额递减法（双倍）" },
      { value: "syd", label: "年数总和法" },
    ],
  },
];

function money(value: number): string {
  return value.toLocaleString("zh-CN", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

function schedule(values: Record<string, string>): DepResult | null {
  const cost = Number(values.cost);
  const salvage = Number(values.salvage || 0);
  const life = Number(values.lifeYears);
  if (!Number.isFinite(cost) || cost <= 0) return null;
  if (!Number.isFinite(salvage) || salvage < 0 || salvage >= cost) return null;
  if (!Number.isFinite(life) || life < 1 || life > 50) return null;
  if (values.method === "declining") return decliningBalance({ cost, salvage, lifeYears: life });
  if (values.method === "syd") return sumOfYearsDigits({ cost, salvage, lifeYears: life });
  return straightLine({ cost, salvage, lifeYears: life });
}

function compute(values: Record<string, string>): ToolOutcome<ResultRow[]> {
  const cost = Number(values.cost);
  const salvage = Number(values.salvage || 0);
  const life = Number(values.lifeYears);

  if (!Number.isFinite(cost) || cost <= 0) return fail("原值要填大于 0 的数字。");
  if (!Number.isFinite(salvage) || salvage < 0) return fail("残值不能为负。");
  if (salvage >= cost) return fail("残值要小于原值，否则没有可折旧部分。");
  if (!Number.isFinite(life) || life < 1 || life > 50) return fail("使用年限要在 1 到 50 年之间。");

  const result = schedule(values);
  if (!result) return fail("参数无法组成折旧表，检查残值与年限。");

  const label = result.method === "straight-line" ? "直线法" : result.method === "declining" ? "余额递减法" : "年数总和法";
  return ok([
    { label: "方法", value: label },
    { label: "首年折旧", value: money(result.firstYearDepreciation) },
    { label: "末年折旧", value: money(result.rows[result.rows.length - 1].depreciation) },
    { label: "折旧总额", value: money(result.totalDepreciation) },
    { label: "末年账面", value: money(result.rows[result.rows.length - 1].bookValue) },
    {
      label: "年均折旧",
      value: money(result.totalDepreciation / result.rows.length),
      hint: "递减法下前高后低，年均值只作参考",
    },
  ]);
}

function ScheduleFootnote({ values }: { values: Record<string, string> }) {
  const result = schedule(values);
  if (!result) return null;
  return (
    <div className="rounded-lg border">
      <p className="border-b bg-muted/40 p-2 text-sm font-medium">逐年折旧与账面价值</p>
      <div className="max-h-72 overflow-auto">
        <table className="w-full text-sm tabular-nums">
          <thead className="sticky top-0 bg-muted/60 text-left">
            <tr>
              <th className="p-2 font-medium">年</th>
              <th className="p-2 font-medium">本年折旧</th>
              <th className="p-2 font-medium">期末账面</th>
            </tr>
          </thead>
          <tbody>
            {result.rows.map((row) => (
              <tr key={row.year} className="border-t">
                <td className="p-2">{row.year}</td>
                <td className="p-2">{money(row.depreciation)}</td>
                <td className="p-2">{money(row.bookValue)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

export default function DepreciationCalculatorTool() {
  return (
    <FieldCalcShell
      fields={fields}
      initialValues={{ cost: "100000", salvage: "10000", lifeYears: "5", method: "straight" }}
      compute={compute}
      resultLabel="折旧结果"
      footnote={(values) => <ScheduleFootnote values={values} />}
      resetLabel="重置"
    />
  );
}
