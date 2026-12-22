"use client";

/** Random date generator — uniform dates inside an inclusive range. */

import { GeneratorListShell } from "@/components/tools/shells/GeneratorListShell";
import { DATE_FORMAT_LABELS, generateDates } from "@/lib/tools-kit/random-ids";
import { fail, ok, type FieldSpec, type ToolOutcome } from "@/lib/tools-kit/types";

const FIELDS: FieldSpec[] = [
  { kind: "number", key: "count", label: "How many", placeholder: "10", min: 1, max: 500 },
  { kind: "date", key: "from", label: "From" },
  { kind: "date", key: "to", label: "To" },
  { kind: "select", key: "format", label: "Format", options: DATE_FORMAT_LABELS },
  { kind: "select", key: "time", label: "Time of day", options: [
    { value: "date", label: "Date only" },
    { value: "datetime", label: "Include a time" },
  ] },
  { kind: "number", key: "seed", label: "Seed", min: 1 },
];

export default function RandomDateGeneratorTool() {
  const compute = (values: Record<string, string>): ToolOutcome<string[]> => {
    const result = generateDates(
      Number(values.count || "10"),
      Number(values.seed || "1"),
      values.from,
      values.to,
      (values.format || "iso") as never,
      values.time === "datetime",
    );
    if ("error" in result) return fail(result.error);
    return ok(result.values);
  };

  return (
    <GeneratorListShell
      fields={FIELDS}
      initialValues={{ count: "10", from: "2026-01-01", to: "2026-12-31", format: "iso", time: "date" }}
      compute={compute}
      downloadName="dates.txt"
      footer={() => (
        <p className="text-sm text-muted-foreground">
          Both bounds are inclusive and every day in the range has the same chance. The list is sorted, which
          makes it usable as a fixture while the seed still controls which days were drawn.
        </p>
      )}
    />
  );
}
