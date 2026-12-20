"use client";

/**
 * Coffee to Water Ratio Calculator — brew ratio, grams and cups in either
 * direction.
 */

import { FieldCalcShell } from "@/components/tools/shells/FieldCalcShell";
import { fmt, num } from "@/lib/tools-kit/format";
import { coffeeRatio } from "@/lib/tools-kit/math-rate";
import { fail, ok, type FieldSpec, type ResultRow, type ToolOutcome } from "@/lib/tools-kit/types";

const FIELDS: FieldSpec[] = [
  {
    kind: "select",
    key: "preset",
    label: "Ratio",
    options: [
      { value: "15", label: "1:15 — strong" },
      { value: "16", label: "1:16 — medium" },
      { value: "17", label: "1:17 — lighter" },
      { value: "18", label: "1:18 — light" },
      { value: "custom", label: "Custom ratio below" },
    ],
  },
  {
    kind: "number",
    key: "customRatio",
    label: "Custom ratio (1 : n)",
    placeholder: "16",
    min: 1,
    hint: "Only used when the ratio dropdown is set to Custom.",
  },
  {
    kind: "number",
    key: "grams",
    label: "Coffee (g)",
    placeholder: "18",
    min: 0,
    hint: "Fill this to get the water; or leave it empty and fill the water instead.",
  },
  { kind: "number", key: "waterMl", label: "Water (ml)", placeholder: "288", min: 0 },
];

function computeCoffee(values: Record<string, string>): ToolOutcome<ResultRow[]> {
  const preset = values.preset === "custom" ? num(values.customRatio) : num(values.preset, 16);
  if (!Number.isFinite(preset) || preset <= 0) {
    return fail("Enter a custom ratio above 0, for example 16 for 1:16.");
  }

  const gramsRaw = (values.grams || "").trim();
  const waterRaw = (values.waterMl || "").trim();
  const grams = gramsRaw === "" ? undefined : num(gramsRaw);
  const waterMl = waterRaw === "" ? undefined : num(waterRaw);

  const result = coffeeRatio({ grams, waterMl, ratio: preset });
  if (!result.ok) return result;

  const r = result.value;
  return ok<ResultRow[]>([
    { label: "Ratio", value: `1 : ${fmt(r.ratio, 2)}` },
    { label: "Coffee", value: `${fmt(r.grams, 1)} g` },
    { label: "Water", value: `${fmt(r.waterMl, 1)} ml` },
    { label: "Cups (240 ml)", value: fmt(r.cups, 2) },
    {
      label: "Basis",
      value: grams !== undefined ? "worked out from the coffee weight" : "worked out from the water volume",
    },
  ]);
}

export default function CoffeeToWaterRatioCalculatorTool() {
  return (
    <FieldCalcShell
      fields={FIELDS}
      initialValues={{ preset: "16", grams: "18" }}
      compute={computeCoffee}
      resultLabel="Brew quantities"
      footnote="Water is assumed to have a density of 1 g/ml, so millilitres and grams are interchangeable here. A ratio is a starting point: grind size, roast level, water temperature and the dripper all shift what tastes right, and many brewers settle near 1:16."
    />
  );
}
