"use client";

/** Monthly budget: needs, wants and savings against take-home income. */

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { budgetPlan, type BudgetKind } from "@/lib/tools-kit/finance-plan";

interface Row {
  id: number;
  name: string;
  amount: string;
  kind: BudgetKind;
}

const KINDS: { value: BudgetKind; label: string }[] = [
  { value: "need", label: "必需" },
  { value: "want", label: "想要" },
  { value: "save", label: "储蓄" },
];

const START: Row[] = [
  { id: 1, name: "房租/房贷", amount: "4000", kind: "need" },
  { id: 2, name: "水电燃气", amount: "400", kind: "need" },
  { id: 3, name: "吃饭", amount: "1800", kind: "need" },
  { id: 4, name: "娱乐出行", amount: "900", kind: "want" },
  { id: 5, name: "定投储蓄", amount: "2000", kind: "save" },
];

const KIND_STYLE: Record<BudgetKind, string> = {
  need: "bg-sky-500",
  want: "bg-amber-500",
  save: "bg-emerald-500",
};

function money(value: number): string {
  if (!Number.isFinite(value)) return "—";
  return value.toLocaleString("zh-CN", { maximumFractionDigits: 2 });
}

export default function MonthlyBudgetCalculatorTool() {
  const [income, setIncome] = useState("10000");
  const [rows, setRows] = useState<Row[]>(START);

  const plan = budgetPlan(Number(income), rows.map((row) => ({ name: row.name, amount: Number(row.amount), kind: row.kind })));

  function update(id: number, patch: Partial<Row>) {
    setRows((current) => current.map((row) => (row.id === id ? { ...row, ...patch } : row)));
  }

  return (
    <div className="space-y-4">
      <label className="flex flex-wrap items-center gap-3 text-sm">
        <span className="text-muted-foreground">税后月收入</span>
        <input
          className="h-9 w-32 rounded-md border bg-background px-2 tabular-nums"
          value={income}
          inputMode="decimal"
          onChange={(event) => setIncome(event.target.value)}
          aria-label="月收入"
        />
        <span className={plan.overBudget ? "text-destructive" : "text-muted-foreground"}>
          {plan.overBudget ? `超支 ${money(-plan.remaining)}` : `可剩 ${money(plan.remaining)}`}
        </span>
      </label>

      <div className="space-y-2">
        <div className="flex h-4 w-full overflow-hidden rounded-full border bg-muted">
          {(["need", "want", "save"] as const).map((kind) => {
            const percent = Math.min(100, plan.shares[kind === "save" ? "save" : kind]);
            return <span key={kind} className={KIND_STYLE[kind]} style={{ width: `${percent}%` }} />;
          })}
        </div>
        <ul className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted-foreground">
          <li>必需 {money(plan.needs)}（{plan.shares.need.toFixed(0)}%）</li>
          <li>想要 {money(plan.wants)}（{plan.shares.want.toFixed(0)}%）</li>
          <li>储蓄 {money(plan.savings)}（{plan.shares.save.toFixed(0)}%）</li>
        </ul>
      </div>

      <div className="overflow-x-auto rounded-lg border">
        <table className="w-full min-w-[520px] text-sm">
          <thead className="bg-muted/50 text-left">
            <tr>
              <th className="p-2 font-medium">项目</th>
              <th className="p-2 font-medium">金额</th>
              <th className="p-2 font-medium">类别</th>
              <th className="p-2 font-medium" />
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => (
              <tr key={row.id} className="border-t">
                <td className="p-2">
                  <input
                    className="h-9 w-full rounded-md border bg-background px-2"
                    value={row.name}
                    onChange={(event) => update(row.id, { name: event.target.value })}
                    aria-label="项目名"
                  />
                </td>
                <td className="p-2">
                  <input
                    className="h-9 w-28 rounded-md border bg-background px-2 tabular-nums"
                    value={row.amount}
                    inputMode="decimal"
                    onChange={(event) => update(row.id, { amount: event.target.value })}
                    aria-label="金额"
                  />
                </td>
                <td className="p-2">
                  <select
                    className="h-9 rounded-md border bg-background px-2"
                    value={row.kind}
                    onChange={(event) => update(row.id, { kind: event.target.value as BudgetKind })}
                    aria-label="类别"
                  >
                    {KINDS.map((kind) => (
                      <option key={kind.value} value={kind.value}>
                        {kind.label}
                      </option>
                    ))}
                  </select>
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

      <div className="flex flex-wrap items-center gap-2">
        <Button
          variant="outline"
          size="sm"
          onClick={() =>
            setRows((current) => [...current, { id: Math.max(0, ...current.map((row) => row.id)) + 1, name: "", amount: "", kind: "want" }])
          }
        >
          添加项目
        </Button>
        <Button variant="ghost" size="sm" onClick={() => setRows(START)}>
          重置
        </Button>
      </div>

      <p className="text-xs text-muted-foreground">
        常见配比是必需 50%、想要 30%、储蓄 20%。这里只做归类求和，不评判你的分配是否合理。
      </p>
    </div>
  );
}
