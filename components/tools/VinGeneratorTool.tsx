"use client";

/** VIN generator — 17 characters with the ISO 3779 check digit at position 9. */

import { GeneratorListShell } from "@/components/tools/shells/GeneratorListShell";
import { generateVins } from "@/lib/tools-kit/random-ids";
import { fail, ok, type FieldSpec, type ToolOutcome } from "@/lib/tools-kit/types";

const FIELDS: FieldSpec[] = [
  { kind: "number", key: "count", label: "How many", placeholder: "5", min: 1, max: 200 },
  { kind: "number", key: "from", label: "Model year from", placeholder: "2010", min: 1980, max: 2039 },
  { kind: "number", key: "to", label: "Model year to", placeholder: "2026", min: 1980, max: 2039 },
  { kind: "number", key: "seed", label: "Seed", min: 1, hint: "The same seed reproduces the list." },
];

export default function VinGeneratorTool() {
  const compute = (values: Record<string, string>): ToolOutcome<string[]> => {
    const from = Number(values.from || "2010");
    const to = Number(values.to || "2026");
    if (from > to) return fail("The \"from\" year is after the \"to\" year.");
    const result = generateVins(Number(values.count || "5"), Number(values.seed || "1"), [from, to]);
    if ("error" in result) return fail(result.error);
    return ok(result.values);
  };

  return (
    <GeneratorListShell
      fields={FIELDS}
      initialValues={{ count: "5", from: "2010", to: "2026" }}
      compute={compute}
      downloadName="vins.txt"
      footer={() => (
        <p className="text-sm text-muted-foreground">
          Position 10 encodes the model year and position 9 is the check digit, so each value passes the
          transliteration-and-weights check the registration authority uses. Manufacturer codes are synthetic.
        </p>
      )}
    />
  );
}
