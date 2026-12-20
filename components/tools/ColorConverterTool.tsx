"use client";

/**
 * Color Converter — HEX ⇄ RGB(A) ⇄ HSL(A) ⇄ HSV ⇄ CMYK with a live swatch and
 * WCAG contrast readings.
 */

import { FieldCalcShell } from "@/components/tools/shells/FieldCalcShell";
import { convertColor, swatchStyle } from "@/lib/tools-kit/color";
import type { FieldSpec } from "@/lib/tools-kit/types";

const FIELDS: FieldSpec[] = [
  {
    kind: "text",
    key: "color",
    label: "Color value",
    placeholder: "#3b82f6",
    hint: "Accepts hex (#abc, #aabbcc, #aabbccdd), rgb(), rgba(), hsl() or hsla().",
  },
];

export default function ColorConverterTool() {
  return (
    <FieldCalcShell
      fields={FIELDS}
      initialValues={{ color: "#3b82f6" }}
      compute={convertColor}
      resultLabel="Color values"
      preview={(values) => (
        <div
          className="h-24 w-full rounded-xl border"
          style={{ background: swatchStyle(values) }}
          aria-hidden="true"
        />
      )}
      footnote="CMYK uses the simple device-independent formula, so it is an approximation of print colour rather than an ICC profile conversion. Rounding only happens when a value is displayed, which keeps round trips stable."
    />
  );
}
