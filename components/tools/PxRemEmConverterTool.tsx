"use client";

/**
 * PX to REM Converter — px ⇄ rem ⇄ em ⇄ % with a custom root font size and an
 * explicit parent font size for em / %.
 */

import { FieldCalcShell } from "@/components/tools/shells/FieldCalcShell";
import { convertCssUnits } from "@/lib/tools-kit/css-units";
import { fail, ok, type FieldSpec, type ResultRow } from "@/lib/tools-kit/types";

const FIELDS: FieldSpec[] = [
  {
    kind: "number",
    key: "value",
    label: "Value",
    placeholder: "24",
    hint: "The number you want to convert.",
  },
  {
    kind: "select",
    key: "unit",
    label: "Unit of that value",
    options: [
      { value: "px", label: "px — pixels" },
      { value: "rem", label: "rem — root em" },
      { value: "em", label: "em — relative to parent" },
      { value: "%", label: "percent" },
    ],
  },
  {
    kind: "number",
    key: "root",
    label: "Root font size (px)",
    placeholder: "16",
    hint: "html { font-size }. Browsers default to 16px.",
  },
  {
    kind: "number",
    key: "parent",
    label: "Parent font size (px)",
    placeholder: "16",
    hint: "Used for em and %. Leave empty to reuse the root size.",
  },
];

/** Append a compact 0.25rem → 4rem reference table to the conversion rows. */
function computeUnits(values: Record<string, string>): ReturnType<typeof ok<ResultRow[]>> {
  const base = convertCssUnits(values);
  if (!base.ok) return base;

  const rootRaw = (values.root || "").trim();
  const rootPx = rootRaw === "" ? 16 : Number(rootRaw);
  if (!Number.isFinite(rootPx) || rootPx <= 0) {
    return fail("The root font size must be a number greater than 0.");
  }

  const rows: ResultRow[] = [...base.value];
  for (let step = 1; step <= 16; step += 1) {
    const rem = step * 0.25;
    rows.push({
      label: `${rem}rem reference`,
      value: `${Math.round(rem * rootPx * 1000) / 1000}px`,
    });
  }
  return ok(rows);
}

export default function PxRemEmConverterTool() {
  return (
    <FieldCalcShell
      fields={FIELDS}
      initialValues={{ unit: "px", root: "16", parent: "16" }}
      compute={computeUnits}
      resultLabel="Converted values"
      footnote="em and % are relative to the parent font size, rem is relative to the root font size. Change the root field if your design system uses 10px or 62.5% as its base."
    />
  );
}
