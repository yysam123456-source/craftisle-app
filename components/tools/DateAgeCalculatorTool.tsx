"use client";

/**
 * Date & Age Calculator — age, next birthday and the gap between two dates.
 * All arithmetic happens on the device (see lib/tools-kit/date-age.ts).
 */

import { FieldCalcShell } from "@/components/tools/shells/FieldCalcShell";
import { computeDateAge } from "@/lib/tools-kit/date-age";
import type { FieldSpec } from "@/lib/tools-kit/types";

const FIELDS: FieldSpec[] = [
  {
    kind: "date",
    key: "birth",
    label: "Birth date (or any start date)",
    hint: "Calendar dates are compared day-by-day — no time zone is applied.",
  },
  {
    kind: "date",
    key: "asOf",
    label: "Reference date",
    hint: "Leave empty to use today.",
  },
];

export default function DateAgeCalculatorTool() {
  return (
    <FieldCalcShell
      fields={FIELDS}
      compute={computeDateAge}
      resultLabel="Age and date gap"
      footnote="Business days count Monday to Friday only. Public holidays differ by country, so no holiday calendar is assumed."
    />
  );
}
