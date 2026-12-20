"use client";

/**
 * Concrete Calculator — volume for a slab, footing, round column or run of
 * steps, with a waste allowance and a bag estimate.
 */

import { FieldCalcShell } from "@/components/tools/shells/FieldCalcShell";
import { fmt, num } from "@/lib/tools-kit/format";
import { concreteVolume } from "@/lib/tools-kit/math-rate";
import { ok, type FieldSpec, type ResultRow, type ToolOutcome } from "@/lib/tools-kit/types";

const FIELDS: FieldSpec[] = [
  {
    kind: "select",
    key: "shape",
    label: "Shape",
    options: [
      { value: "slab", label: "Slab — length × width × thickness" },
      { value: "footing", label: "Footings — length × width × depth, times a count" },
      { value: "column", label: "Round column — diameter × height, times a count" },
      { value: "steps", label: "Steps — length × width × step height, times a count" },
    ],
  },
  { kind: "number", key: "lengthM", label: "Length (m)", placeholder: "4", min: 0, step: 0.01 },
  { kind: "number", key: "widthM", label: "Width (m)", placeholder: "3", min: 0, step: 0.01 },
  { kind: "number", key: "thicknessM", label: "Thickness / step height (m)", placeholder: "0.1", min: 0, step: 0.01 },
  { kind: "number", key: "diameterM", label: "Column diameter (m)", placeholder: "0.3", min: 0, step: 0.01 },
  { kind: "number", key: "heightM", label: "Column height (m)", placeholder: "2", min: 0, step: 0.01 },
  { kind: "number", key: "count", label: "Count", placeholder: "1", min: 1, step: 1 },
  { kind: "number", key: "wastePct", label: "Waste allowance (%)", placeholder: "5", min: 0, max: 50 },
];

function computeConcrete(values: Record<string, string>): ToolOutcome<ResultRow[]> {
  const result = concreteVolume({
    shape: (values.shape as "slab" | "footing" | "column" | "steps") ?? "slab",
    lengthM: num(values.lengthM),
    widthM: num(values.widthM),
    thicknessM: num(values.thicknessM),
    diameterM: num(values.diameterM),
    heightM: num(values.heightM),
    count: num(values.count, 1),
    wastePct: (values.wastePct || "").trim() === "" ? 5 : num(values.wastePct),
  });
  if (!result.ok) return result;

  const r = result.value;
  return ok<ResultRow[]>([
    { label: "Volume", value: `${fmt(r.volumeM3, 3)} m³` },
    { label: "Volume in litres", value: `${fmt(r.volumeM3 * 1000, 1)} L` },
    { label: "With waste allowance", value: `${fmt(r.withWasteM3, 3)} m³`, hint: `+${fmt(r.wastePct, 1)}%` },
    {
      label: "Bags (40 lb / 0.010 m³ each)",
      value: `${r.bags}`,
      hint: "arithmetic estimate from the bag's stated yield",
    },
    { label: "Cubic feet", value: fmt(r.withWasteM3 * 35.3147, 2) },
  ]);
}

export default function ConcreteCalculatorTool() {
  return (
    <FieldCalcShell
      fields={FIELDS}
      initialValues={{ shape: "slab", lengthM: "4", widthM: "3", thicknessM: "0.1", count: "1", wastePct: "5" }}
      compute={computeConcrete}
      resultLabel="Concrete needed"
      footnote="Bag counts are arithmetic: total volume divided by the yield printed on the bag (about 0.010 m³ for a 40 lb bag), rounded up. Real yield varies with the mix and with how much water you add, so buy a spare bag and follow the product data sheet."
    />
  );
}
