"use client";

/** Split a bill with tax and tip, and say who owes the odd cent. */

import { FieldCalcShell } from "@/components/tools/shells/FieldCalcShell";
import { splitBill } from "@/lib/tools-kit/finance-calc2";
import { fail, ok, type FieldSpec, type ResultRow, type ToolOutcome } from "@/lib/tools-kit/types";

const fields: FieldSpec[] = [
  { kind: "number", key: "subtotal", label: "账单金额", placeholder: "240", step: 0.01, hint: "税和小费按此金额计算" },
  { kind: "number", key: "taxPercent", label: "税率（%）", placeholder: "6", step: 0.1, hint: "没有就填 0" },
  { kind: "number", key: "tipPercent", label: "小费（%）", placeholder: "15", step: 0.5 },
  { kind: "number", key: "people", label: "人数", placeholder: "4", hint: "按整数人头平摊" },
];

function money(value: number): string {
  return value.toLocaleString("zh-CN", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

function compute(values: Record<string, string>): ToolOutcome<ResultRow[]> {
  const subtotal = Number(values.subtotal);
  const taxPercent = Number(values.taxPercent || 0);
  const tipPercent = Number(values.tipPercent || 0);
  const people = Number(values.people);

  if (!Number.isFinite(subtotal) || subtotal <= 0) return fail("账单金额要填大于 0 的数字。");
  if (!Number.isFinite(taxPercent) || taxPercent < 0) return fail("税率不能为负。");
  if (!Number.isFinite(tipPercent) || tipPercent < 0) return fail("小费比例不能为负。");
  if (!Number.isFinite(people) || people < 1 || people > 100) return fail("人数要在 1 到 100 之间。");

  const result = splitBill({ subtotal, taxPercent, tipPercent, people });
  return ok([
    { label: "每人应付", value: `${money(result.perPerson)}`, hint: "已按分取整" },
    { label: "合计", value: money(result.total) },
    { label: "其中税", value: money(result.tax) },
    { label: "其中小费", value: money(result.tip) },
    { label: "税额占比", value: `${((result.tax / result.total) * 100).toFixed(1)}%` },
    {
      label: "零头处理",
      value:
        result.leftoverCents === 0
          ? "刚好除尽"
          : result.leftoverCents > 0
            ? `每人少付 ${result.leftoverCents} 分，补进小费`
            : `每人多付 ${Math.abs(result.leftoverCents)} 分，退给付款人`,
    },
  ]);
}

export default function BillSplitterTool() {
  return (
    <FieldCalcShell
      fields={fields}
      initialValues={{ subtotal: "240", taxPercent: "6", tipPercent: "15", people: "4" }}
      compute={compute}
      resultLabel="分摊结果"
      footnote={(values) => {
        const subtotal = Number(values.subtotal);
        if (!Number.isFinite(subtotal) || subtotal <= 0) return null;
        const tip = Number(values.tipPercent || 0);
        const tax = Number(values.taxPercent || 0);
        return (
          <div className="rounded-lg border">
            <p className="border-b bg-muted/40 p-2 text-sm font-medium">换个小费比例看总额</p>
            <ul className="grid grid-cols-2 gap-x-4 gap-y-1 p-3 text-sm sm:grid-cols-4">
              {[0, 10, 15, 18, 20, 25].map((percent) => {
                const total = subtotal * (1 + tax / 100 + percent / 100);
                return (
                  <li key={percent} className="tabular-nums text-muted-foreground">
                    {percent}% → {money(total)}
                  </li>
                );
              })}
            </ul>
            <p className="px-3 pb-2 text-xs text-muted-foreground">当前小费 {tip}%，税 {tax}%</p>
          </div>
        );
      }}
      resetLabel="重置"
    />
  );
}
