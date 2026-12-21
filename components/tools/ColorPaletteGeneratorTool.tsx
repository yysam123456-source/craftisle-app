"use client";

/** Six HSL schemes from one starting colour. */

import { FieldCalcShell } from "@/components/tools/shells/FieldCalcShell";
import { paletteFromHex } from "@/lib/tools-kit/color-metrics";
import { ok, type ResultRow } from "@/lib/tools-kit/types";

export default function ColorPaletteGeneratorTool() {
  return (
    <FieldCalcShell
      fields={[
        {
          key: "hex",
          label: "Starting HEX colour",
          kind: "text",
          placeholder: "#336699",
          hint: "3- or 6-digit HEX; the schemes are computed from HSL.",
        },
      ]}
      initialValues={{ hex: "#336699" }}
      compute={(values): ReturnType<typeof ok<ResultRow[]>> => {
        const outcome = paletteFromHex(values.hex ?? "");
        if (!outcome.ok) return outcome;
        return ok(outcome.value.map((scheme) => ({ label: scheme.name, value: scheme.colors.join(" · ") })));
      }}
      resultLabel="Palette schemes"
      preview={(values) => {
        const outcome = paletteFromHex(values.hex ?? "");
        if (!outcome.ok) return null;
        const colors = outcome.value.flatMap((scheme) => scheme.colors);
        return (
          <div className="mb-4 flex flex-wrap gap-2" aria-label="Palette preview">
            {colors.map((color, index) => (
              <div key={`${color}-${index}`} className="space-y-1 text-center">
                <div className="h-14 w-14 rounded-md border shadow-sm" style={{ backgroundColor: color }} />
                <code className="text-[10px] text-muted-foreground">{color}</code>
              </div>
            ))}
          </div>
        );
      }}
      footnote={
        <p>
          These are HSL approximations, not perceptually uniform harmonies. Check accessibility
          separately with the colour contrast matrix, and use the colour-blindness simulator if the
          palette must work for every reader.
        </p>
      }
    />
  );
}
