"use client";

/**
 * Multiplication Chart — a fillable times-table grid, with a blank practice
 * version.
 */

import { useState } from "react";
import { SvgSheetShell } from "@/components/tools/shells/SvgSheetShell";
import { multiplicationChartSvg } from "@/lib/tools-kit/svg-chart";

export default function MultiplicationChartTool() {
  const [maxText, setMaxText] = useState("12");
  const [blank, setBlank] = useState(false);

  const parsed = Number(maxText);
  const max = Number.isFinite(parsed) ? Math.min(20, Math.max(2, Math.trunc(parsed))) : 12;
  const clamped = Math.abs(parsed - max) > 1e-9;

  const svg = multiplicationChartSvg({
    max,
    blank,
    title: blank ? `Blank multiplication chart 1 to ${max}` : `Multiplication chart 1 to ${max}`,
  });

  return (
    <SvgSheetShell
      svg={svg}
      alt={blank ? `Blank multiplication grid up to ${max}` : `Multiplication table 1 to ${max}`}
      exportName={blank ? `times-table-blank-${max}` : `times-table-${max}`}
      message={clamped ? `The size was clamped to ${max} — the chart stops at 20 because the grid stops being readable.` : null}
      controls={
        <>
          <div className="space-y-1.5">
            <label htmlFor="mt-max" className="block text-sm font-medium">
              Largest number (2–20)
            </label>
            <input
              id="mt-max"
              type="number"
              min={2}
              max={20}
              value={maxText}
              onChange={(event) => setMaxText(event.target.value)}
              className="h-10 w-28 rounded-md border border-input bg-background px-3 text-sm"
            />
          </div>
          <label className="flex items-center gap-2 text-sm">
            <input type="checkbox" checked={blank} onChange={(event) => setBlank(event.target.checked)} />
            Blank practice version
          </label>
        </>
      }
      footnote="The chart goes up to 20 × 20. Beyond that the cell text and the grid both stop being readable at A4, so larger values are clamped rather than squeezed. The blank version keeps the header row and column so the answers can be filled in by hand."
    />
  );
}
