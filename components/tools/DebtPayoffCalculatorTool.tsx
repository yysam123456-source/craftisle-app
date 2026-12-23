"use client";

/** Debt payoff: avalanche against snowball, with the order they clear. */

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { debtPayoffPlan, type Debt } from "@/lib/tools-kit/finance-more";

interface Row {
  id: number;
  name: string;
  balance: string;
  rate: string;
  minPayment: string;
}

const START: Row[] = [
  { id: 1, name: "信用卡", balance: "18000", rate: "18.25", minPayment: "900" },
  { id: 2, name: "消费贷", balance: "40000", rate: "7.2", minPayment: "1200" },
  { id: 3, name: "车贷", balance: "60000", rate: "4.5", minPayment: "1800" },
];

function money(value: number): string {
  if (!Number.isFinite(value)) return "—";
  return Math.round(value).toLocaleString("zh-CN");
}

function monthsText(months: number): string {
  const years = Math.floor(months / 12);
  const rest = months % 12;
  return years > 0 ? `${years} 年 ${rest} 个月` : `${rest} 个月`;
}

export default function DebtPayoffCalculatorTool() {
  const [rows, setRows] = useState<Row[]>(START);
  const [extra, setExtra] = useState("1000");

  const debts: Debt[] = rows.map((row) => ({
    name: row.name,
    balance: Number(row.balance),
    annualRatePercent: Number(row.rate),
    minPayment: Number(row.minPayment),
  }));
  const extraValue = Number(extra) || 0;
  const avalanche = debtPayoffPlan(debts, extraValue, "avalanche");
  const snowball = debtPayoffPlan(debts, extraValue, "snowball");
  const baseline = debtPayoffPlan(debts, 0, "avalanche");

  function update(id: number, patch: Partial<Row>) {
    setRows((current) => current.map((row) => (row.id === id ? { ...row, ...patch } : row)));
  }

  const cards = [
    { title: "雪崩法（先还高利率）", plan: avalanche, tone: "border-emerald-500/40" },
    { title: "雪球法（先还小余额）", plan: snowball, tone: "" },
  ];

  return (
    <div className="space-y-4">
      <div className="overflow-x-auto rounded-lg border">
        <table className="w-full min-w-[600px] text-sm">
          <thead className="bg-muted/50 text-left">
            <tr>
              <th className="p-2 font-medium">债务</th>
              <th className="p-2 font-medium">余额</th>
              <th className="p-2 font-medium">年利率 %</th>
              <th className="p-2 font-medium">最低月供</th>
              <th className="p-2 font-medium" />
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => (
              <tr key={row.id} className="border-t">
                <td className="p-2">
                  <input
                    className="h-9 w-32 rounded-md border bg-background px-2"
                    value={row.name}
                    onChange={(event) => update(row.id, { name: event.target.value })}
                    aria-label="债务名"
                  />
                </td>
                <td className="p-2">
                  <input
                    className="h-9 w-32 rounded-md border bg-background px-2 tabular-nums"
                    value={row.balance}
                    inputMode="decimal"
                    onChange={(event) => update(row.id, { balance: event.target.value })}
                    aria-label="余额"
                  />
                </td>
                <td className="p-2">
                  <input
                    className="h-9 w-24 rounded-md border bg-background px-2 tabular-nums"
                    value={row.rate}
                    inputMode="decimal"
                    onChange={(event) => update(row.id, { rate: event.target.value })}
                    aria-label="年利率"
                  />
                </td>
                <td className="p-2">
                  <input
                    className="h-9 w-28 rounded-md border bg-background px-2 tabular-nums"
                    value={row.minPayment}
                    inputMode="decimal"
                    onChange={(event) => update(row.id, { minPayment: event.target.value })}
                    aria-label="最低月供"
                  />
                </td>
                <td className="p-2">
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => setRows((current) => (current.length > 1 ? current.filter((item) => item.id !== row.id) : current))}
                  >
                    删除
                  </Button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="flex flex-wrap items-center gap-3 text-sm">
        <label className="flex items-center gap-2">
          <span className="text-muted-foreground">每月额外还款</span>
          <input
            className="h-9 w-28 rounded-md border bg-background px-2 tabular-nums"
            value={extra}
            inputMode="decimal"
            onChange={(event) => setExtra(event.target.value)}
            aria-label="额外还款"
          />
        </label>
        <Button variant="outline" size="sm" onClick={() => setRows((current) => [...current, { id: Math.max(0, ...current.map((row) => row.id)) + 1, name: "", balance: "", rate: "10", minPayment: "200" }])}>
          添加债务
        </Button>
        <Button variant="ghost" size="sm" onClick={() => setRows(START)}>
          重置
        </Button>
      </div>

      <div className="grid gap-3 sm:grid-cols-2">
        {cards.map(({ title, plan, tone }) => (
          <div key={title} className={`rounded-lg border p-3 text-sm ${tone}`}>
            <p className="font-medium">{title}</p>
            {plan.feasible ? (
              <>
                <p className="mt-1 tabular-nums">还清时间：{monthsText(plan.months)}</p>
                <p className="tabular-nums">利息合计：{money(plan.totalInterest)}</p>
                <p className="mt-1 text-xs text-muted-foreground">结清顺序：{plan.order.join(" → ")}</p>
              </>
            ) : (
              <p className="mt-1 text-destructive">最低还款覆盖不住利息，需要提高月供。</p>
            )}
          </div>
        ))}
      </div>

      {avalanche.feasible && snowball.feasible ? (
        <p className="text-xs text-muted-foreground">
          只还最低月供需要 {baseline.feasible ? monthsText(baseline.months) : "更久"}，
          加 {money(extraValue)} 元后雪崩法省息 {money(baseline.totalInterest - avalanche.totalInterest)} 元。
          两种顺序的差别通常不大，能不能坚持才是主因。
        </p>
      ) : null}
    </div>
  );
}
