"use client";

/** Business / financial / life calculators — data driven from lib/calculators.ts. */

import { useMemo, useState } from "react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import {
  FINANCIAL_CALCS, BUSINESS_CALCS, HEALTH_CALCS,
  type CalcResult,
} from "@/lib/calculators";

const FIELD_LABEL: Record<string, string> = {
  principal: "Principal", ratePct: "Rate (%)", years: "Years", contribution: "Contribution / period",
  begin: "Beginning value", end: "Ending value", annualRatePct: "Annual rate (%)", months: "Months",
  monthly: "Monthly contribution", present: "Present amount", gain: "Gain / sale price", cost: "Cost",
  revenue: "Revenue", cogs: "Cost of goods sold", fixedCost: "Fixed cost", price: "Unit price",
  variableCost: "Variable cost / unit", cash: "Cash", monthlyBurn: "Monthly burn",
  annualSalary: "Annual salary", hoursPerWeek: "Hours / week", amount: "Net amount",
  gross: "Gross amount", percent: "Discount (%)", original: "Original price",
  weightKg: "Weight (kg)", heightCm: "Height (cm)", age: "Age", waistCm: "Waist (cm)",
  neckCm: "Neck (cm)", bill: "Bill", tipPct: "Tip (%)", people: "People",
  distanceKm: "Distance (km)", consumptionL100km: "Consumption (L/100km)", pricePerL: "Price / L",
};

type Group = "financial" | "business" | "life";
type CalcItem = { id: string; label: string; fields: readonly string[]; sex?: boolean; fn: (...args: (number | string)[]) => CalcResult[] };
const GROUPS: { id: Group; label: string; items: readonly CalcItem[] }[] = [
  { id: "financial", label: "Financial", items: FINANCIAL_CALCS as unknown as readonly CalcItem[] },
  { id: "business", label: "Business", items: BUSINESS_CALCS as unknown as readonly CalcItem[] },
  { id: "life", label: "Life & practical", items: HEALTH_CALCS as unknown as readonly CalcItem[] },
];

export default function CalculatorsTool() {
  const [group, setGroup] = useState<Group>("financial");
  const [selected, setSelected] = useState<string>(FINANCIAL_CALCS[0].id);
  const [values, setValues] = useState<Record<string, string>>({});
  const [sex, setSex] = useState<"male" | "female">("male");

  const activeGroup = GROUPS.find((g) => g.id === group)!;
  const active = activeGroup.items.find((i) => i.id === selected) || activeGroup.items[0];

  const results = useMemo(() => {
    const args: (number | string)[] = active.fields.map((f) => Number(values[f] || 0));
    if (active.sex) args.push(sex);
    try {
      return active.fn(...args);
    } catch {
      return [];
    }
  }, [active, values, sex]);

  const switchGroup = (g: Group) => {
    const next = GROUPS.find((x) => x.id === g)!;
    setGroup(g);
    setSelected(next.items[0].id);
    setValues({});
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap gap-2">
        {GROUPS.map((g) => (
          <Button key={g.id} size="sm" variant={group === g.id ? "default" : "outline"} onClick={() => switchGroup(g.id)}>
            {g.label}
          </Button>
        ))}
      </div>

      <div className="grid gap-5 md:grid-cols-[280px_1fr]">
        <div className="space-y-1 rounded-xl border p-2">
          {activeGroup.items.map((item) => (
            <button
              key={item.id}
              onClick={() => { setSelected(item.id); setValues({}); }}
              className={`w-full rounded-lg px-3 py-2 text-left text-sm transition ${
                active.id === item.id ? "bg-primary text-primary-foreground" : "hover:bg-muted"
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>

        <div className="space-y-4 rounded-xl border p-4">
          <div className="flex flex-wrap items-center gap-2">
            <h3 className="text-lg font-semibold">{active.label}</h3>
            <Badge variant="outline">{active.fields.length} inputs</Badge>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            {active.fields.map((f) => (
              <label key={f} className="text-xs text-muted-foreground">
                {FIELD_LABEL[f] || f}
                <Input
                  type="number"
                  step="any"
                  value={values[f] ?? ""}
                  placeholder="0"
                  onChange={(e) => setValues((v) => ({ ...v, [f]: e.target.value }))}
                  className="mt-1"
                />
              </label>
            ))}
            {"sex" in active && active.sex && (
              <label className="text-xs text-muted-foreground">Sex
                <select value={sex} onChange={(e) => setSex(e.target.value as "male" | "female")}
                  className="mt-1 block rounded border bg-background px-2 py-2 text-sm">
                  <option value="male">Male</option>
                  <option value="female">Female</option>
                </select>
              </label>
            )}
          </div>

          <div className="grid gap-2 sm:grid-cols-2">
            {results.map((r) => (
              <div key={r.label} className="rounded-lg bg-muted/40 p-3">
                <div className="text-xs text-muted-foreground">{r.label}</div>
                <div className="mt-1 text-xl font-semibold">
                  {r.value}<span className="ml-1 text-sm font-normal text-muted-foreground">{r.unit || ""}</span>
                </div>
                {r.hint && <div className="mt-1 text-[10px] text-amber-600">{r.hint}</div>}
              </div>
            ))}
          </div>

          <p className="text-xs text-muted-foreground">
            Results update as you type. These are estimates for planning, not financial, tax or medical advice.
            Currency values are unitless numbers — apply your own currency.
          </p>
        </div>
      </div>
    </div>
  );
}
