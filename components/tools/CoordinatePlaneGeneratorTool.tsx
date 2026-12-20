"use client";

/**
 * Coordinate Plane Generator — a printable grid with axes, numbered ticks and
 * optional plotted points.
 */

import { useMemo, useState } from "react";
import { SvgSheetShell } from "@/components/tools/shells/SvgSheetShell";
import { fmt, num } from "@/lib/tools-kit/format";
import { coordinatePlaneSvg, placeholderSvg } from "@/lib/tools-kit/svg-chart";

/** Parse "2, 3" or "2 3 label" lines into points. */
function parsePoints(text: string): { x: number; y: number; label?: string }[] | string {
  const points: { x: number; y: number; label?: string }[] = [];
  for (const rawLine of text.split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line) continue;
    const parts = line.split(/[\s,;]+/).filter(Boolean);
    if (parts.length < 2) return `"${line}" needs an x and a y value.`;
    const x = Number(parts[0]);
    const y = Number(parts[1]);
    if (!Number.isFinite(x) || !Number.isFinite(y)) return `"${line}" does not start with two numbers.`;
    points.push({ x, y, label: parts.slice(2).join(" ") || undefined });
  }
  return points;
}

export default function CoordinatePlaneGeneratorTool() {
  const [minXText, setMinXText] = useState("-10");
  const [maxXText, setMaxXText] = useState("10");
  const [minYText, setMinYText] = useState("-10");
  const [maxYText, setMaxYText] = useState("10");
  const [stepText, setStepText] = useState("1");
  const [grid, setGrid] = useState(true);
  const [pointsText, setPointsText] = useState("2 3 A\n-4 1 B");

  const state = useMemo(() => {
    const minX = num(minXText);
    const maxX = num(maxXText);
    const minY = num(minYText);
    const maxY = num(maxYText);
    const step = num(stepText);
    if (![minX, maxX, minY, maxY, step].every(Number.isFinite)) {
      return { error: "Enter numbers for the ranges and the step." };
    }
    if (maxX <= minX || maxY <= minY) return { error: "Each maximum must be greater than its minimum." };
    if (step <= 0) return { error: "The step must be greater than 0." };
    const ticks = (maxX - minX) / step;
    if (ticks > 60) return { error: "That step gives more than 60 grid lines — increase the step." };
    if (Math.abs(ticks - Math.round(ticks)) > 1e-9) {
      return { error: "The step does not divide the x range evenly, so the grid would stop short of the edge." };
    }
    const parsedPoints = parsePoints(pointsText);
    if (typeof parsedPoints === "string") return { error: parsedPoints };
    return { error: null, minX, maxX, minY, maxY, step, points: parsedPoints };
  }, [minXText, maxXText, minYText, maxYText, stepText, pointsText]);

  const svg =
    state.error || state.minX === undefined
      ? placeholderSvg(state.error ?? "Enter a range")
      : coordinatePlaneSvg({
          minX: state.minX,
          maxX: state.maxX,
          minY: state.minY,
          maxY: state.maxY,
          step: state.step,
          grid,
          points: state.points,
          title: `Coordinate plane, x ${fmt(state.minX, 0)} to ${fmt(state.maxX, 0)}`,
        });

  const field = (id: string, label: string, value: string, setter: (next: string) => void) => (
    <div className="space-y-1.5">
      <label htmlFor={id} className="block text-sm font-medium">
        {label}
      </label>
      <input
        id={id}
        type="number"
        value={value}
        onChange={(event) => setter(event.target.value)}
        className="h-10 w-24 rounded-md border border-input bg-background px-3 text-sm"
      />
    </div>
  );

  return (
    <SvgSheetShell
      svg={svg}
      alt={state.error ? "Coordinate plane placeholder" : "Printable coordinate grid with axes"}
      exportName="coordinate-plane"
      message={state.error}
      controls={
        <>
          {field("cp-minx", "min x", minXText, setMinXText)}
          {field("cp-maxx", "max x", maxXText, setMaxXText)}
          {field("cp-miny", "min y", minYText, setMinYText)}
          {field("cp-maxy", "max y", maxYText, setMaxYText)}
          {field("cp-step", "Grid step", stepText, setStepText)}
          <label className="flex items-center gap-2 text-sm">
            <input type="checkbox" checked={grid} onChange={(event) => setGrid(event.target.checked)} />
            Show grid
          </label>
          <div className="space-y-1.5">
            <label htmlFor="cp-points" className="block text-sm font-medium">
              Points (x y label)
            </label>
            <textarea
              id="cp-points"
              value={pointsText}
              rows={2}
              spellCheck={false}
              onChange={(event) => setPointsText(event.target.value)}
              className="w-64 rounded-md border border-input bg-background px-3 py-2 font-mono text-xs"
            />
          </div>
        </>
      }
      footnote="The sheet draws the grid, the axes and any points you list — there is no expression parser here, so no curves or functions. Points outside the range are skipped rather than clamping to the edge."
    />
  );
}
