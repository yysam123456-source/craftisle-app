"use client";

/** Stripe payout reconciliation: paste the balance transactions, check the payout total. */

import { useMemo, useState } from "react";
import { parsePayoutCsv, reconcilePayout } from "@/lib/tools-kit/payout";

const SAMPLE = [
  "id,description,amount,fee,net,currency",
  "txn_1,Charge,1200,-35.1,1164.9,usd",
  "txn_2,Charge,499,-14.79,484.21,usd",
  "txn_3,Refund,-100,0,-100,usd",
].join("\n");

function money(value: number, currency = ""): string {
  const text = value.toLocaleString("zh-CN", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  return currency ? `${text} ${currency}` : text;
}

export default function StripePayoutReconciliationTool() {
  const [csv, setCsv] = useState(SAMPLE);
  const [payout, setPayout] = useState("1549.11");

  const parsed = useMemo(() => parsePayoutCsv(csv), [csv]);
  const summary = useMemo(() => reconcilePayout(parsed.rows, Number(payout) || 0), [parsed.rows, payout]);
  const currency = summary.currencies[0] ?? "";

  function download() {
    const lines = ["label,amount,fee,net,currency", ...parsed.rows.map((row) => `${row.label},${row.amount},${row.fee},${row.net},${row.currency}`)];
    const blob = new Blob([lines.join("\n")], { type: "text/csv;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = "payout-reconciliation.csv";
    link.click();
    URL.revokeObjectURL(url);
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-end gap-3 text-sm">
        <label className="flex flex-col gap-1">
          <span className="text-xs text-muted-foreground">银行到账金额</span>
          <input
            className="h-9 w-40 rounded-md border bg-background px-2 tabular-nums"
            value={payout}
            onChange={(event) => setPayout(event.target.value)}
            inputMode="decimal"
          />
        </label>
        <button type="button" className="h-9 rounded-md border px-3 text-xs" onClick={download} disabled={!parsed.rows.length}>
          导出明细 CSV
        </button>
        <button type="button" className="h-9 rounded-md border px-3 text-xs" onClick={() => setCsv(SAMPLE)}>
          载入示例
        </button>
      </div>

      {parsed.issues.length ? (
        <p className="rounded-md border border-destructive/40 p-3 text-sm text-destructive">{parsed.issues.join(" ")}</p>
      ) : null}

      <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
        {[
          ["笔数", `${summary.count}`],
          ["毛额", money(summary.gross, currency)],
          ["手续费", money(summary.fees, currency)],
          ["净额", money(summary.net, currency)],
        ].map(([label, value]) => (
          <div key={label} className="rounded-md border p-3">
            <p className="text-xs text-muted-foreground">{label}</p>
            <p className="mt-0.5 text-sm font-medium tabular-nums">{value}</p>
          </div>
        ))}
      </div>

      <div className={`rounded-md border p-3 text-sm ${summary.balanced ? "" : "border-destructive/50"}`}>
        <p className="font-medium">
          核对结果：{summary.balanced ? "账实相符" : "存在差额"}
        </p>
        <p className="mt-1 text-muted-foreground tabular-nums">
          到账 {money(summary.payout, currency)} − 明细净额 {money(summary.net, currency)} = 差额 {money(summary.delta, currency)}
          {summary.averageFeePercent ? ` · 平均费率 ${summary.averageFeePercent.toFixed(2)}%` : ""}
        </p>
        {!summary.balanced ? (
          <p className="mt-1 text-xs text-muted-foreground">
            差额常见原因：跨币种手续费、退款与拒付单独结算、上一个结算周期的调整项，或明细导出漏了某个币种。
          </p>
        ) : null}
      </div>

      <div className="space-y-1">
        <p className="text-sm font-medium">明细 CSV（含 amount / fee / net / currency 列）</p>
        <textarea
          className="min-h-[180px] w-full rounded-md border bg-background p-2 font-mono text-xs"
          value={csv}
          onChange={(event) => setCsv(event.target.value)}
          spellCheck={false}
        />
      </div>

      <div className="overflow-x-auto rounded-md border">
        <table className="w-full min-w-[520px] text-sm">
          <thead className="bg-muted/40 text-xs text-muted-foreground">
            <tr>
              <th className="p-2 text-left font-medium">摘要</th>
              <th className="p-2 text-right font-medium">金额</th>
              <th className="p-2 text-right font-medium">手续费</th>
              <th className="p-2 text-right font-medium">净额</th>
              <th className="p-2 text-left font-medium">币种</th>
            </tr>
          </thead>
          <tbody>
            {parsed.rows.slice(0, 40).map((row, index) => (
              <tr key={`${row.label}-${index}`} className="border-t">
                <td className="max-w-[240px] truncate p-2 text-xs">{row.label || "—"}</td>
                <td className="p-2 text-right tabular-nums">{money(row.amount)}</td>
                <td className="p-2 text-right tabular-nums">{money(row.fee)}</td>
                <td className="p-2 text-right tabular-nums">{money(row.net)}</td>
                <td className="p-2 text-xs text-muted-foreground">{row.currency || "—"}</td>
              </tr>
            ))}
            {parsed.rows.length === 0 ? (
              <tr>
                <td colSpan={5} className="p-4 text-center text-xs text-muted-foreground">
                  粘贴 Stripe 余额交易导出（Dashboard → Payments → Export）即可核对。
                </td>
              </tr>
            ) : null}
          </tbody>
        </table>
      </div>

      <p className="text-xs text-muted-foreground">数据只在浏览器里计算，不会上传；表头按列名自动识别，列序不同也能读。</p>
    </div>
  );
}
