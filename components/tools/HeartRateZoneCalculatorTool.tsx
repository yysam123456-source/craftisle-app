"use client";

/**
 * Heart Rate Zone Calculator — five training zones from age and resting pulse,
 * using either 220−age or Tanaka, in both %MHR and Karvonen %HRR form.
 */

import { FieldCalcShell } from "@/components/tools/shells/FieldCalcShell";
import { fmt, num } from "@/lib/tools-kit/format";
import { heartRateZones, type HrFormula } from "@/lib/tools-kit/math-rate";
import { ok, type FieldSpec, type ResultRow, type ToolOutcome } from "@/lib/tools-kit/types";

const FIELDS: FieldSpec[] = [
  { kind: "number", key: "age", label: "Age (years)", placeholder: "35", min: 1, max: 120 },
  {
    kind: "number",
    key: "restingHr",
    label: "Resting heart rate (bpm)",
    placeholder: "62",
    min: 20,
    max: 150,
    hint: "Leave empty to see %MHR zones only. Measure it after waking, before getting up.",
  },
  {
    kind: "select",
    key: "formula",
    label: "Maximum heart rate formula",
    options: [
      { value: "standard", label: "220 − age (classic rule)" },
      { value: "tanaka", label: "208 − 0.7 × age (Tanaka)" },
    ],
  },
];

function computeZones(values: Record<string, string>): ToolOutcome<ResultRow[]> {
  const restingRaw = (values.restingHr || "").trim();
  const result = heartRateZones({
    age: num(values.age),
    restingHr: restingRaw === "" ? undefined : num(restingRaw),
    formula: (values.formula as HrFormula) ?? "standard",
  });
  if (!result.ok) return result;

  const r = result.value;
  const rows: ResultRow[] = [
    {
      label: "Estimated maximum heart rate",
      value: `${r.maxHr} bpm`,
      hint: r.formula === "tanaka" ? "208 − 0.7 × age" : "220 − age",
    },
  ];

  for (const zone of r.zones) {
    rows.push({
      label: `${zone.name} · ${zone.lowPct}–${zone.highPct}% of max`,
      value:
        zone.karvonenLow !== null
          ? `${zone.karvonenLow}–${zone.karvonenHigh} bpm (Karvonen) · ${zone.mhrLow}–${zone.mhrHigh} bpm (%MHR)`
          : `${zone.mhrLow}–${zone.mhrHigh} bpm`,
    });
  }

  if (r.restingHr !== null) {
    rows.push({
      label: "Heart rate reserve",
      value: `${fmt(r.maxHr - r.restingHr, 0)} bpm`,
      hint: `max ${r.maxHr} − resting ${r.restingHr}`,
    });
  }

  return ok(rows);
}

export default function HeartRateZoneCalculatorTool() {
  return (
    <FieldCalcShell
      fields={FIELDS}
      initialValues={{ age: "35", formula: "standard" }}
      compute={computeZones}
      resultLabel="Training zones"
      footnote="220 − age is a rough population rule with a standard deviation of 10–12 bpm, which is why Tanaka's 208 − 0.7 × age is offered as an alternative. Karvonen zones use your heart-rate reserve and are usually lower than %MHR zones at the same percentage. Both are estimates, not training or medical advice — talk to a doctor before starting a hard programme."
    />
  );
}
