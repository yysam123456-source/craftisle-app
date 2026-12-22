"use client";

/** Retail barcode generator — UPC-A, EAN-8, EAN-13 and GTIN-14. */

import { GeneratorListShell } from "@/components/tools/shells/GeneratorListShell";
import { ID_FORMAT_LABELS, generateIds } from "@/lib/tools-kit/random-ids";
import { fail, ok, type FieldSpec, type ToolOutcome } from "@/lib/tools-kit/types";

const FIELDS: FieldSpec[] = [
  {
    kind: "select",
    key: "format",
    label: "Barcode type",
    options: ID_FORMAT_LABELS.filter((item) => item.value !== "isbn10" && item.value !== "isbn13"),
  },
  { kind: "number", key: "count", label: "How many", placeholder: "10", min: 1, max: 500 },
  { kind: "number", key: "seed", label: "Seed", min: 1, hint: "The same seed reproduces the list." },
];

export default function UpcGeneratorTool() {
  const compute = (values: Record<string, string>): ToolOutcome<string[]> => {
    const result = generateIds(
      (values.format || "upc-a") as never,
      Number(values.count || "10"),
      Number(values.seed || "1"),
      false,
    );
    if ("error" in result) return fail(result.error);
    return ok(result.values);
  };

  return (
    <GeneratorListShell
      fields={FIELDS}
      initialValues={{ format: "upc-a", count: "10" }}
      compute={compute}
      downloadName="barcodes.txt"
      footer={(values, lines) =>
        lines.length > 0 ? (
          <p className="text-sm text-muted-foreground">
            {lines.length} {values.format?.toUpperCase()} values with a valid mod-10 check digit. Company
            prefixes are synthetic, so nothing here collides with a registered GS1 range.
          </p>
        ) : null
      }
    />
  );
}
