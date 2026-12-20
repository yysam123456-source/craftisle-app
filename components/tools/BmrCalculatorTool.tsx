"use client";

/**
 * BMR Calculator — Mifflin-St Jeor basal rate plus TDEE tiers and goal targets.
 */

import { FieldCalcShell } from "@/components/tools/shells/FieldCalcShell";
import { fmt } from "@/lib/tools-kit/format";
import { bmrReport } from "@/lib/tools-kit/math-rate";
import { ok, type FieldSpec, type ResultRow, type ToolOutcome } from "@/lib/tools-kit/types";
import { num } from "@/lib/tools-kit/format";

const FIELDS: FieldSpec[] = [
  {
    kind: "select",
    key: "sex",
    label: "Sex",
    options: [
      { value: "male", label: "Male" },
      { value: "female", label: "Female" },
    ],
    hint: "The Mifflin-St Jeor equation has two coefficient sets; pick the one that applies to you.",
  },
  { kind: "number", key: "weightKg", label: "Weight (kg)", placeholder: "70", min: 1, step: 0.1 },
  { kind: "number", key: "heightCm", label: "Height (cm)", placeholder: "175", min: 50, step: 0.1 },
  { kind: "number", key: "age", label: "Age (years)", placeholder: "30", min: 1, max: 120 },
];

function computeBmr(values: Record<string, string>): ToolOutcome<ResultRow[]> {
  const report = bmrReport({
    sex: values.sex === "female" ? "female" : "male",
    weightKg: num(values.weightKg),
    heightCm: num(values.heightCm),
    age: num(values.age),
  });
  if (!report.ok) return report;

  const r = report.value;
  const rows: ResultRow[] = [{ label: "Basal metabolic rate (BMR)", value: `${r.bmr} kcal/day` }];
  for (const level of r.levels) {
    rows.push({ label: `TDEE — ${level.label}`, value: `${level.kcal} kcal/day` });
  }
  rows.push({ label: "Mild deficit (−20%)", value: `${r.cut} kcal/day` });
  rows.push({ label: "Maintenance (moderate activity)", value: `${r.maintain} kcal/day` });
  rows.push({ label: "Mild surplus (+10%)", value: `${r.bulk} kcal/day` });
  rows.push({
    label: "Formula",
    value:
      values.sex === "female"
        ? `10×${fmt(num(values.weightKg), 1)} + 6.25×${fmt(num(values.heightCm), 1)} − 5×${fmt(num(values.age), 0)} − 161`
        : `10×${fmt(num(values.weightKg), 1)} + 6.25×${fmt(num(values.heightCm), 1)} − 5×${fmt(num(values.age), 0)} + 5`,
  });
  return ok(rows);
}

export default function BmrCalculatorTool() {
  return (
    <FieldCalcShell
      fields={FIELDS}
      initialValues={{ sex: "male" }}
      compute={computeBmr}
      resultLabel="Energy estimates"
      footnote="Mifflin-St Jeor is a population equation: it estimates resting energy from weight, height, age and sex and is typically within 10% for most adults. It ignores body composition, so a very muscular or a pregnant person will be off. This is an estimate, not medical advice."
    />
  );
}
