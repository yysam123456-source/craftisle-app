"use client";

/** ISBN generator — valid ISBN-10 and ISBN-13 with real check digits. */

import { GeneratorListShell } from "@/components/tools/shells/GeneratorListShell";
import { ID_FORMAT_LABELS, generateIds } from "@/lib/tools-kit/random-ids";
import { fail, ok, type FieldSpec, type ToolOutcome } from "@/lib/tools-kit/types";

const FIELDS: FieldSpec[] = [
  {
    kind: "select",
    key: "format",
    label: "Format",
    options: ID_FORMAT_LABELS.filter((item) => item.value === "isbn10" || item.value === "isbn13"),
    hint: "ISBN-13 uses a 978/979 prefix, the bookland range.",
  },
  { kind: "number", key: "count", label: "How many", placeholder: "10", min: 1, max: 500 },
  { kind: "select", key: "hyphenate", label: "Grouping", options: [
    { value: "yes", label: "Hyphenated (978-0-306-40615-7)" },
    { value: "no", label: "Plain digits" },
  ] },
  { kind: "number", key: "seed", label: "Seed", min: 1, hint: "The same seed reproduces the list." },
];

export default function IsbnGeneratorTool() {
  const compute = (values: Record<string, string>): ToolOutcome<string[]> => {
    const count = Number(values.count || "10");
    const seed = Number(values.seed || "1");
    const result = generateIds(
      values.format === "isbn10" ? "isbn10" : "isbn13",
      count,
      seed,
      values.hyphenate !== "no",
    );
    if ("error" in result) return fail(result.error);
    return ok(result.values);
  };

  return (
    <GeneratorListShell
      fields={FIELDS}
      initialValues={{ format: "isbn13", count: "10", hyphenate: "yes" }}
      compute={compute}
      downloadName="isbns.txt"
      footer={(values, lines) =>
        lines.length > 0 ? (
          <p className="text-sm text-muted-foreground">
            {lines.length} {values.format === "isbn10" ? "ISBN-10" : "ISBN-13"} values, each one passing the
            weighted-sum check a scanner applies. Registrant ranges are illustrative, not assigned.
          </p>
        ) : null
      }
    />
  );
}
