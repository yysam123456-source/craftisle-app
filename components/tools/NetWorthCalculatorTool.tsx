"use client";

/** Net worth: assets against liabilities, with the concentration called out. */

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { netWorth, type BalanceKind } from "@/lib/tools-kit/finance-plan";

interface Row {
  id: number;
  name: string;
  amount: string;
  kind: BalanceKind;
}

const START: Row[] = [
  { id: 1, name: "活期与货币基金", amount: "80000", kind: "asset" },
  { id: 2, name: "股票/基金", amount: "120000", kind: "asset" },
  { id: 3, name: "自住房产", amount: "1800000", kind: "asset" },
  { id: 4, name: "房贷余额", amount: "900000", kind: "liability" },
  { id: 5, name: "信用卡待还", amount: "6000", kind: "liability" },
];

function money(value: number): string {
  if (!Number.isFinite(value)) return "—";
  return Math.round(value).toLocaleString("zh-CN");
}

export default function NetWorthCalculatorTool() {
  const [rows, setRows] = useState<Row[]>(START);
  const sheet = netWorth(rows.map((row) => ({ name: row.name, amount: Number(row.amount), kind: row.kind })));

  function update(id: number, patch: Partial<Row>) {
    setRows((current) => current.map((row) => (row.id === id ? { ...row, ...patch } : row)));
  }

  return (
    <div className="space-y-4">
      <ul className="grid grid-cols-2 gap-3 text-sm sm:grid-cols-4">
        <li className="rounded-lg border p-3">
          <p className="text-xs text-muted-foreground">总资产</p>
          <p className="mt-1 text-lg font-medium tabular-nums">{money(sheet.assets)}</p>
        </li>
        <li className="rounded-lg border p-3">
          <p className="text-xs text-muted-foreground">总负债</p>
          <p className="mt-1 text-lg font-medium tabular-nums">{money(sheet.liabilities)}</p>
        </li>
        <li className="rounded-lg border p-3">
          <p className="text-xs text-muted-foreground">净资产</p>
          <p className={`mt-1 text-lg font-medium tabular-nums ${sheet.net < 0 ? "text-destructive" : ""}`}>{money(sheet.net)}</p>
        </li>
        <li className="rounded-lg border p-3">
          <p className="text-xs text-muted-foreground">负债率</p>
          <p className="mt-1 text-lg font-medium tabular-nums">{(sheet.debtRatio * 100).toFixed(1)}%</p>
        </li>
      </ul>

      <div className="overflow-x-auto rounded-lg border">
        <table className="w-full min-w-[520px] text-sm">
          <thead className="bg-muted/50 text-left">
            <tr>
              <th className="p-2 font-medium">项目</th>
              <th className="p-2 font-medium">金额</th>
              <th className="p-2 font-medium">资产/负债</th>
              <th className="p-2 font-medium">占比</th>
              <th className="p-2 font-medium" />
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => {
              const amount = Number(row.amount);
              const base = row.kind === "asset" ? sheet.assets : sheet.liabilities;
              return (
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
                      className="h-9 w-32 rounded-md border bg-background px-2 tabular-nums"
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
                      onChange={(event) => update(row.id, { kind: event.target.value as BalanceKind })}
                      aria-label="类型"
                    >
                      <option value="asset">资产</option>
                      <option value="liability">负债</option>
                    </select>
                  </td>
                  <td className="p-2 tabular-nums text-muted-foreground">
                    {base > 0 && Number.isFinite(amount) ? `${((amount / base) * 100).toFixed(1)}%` : "—"}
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
          onClick={() => setRows((current) => [...current, { id: Math.max(0, ...current.map((row) => row.id)) + 1, name: "", amount: "", kind: "asset" }])}
        >
          添加一行
        </Button>
        <Button variant="ghost" size="sm" onClick={() => setRows(START)}>
          重置
        </Button>
      </div>

      {sheet.largestAsset ? (
        <p className="text-xs text-muted-foreground">
          最大资产：{sheet.largestAsset.name}（{money(sheet.largestAsset.amount)}，占总资产
          {((sheet.largestAsset.amount / sheet.assets) * 100).toFixed(0)}%）。
          {sheet.largestLiability ? `最大负债：${sheet.largestLiability.name}（${money(sheet.largestLiability.amount)}）。` : ""}
          房产占大头时，净资产高但流动性低，别把它当成能随时动用的钱。
        </p>
      ) : null}
    </div>
  );
}
