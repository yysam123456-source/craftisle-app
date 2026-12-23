"use client";

/** Unit price: compare pack sizes on one base so the cheaper shelf wins. */

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { compareUnitPrices, unitSavingPercent, type MeasureUnit, type UnitPriceItem } from "@/lib/tools-kit/finance-calc2";

interface Row {
  id: number;
  name: string;
  price: string;
  quantity: string;
  unit: MeasureUnit;
}

const UNITS: { value: MeasureUnit; label: string }[] = [
  { value: "g", label: "克" },
  { value: "kg", label: "千克" },
  { value: "ml", label: "毫升" },
  { value: "l", label: "升" },
  { value: "count", label: "个" },
];

const START: Row[] = [
  { id: 1, name: "大包装", price: "25.8", quantity: "1000", unit: "g" },
  { id: 2, name: "小包装", price: "9.9", quantity: "350", unit: "g" },
  { id: 3, name: "促销装", price: "19.9", quantity: "1.2", unit: "kg" },
];

const BASE_LABEL: Record<string, string> = { kg: "每千克", litre: "每升", item: "每个" };

function money(value: number): string {
  if (!Number.isFinite(value)) return "—";
  return value.toLocaleString("zh-CN", { minimumFractionDigits: 2, maximumFractionDigits: 3 });
}

export default function UnitPriceCalculatorTool() {
  const [rows, setRows] = useState<Row[]>(START);

  const items: UnitPriceItem[] = rows.map((row) => ({
    name: row.name || "未命名",
    price: Number(row.price),
    quantity: Number(row.quantity),
    unit: row.unit,
  }));
  const results = compareUnitPrices(items);
  const cheapest = results.find((row) => row.best);
  const dearest = results.length > 1 ? results.reduce((a, b) => (a.normalized >= b.normalized ? a : b)) : null;

  function update(id: number, patch: Partial<Row>) {
    setRows((current) => current.map((row) => (row.id === id ? { ...row, ...patch } : row)));
  }

  return (
    <div className="space-y-4">
      <div className="overflow-x-auto rounded-lg border">
        <table className="w-full min-w-[560px] text-sm">
          <thead className="bg-muted/50 text-left">
            <tr>
              <th className="p-2 font-medium">商品</th>
              <th className="p-2 font-medium">价格</th>
              <th className="p-2 font-medium">规格</th>
              <th className="p-2 font-medium">单位</th>
              <th className="p-2 font-medium">单价</th>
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
                      className="h-9 w-full rounded-md border bg-background px-2"
                      value={row.name}
                      onChange={(event) => update(row.id, { name: event.target.value })}
                      aria-label="商品名"
                    />
                  </td>
                  <td className="p-2">
                    <input
                      className="h-9 w-24 rounded-md border bg-background px-2 tabular-nums"
                      value={row.price}
                      inputMode="decimal"
                      onChange={(event) => update(row.id, { price: event.target.value })}
                      aria-label="价格"
                    />
                  </td>
                  <td className="p-2">
                    <input
                      className="h-9 w-24 rounded-md border bg-background px-2 tabular-nums"
                      value={row.quantity}
                      inputMode="decimal"
                      onChange={(event) => update(row.id, { quantity: event.target.value })}
                      aria-label="规格数量"
                    />
                  </td>
                  <td className="p-2">
                    <select
                      className="h-9 rounded-md border bg-background px-2"
                      value={row.unit}
                      onChange={(event) => update(row.id, { unit: event.target.value as MeasureUnit })}
                      aria-label="单位"
                    >
                      {UNITS.map((unit) => (
                        <option key={unit.value} value={unit.value}>
                          {unit.label}
                        </option>
                      ))}
                    </select>
                  </td>
                  <td className="p-2 tabular-nums">
                    {result ? (
                      <span className={result.best ? "font-medium text-emerald-600" : undefined}>
                        {money(result.normalized)} / {result.base === "litre" ? "L" : result.base === "kg" ? "kg" : "个"}
                      </span>
                    ) : (
                      <span className="text-muted-foreground">—</span>
                    )}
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
          onClick={() => setRows((current) => [...current, { id: Math.max(0, ...current.map((row) => row.id)) + 1, name: "", price: "", quantity: "1", unit: "count" }])}
        >
          添加一行
        </Button>
        <Button variant="ghost" size="sm" onClick={() => setRows(START)}>
          重置
        </Button>
      </div>

      {cheapest ? (
        <div className="rounded-lg border p-3 text-sm">
          <p className="font-medium">
            最划算：{cheapest.name}，{BASE_LABEL[cheapest.base]} {money(cheapest.normalized)}
          </p>
          {dearest && dearest !== cheapest ? (
            <p className="mt-1 text-muted-foreground">
              相比 {dearest.name} 便宜 {unitSavingPercent(dearest.normalized, cheapest.normalized).toFixed(1)}%
              （{BASE_LABEL[dearest.base]} {money(dearest.normalized)}）
            </p>
          ) : null}
          <p className="mt-2 text-xs text-muted-foreground">
            只和同一基准的行比较：重量比重量、容量比容量、件数比件数；包装里的赠品不计入。
          </p>
        </div>
      ) : (
        <p className="text-sm text-muted-foreground">填两行以上同基准的商品才能比较。</p>
      )}
    </div>
  );
}
