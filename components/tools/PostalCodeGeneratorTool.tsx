"use client";

/** Postal code generator — country-specific shapes, no real addresses. */

import { GeneratorListShell } from "@/components/tools/shells/GeneratorListShell";
import { POSTAL_COUNTRIES, generatePostalCodes } from "@/lib/tools-kit/random-ids";
import { fail, ok, type FieldSpec, type ToolOutcome } from "@/lib/tools-kit/types";

const FIELDS: FieldSpec[] = [
  {
    kind: "select",
    key: "country",
    label: "Country",
    options: POSTAL_COUNTRIES.map((item) => ({ value: item.value, label: item.label })),
  },
  { kind: "number", key: "count", label: "How many", placeholder: "10", min: 1, max: 500 },
  { kind: "number", key: "seed", label: "Seed", min: 1 },
];

export default function PostalCodeGeneratorTool() {
  const compute = (values: Record<string, string>): ToolOutcome<string[]> => {
    const result = generatePostalCodes(values.country || "us", Number(values.count || "10"), Number(values.seed || "1"));
    if ("error" in result) return fail(result.error);
    return ok(result.values);
  };

  return (
    <GeneratorListShell
      fields={FIELDS}
      initialValues={{ country: "us", count: "10" }}
      compute={compute}
      downloadName="postal-codes.txt"
      footer={(values, lines) =>
        lines.length > 0 ? (
          <p className="text-sm text-muted-foreground">
            {generatePostalCodes(values.country || "us", 1, 1) && "note" in generatePostalCodes(values.country || "us", 1, 1)
              ? (generatePostalCodes(values.country || "us", 1, 1) as { note: string }).note
              : ""}{" "}
            — shapes follow each country's format; individual codes may not be in use.
          </p>
        ) : null
      }
    />
  );
}
