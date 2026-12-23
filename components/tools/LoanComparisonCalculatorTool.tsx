"use client";

/** Side-by-side loan offers: payment, total interest, and which one wins. */

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { compareLoans } from "@/lib/tools-kit/finance-plan";

interface Row {
  id: number;
  name: string;
  principal: string;
  rate: string;
  years: string;
}

const START: Row[] = [
  { id: 1, name: "银行 A", principal: "300000", rate: "4.2", years: "20" },
  { id: 2, name: "银行 B", principal: "300000", rate: "3.85", years: "20" },
  { id: 3, name: "银行 C", principal: "300000", rate: "3.6", years: "30" },
];

function money(value: number): string {
  if (!Number.isFinite(value)) return "—";
  return value.toLocaleString("zh-CN", { maximumFractionDigits: 2 });
}

export default function LoanComparisonCalculatorTool() {
  const [rows, setRows] = useState<Row[]>(START);

  const offers = rows.map((row) => ({
    name: row.name,
    principal: Number(row.principal),
    annualRatePercent: Number(row.rate),
    months: Math.round(Number(row.years) * 12),
  }));
  const results = compareLoans(offers);

  function update(id: number, patch: Partial<Row>) {
    setRows((current) => current.map((row) => (row.id === id ? { ...row, ...patch } : row)));
  }

  return (
    <div className="space-y-4">
      <div className="overflow-x-auto rounded-lg border">
        <table className="w-full min-w-[640px] text-sm">
          <thead className="bg-muted/50 text-left">
            <tr>
              <th className="p-2 font-medium">方案</th>
              <th className="p-2 font-medium">本金</th>
              <th className="p-2 font-medium">年利率 %</th>
              <th className="p-2 font-medium">年限</th>
              <th className="p-2 font-medium">月供</th>
              <th className="p-2 font-medium">利息总额</th>
              <th className="p-2 font-medium" />
            </tr>
          </thead>
          <tbody>
            {rows.map((row, index) => {
              const result = results[index];
              return (
                <tr key={row.id} className="border-t">
                  <td className="p-2">
                    <input
                      className="h-9 w-28 rounded-md border bg-background px-2"
                      value={row.name}
                      onChange={(event) => update(row.id, { name: event.target.value })}
                      aria-label="方案名"
                    />
                  </td>
                  <td className="p-2">
                    <input
                      className="h-9 w-28 rounded-md border bg-background px-2 tabular-nums"
                      value={row.principal}
                      inputMode="decimal"
                      onChange={(event) => update(row.id, { principal: event.target.value })}
                      aria-label="本金"
                    />
                  </td>
                  <td className="p-2">
                    <input
                      className="h-9 w-20 rounded-md border bg-background px-2 tabular-nums"
                      value={row.rate}
                      inputMode="decimal"
                      onChange={(event) => update(row.id, { rate: event.target.value })}
                      aria-label="年利率"
                    />
                  </td>
                  <td className="p-2">
                    <input
                      className="h-9 w-20 rounded-md border bg-background px-2 tabular-nums"
                      value={row.years}
                      inputMode="decimal"
                      onChange={(event) => update(row.id, { years: event.target.value })}
                      aria-label="年限"
                    />
                  </td>
                  <td className="p-2 tabular-nums">{result ? money(result.payment) : "—"}</td>
                  <td className={`p-2 tabular-nums ${result?.best ? "font-medium text-emerald-600" : ""}`}>
                    {result ? money(result.totalInterest) : "—"}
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
              );
            })}
          </tbody>
        </table>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <Button
          variant="outline"
          size="sm"
          onClick={() =>
            setRows((current) => [
              ...current,
              { id: Math.max(0, ...current.map((row) => row.id)) + 1, name: `方案 ${current.length + 1}`, principal: "300000", rate: "4", years: "20" },
            ])
          }
        >
          添加方案
        </Button>
        <Button variant="ghost" size="sm" onClick={() => setRows(START)}>
          重置
        </Button>
      </div>

      {results.length > 1 ? (
        <div className="rounded-lg border p-3 text-sm">
          <p className="font-medium">最低利息：{results.filter((row) => row.best).map((row) => row.name).join("、")}</p>
          <p className="mt-1 text-muted-foreground">
            最贵与最便宜相差 {money(Math.max(...results.map((row) => row.totalInterest)) - Math.min(...results.map((row) => row.totalInterest)))} 元利息。
            月供最低的往往不是利息最少的，期限拉长会把月供压下去而把利息推上来。
          </p>
        </div>
      ) : (
        <p className="text-sm text-muted-foreground">至少填两个有效方案才能比较。</p>
      )}
    </div>
  );
}
