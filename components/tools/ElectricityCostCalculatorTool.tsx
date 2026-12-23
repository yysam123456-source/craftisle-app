"use client";

/** Appliance running cost from wattage, hours and the tariff. */

import { FieldCalcShell } from "@/components/tools/shells/FieldCalcShell";
import { electricityCost } from "@/lib/tools-kit/finance-calc2";
import { fail, ok, type FieldSpec, type ResultRow, type ToolOutcome } from "@/lib/tools-kit/types";

const fields: FieldSpec[] = [
  { kind: "number", key: "watts", label: "功率（瓦）", placeholder: "2000", hint: "铭牌上的额定功率" },
  { kind: "number", key: "hoursPerDay", label: "每天使用（小时）", placeholder: "2", step: 0.1 },
  { kind: "number", key: "days", label: "统计天数", placeholder: "30" },
  { kind: "number", key: "rate", label: "电价（元/度）", placeholder: "0.6", step: 0.01, hint: "1 度 = 1 kWh" },
];

const PRESETS = [
  { name: "空调 1200W", watts: 1200 },
  { name: "电热水器 2000W", watts: 2000 },
  { name: "冰箱 150W", watts: 150 },
  { name: "笔记本 65W", watts: 65 },
  { name: "路由器 10W", watts: 10 },
];

function money(value: number): string {
  return value.toLocaleString("zh-CN", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

function compute(values: Record<string, string>): ToolOutcome<ResultRow[]> {
  const watts = Number(values.watts);
  const hoursPerDay = Number(values.hoursPerDay);
  const days = Number(values.days);
  const rate = Number(values.rate);

  if (!Number.isFinite(watts) || watts <= 0) return fail("功率要填大于 0 的瓦数。");
  if (!Number.isFinite(hoursPerDay) || hoursPerDay <= 0 || hoursPerDay > 24) return fail("每天使用小时要在 0–24 之间。");
  if (!Number.isFinite(days) || days <= 0 || days > 366) return fail("统计天数要在 1–366 之间。");
  if (!Number.isFinite(rate) || rate <= 0) return fail("电价要填大于 0 的数字。");

  const result = electricityCost({ watts, hoursPerDay, days, ratePerKwh: rate });
  return ok([
    { label: "耗电量", value: `${result.kwh.toFixed(2)} 度` },
    { label: "费用", value: `${money(result.cost)} 元` },
    { label: "每天", value: `${result.kwhPerDay.toFixed(2)} 度 · ${money(result.costPerDay)} 元` },
    { label: "按月估算", value: `${money(result.monthlyCost)} 元`, hint: "按 30.44 天/月" },
    { label: "按年估算", value: `${money(result.yearlyCost)} 元` },
    { label: "每度成本", value: `${money(rate)} 元` },
  ]);
}

export default function ElectricityCostCalculatorTool() {
  return (
    <FieldCalcShell
      fields={fields}
      initialValues={{ watts: "2000", hoursPerDay: "2", days: "30", rate: "0.6" }}
      compute={compute}
      resultLabel="用电成本"
      footnote={(values) => {
        const rate = Number(values.rate);
        const hours = Number(values.hoursPerDay);
        if (!Number.isFinite(rate) || rate <= 0 || !Number.isFinite(hours) || hours <= 0) return null;
        return (
          <div className="rounded-lg border">
            <p className="border-b bg-muted/40 p-2 text-sm font-medium">常见电器每月电费（同样 {hours} 小时/天，{rate} 元/度）</p>
            <ul className="grid grid-cols-1 gap-x-4 gap-y-1 p-3 text-sm sm:grid-cols-2">
              {PRESETS.map((preset) => {
                const cost = electricityCost({ watts: preset.watts, hoursPerDay: hours, days: 30.44, ratePerKwh: rate }).cost;
                return (
                  <li key={preset.name} className="flex justify-between tabular-nums text-muted-foreground">
                    <span>{preset.name}</span>
                    <span>{money(cost)} 元</span>
                  </li>
                );
              })}
            </ul>
          </div>
        );
      }}
      resetLabel="重置"
    />
  );
}
