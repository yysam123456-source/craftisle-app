"use client";

/** Shared trip or household expenses: who paid, who shared, who owes whom. */

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { settleGroup } from "@/lib/tools-kit/finance-more";

interface Expense {
  id: number;
  payer: string;
  amount: string;
  participants: string[];
}

const MEMBERS = ["我", "小林", "阿May", "老周"];

const START: Expense[] = [
  { id: 1, payer: "我", amount: "680", participants: [...MEMBERS] },
  { id: 2, payer: "小林", amount: "240", participants: ["我", "小林"] },
  { id: 3, payer: "阿May", amount: "90", participants: ["阿May", "老周"] },
];

function money(value: number): string {
  return value.toLocaleString("zh-CN", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

export default function GroupExpenseCalculatorTool() {
  const [membersText, setMembersText] = useState(MEMBERS.join("、"));
  const [rows, setRows] = useState<Expense[]>(START);

  const members = membersText
    .split(/[、,，\s]+/)
    .map((name) => name.trim())
    .filter(Boolean);

  const settlement = settleGroup(
    members,
    rows.map((row) => ({
      payer: row.payer,
      amount: Number(row.amount),
      participants: row.participants.filter((name) => members.includes(name)),
    })),
  );

  function update(id: number, patch: Partial<Expense>) {
    setRows((current) => current.map((row) => (row.id === id ? { ...row, ...patch } : row)));
  }

  function toggleParticipant(row: Expense, name: string) {
    const next = row.participants.includes(name)
      ? row.participants.filter((item) => item !== name)
      : [...row.participants, name];
    update(row.id, { participants: next });
  }

  return (
    <div className="space-y-4">
      <label className="flex flex-wrap items-center gap-3 text-sm">
        <span className="text-muted-foreground">参与人</span>
        <input
          className="h-9 flex-1 min-w-[240px] rounded-md border bg-background px-2"
          value={membersText}
          onChange={(event) => setMembersText(event.target.value)}
          aria-label="参与人"
        />
        <span className="text-xs text-muted-foreground">用顿号或逗号分隔</span>
      </label>

      <div className="space-y-2">
        {rows.map((row) => (
          <div key={row.id} className="rounded-lg border p-2">
            <div className="flex flex-wrap items-center gap-2 text-sm">
              <select
                className="h-9 rounded-md border bg-background px-2"
                value={row.payer}
                onChange={(event) => update(row.id, { payer: event.target.value })}
                aria-label="付款人"
              >
                {members.map((name) => (
                  <option key={name} value={name}>
                    {name} 付
                  </option>
                ))}
              </select>
              <input
                className="h-9 w-28 rounded-md border bg-background px-2 tabular-nums"
                value={row.amount}
                inputMode="decimal"
                onChange={(event) => update(row.id, { amount: event.target.value })}
                aria-label="金额"
              />
              <span className="text-xs text-muted-foreground">参与：</span>
              <div className="flex flex-wrap gap-1">
                {members.map((name) => {
                  const on = row.participants.includes(name);
                  return (
                    <button
                      key={name}
                      type="button"
                      onClick={() => toggleParticipant(row, name)}
                      className={`rounded-full border px-2 py-1 text-xs ${on ? "bg-primary text-primary-foreground" : "bg-background text-muted-foreground"}`}
                      aria-pressed={on}
                    >
                      {name}
                    </button>
                  );
                })}
              </div>
              <Button
                variant="ghost"
                size="sm"
                className="ml-auto"
                onClick={() => setRows((current) => (current.length > 1 ? current.filter((item) => item.id !== row.id) : current))}
              >
                删除
              </Button>
            </div>
          </div>
        ))}
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <Button
          variant="outline"
          size="sm"
          onClick={() =>
            setRows((current) => [
              ...current,
              { id: Math.max(0, ...current.map((row) => row.id)) + 1, payer: members[0] ?? "", amount: "", participants: [...members] },
            ])
          }
        >
          添加支出
        </Button>
        <Button variant="ghost" size="sm" onClick={() => setRows(START)}>
          重置
        </Button>
        <span className="text-sm text-muted-foreground">总支出 {money(settlement.total)}</span>
      </div>

      <div className="grid gap-3 sm:grid-cols-2">
        <div className="rounded-lg border">
          <p className="border-b bg-muted/40 p-2 text-sm font-medium">各自账目</p>
          <ul className="space-y-1 p-3 text-sm">
            {members.map((name) => {
              const balance = settlement.balances[name] ?? 0;
              return (
                <li key={name} className="flex justify-between tabular-nums">
                  <span>{name}</span>
                  <span className={balance > 0.005 ? "text-emerald-600" : balance < -0.005 ? "text-destructive" : "text-muted-foreground"}>
                    付 {money(settlement.paid[name] ?? 0)} · 摊 {money(settlement.owed[name] ?? 0)} ·{" "}
                    {balance > 0.005 ? `应收 ${money(balance)}` : balance < -0.005 ? `应付 ${money(-balance)}` : "两清"}
                  </span>
                </li>
              );
            })}
          </ul>
        </div>

        <div className="rounded-lg border">
          <p className="border-b bg-muted/40 p-2 text-sm font-medium">结清方案（{settlement.transfers.length} 笔）</p>
          {settlement.transfers.length ? (
            <ul className="space-y-1 p-3 text-sm tabular-nums">
              {settlement.transfers.map((transfer, index) => (
                <li key={`${transfer.from}-${transfer.to}-${index}`}>
                  {transfer.from} → {transfer.to}：{money(transfer.amount)} 元
                </li>
              ))}
            </ul>
          ) : (
            <p className="p-3 text-sm text-muted-foreground">当前没有需要结清的差额。</p>
          )}
        </div>
      </div>

      <p className="text-xs text-muted-foreground">
        先按人头平摊每笔支出，再用最少的转账结清；付款人自己在参与者里时也算一份。
      </p>
    </div>
  );
}
