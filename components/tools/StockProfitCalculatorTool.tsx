"use client";

/** Share sale result after fees, dividends and tax, plus the break-even price. */

import { FieldCalcShell } from "@/components/tools/shells/FieldCalcShell";
import { stockProfit } from "@/lib/tools-kit/finance-more";
import { fail, ok, type FieldSpec, type ResultRow, type ToolOutcome } from "@/lib/tools-kit/types";

const fields: FieldSpec[] = [
  { kind: "number", key: "buy", label: "买入价", placeholder: "10", step: 0.001 },
  { kind: "number", key: "sell", label: "卖出价", placeholder: "12.5", step: 0.001 },
  { kind: "number", key: "shares", label: "股数", placeholder: "2000" },
  { kind: "number", key: "buyFee", label: "买入费用", placeholder: "5", step: 0.01, hint: "佣金等，可填 0" },
  { kind: "number", key: "sellFee", label: "卖出费用", placeholder: "5", step: 0.01, hint: "佣金加印花税" },
  { kind: "number", key: "dividend", label: "每股分红", placeholder: "0.5", step: 0.001, hint: "持有期间收到的，没有填 0" },
  { kind: "number", key: "tax", label: "税率（%）", placeholder: "20", step: 0.1, hint: "资本利得或股息税率" },
];

function money(value: number): string {
  if (!Number.isFinite(value)) return "—";
  return value.toLocaleString("zh-CN", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

function compute(values: Record<string, string>): ToolOutcome<ResultRow[]> {
  const buyPrice = Number(values.buy);
  const sellPrice = Number(values.sell);
  const shares = Number(values.shares);
  const buyFee = Number(values.buyFee || 0);
  const sellFee = Number(values.sellFee || 0);
  const dividend = Number(values.dividend || 0);
  const tax = Number(values.tax || 0);

  if (!Number.isFinite(buyPrice) || buyPrice <= 0) return fail("买入价要填大于 0 的数字。");
  if (!Number.isFinite(sellPrice) || sellPrice < 0) return fail("卖出价不能为负。");
  if (!Number.isFinite(shares) || shares <= 0) return fail("股数要填大于 0 的数字。");
  if (!Number.isFinite(buyFee) || buyFee < 0 || !Number.isFinite(sellFee) || sellFee < 0) return fail("费用不能为负。");
  if (!Number.isFinite(tax) || tax < 0 || tax > 60) return fail("税率要在 0–60% 之间。");

  const result = stockProfit({
    buyPrice,
    sellPrice,
    shares,
    buyFee,
    sellFee,
    dividendPerShare: dividend,
    taxPercent: tax,
  });

  return ok([
    { label: "净盈亏", value: money(result.netProfit), hint: result.netProfit >= 0 ? "扣除费用与税" : "亏损" },
    { label: "收益率", value: `${result.roiPercent.toFixed(2)}%` },
    { label: "毛盈亏", value: money(result.grossProfit) },
    { label: "税费", value: money(result.tax) },
    { label: "买入成本", value: money(result.cost) },
    { label: "卖出所得", value: money(result.proceeds) },
    { label: "保本价", value: money(result.breakEvenPrice), hint: "刚好不赚不亏的卖出价" },
    { label: "分红收入", value: money(result.dividendIncome) },
  ]);
}

export default function StockProfitCalculatorTool() {
  return (
    <FieldCalcShell
      fields={fields}
      initialValues={{ buy: "10", sell: "12.5", shares: "2000", buyFee: "5", sellFee: "5", dividend: "0.5", tax: "20" }}
      compute={compute}
      resultLabel="交易结果"
      footnote={(values) => {
        const buyPrice = Number(values.buy);
        const shares = Number(values.shares);
        const sellFee = Number(values.sellFee || 0);
        const tax = Number(values.tax || 0);
        if (!Number.isFinite(buyPrice) || buyPrice <= 0 || !Number.isFinite(shares) || shares <= 0) return null;

        const base = buyPrice * shares + Number(values.buyFee || 0);
        const rows = [0, 5, 10, 20, 30].map((percent) => {
          const price = buyPrice * (1 + percent / 100);
          const result = stockProfit({
            buyPrice,
            sellPrice: price,
            shares,
            buyFee: Number(values.buyFee || 0),
            sellFee,
            dividendPerShare: Number(values.dividend || 0),
            taxPercent: tax,
          });
          return { percent, price, net: result.netProfit };
        });
        return (
          <div className="rounded-lg border">
            <p className="border-b bg-muted/40 p-2 text-sm font-medium">不同涨幅下的净盈亏（成本 {money(base)}）</p>
            <ul className="grid grid-cols-2 gap-x-4 gap-y-1 p-3 text-sm sm:grid-cols-5">
              {rows.map((row) => (
                <li key={row.percent} className="tabular-nums text-muted-foreground">
                  +{row.percent}% → {money(row.net)}
                </li>
              ))}
            </ul>
            <p className="px-3 pb-2 text-xs text-muted-foreground">税率 {tax}% 已计入；实际券商费用结构可能更复杂。</p>
          </div>
        );
      }}
      resetLabel="重置"
    />
  );
}
