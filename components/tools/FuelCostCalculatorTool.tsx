"use client";

/** Trip fuel cost from distance, consumption and pump price. */

import { FieldCalcShell } from "@/components/tools/shells/FieldCalcShell";
import { fuelCost } from "@/lib/tools-kit/finance-calc2";
import { fail, ok, type FieldSpec, type ResultRow, type ToolOutcome } from "@/lib/tools-kit/types";

const fields: FieldSpec[] = [
  { kind: "number", key: "distance", label: "单程距离（公里）", placeholder: "120", step: 0.1 },
  { kind: "number", key: "consumption", label: "百公里油耗（升）", placeholder: "7.5", step: 0.1 },
  { kind: "number", key: "price", label: "油价（元/升）", placeholder: "7.8", step: 0.01 },
  {
    kind: "select",
    key: "roundTrip",
    label: "行程方式",
    options: [
      { value: "one", label: "单程" },
      { value: "round", label: "往返" },
    ],
  },
];

function money(value: number): string {
  return value.toLocaleString("zh-CN", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

function compute(values: Record<string, string>): ToolOutcome<ResultRow[]> {
  const distance = Number(values.distance);
  const consumption = Number(values.consumption);
  const price = Number(values.price);

  if (!Number.isFinite(distance) || distance <= 0) return fail("距离要填大于 0 的公里数。");
  if (!Number.isFinite(consumption) || consumption <= 0 || consumption > 100) return fail("百公里油耗要在 0–100 升之间。");
  if (!Number.isFinite(price) || price <= 0) return fail("油价要填大于 0 的数字。");

  const result = fuelCost({
    distanceKm: distance,
    litresPer100km: consumption,
    pricePerLitre: price,
    roundTrip: values.roundTrip === "round",
  });
  return ok([
    { label: "总里程", value: `${result.distanceKm.toFixed(1)} km` },
    { label: "耗油", value: `${result.litres.toFixed(2)} 升` },
    { label: "油费", value: `${money(result.cost)} 元` },
    { label: "每公里", value: `${result.costPerKm.toFixed(2)} 元` },
    { label: "每百公里油费", value: `${money(result.costPer100km)} 元` },
    { label: "行程方式", value: values.roundTrip === "round" ? "往返（距离 ×2）" : "单程" },
  ]);
}

export default function FuelCostCalculatorTool() {
  return (
    <FieldCalcShell
      fields={fields}
      initialValues={{ distance: "120", consumption: "7.5", price: "7.8", roundTrip: "round" }}
      compute={compute}
      resultLabel="油费结果"
      footnote={(values) => {
        const consumption = Number(values.consumption);
        const price = Number(values.price);
        if (!Number.isFinite(consumption) || consumption <= 0 || !Number.isFinite(price) || price <= 0) return null;
        const perKm = (consumption / 100) * price;
        return (
          <div className="rounded-lg border">
            <p className="border-b bg-muted/40 p-2 text-sm font-medium">不同油耗的每公里油钱（{price} 元/升）</p>
            <ul className="grid grid-cols-2 gap-x-4 gap-y-1 p-3 text-sm sm:grid-cols-5">
              {[5, 6, 7.5, 9, 11].map((value) => (
                <li key={value} className="tabular-nums text-muted-foreground">
                  {value} L/100km → {((value / 100) * price).toFixed(2)} 元
                </li>
              ))}
            </ul>
            <p className="px-3 pb-2 text-xs text-muted-foreground">当前 {consumption} L/100km，即每公里 {perKm.toFixed(2)} 元</p>
          </div>
        );
      }}
      resetLabel="重置"
    />
  );
}
