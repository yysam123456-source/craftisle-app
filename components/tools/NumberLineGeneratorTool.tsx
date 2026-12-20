"use client";

/**
 * Number Line Generator — a printable number line with custom range, ticks and
 * labelled points.
 */

import { useMemo, useState } from "react";
import { SvgSheetShell } from "@/components/tools/shells/SvgSheetShell";
import { fmt, num } from "@/lib/tools-kit/format";
import { parseNumbers } from "@/lib/tools-kit/math-stats";
import { numberLineSvg, placeholderSvg } from "@/lib/tools-kit/svg-chart";

export default function NumberLineGeneratorTool() {
  const [minText, setMinText] = useState("-5");
  const [maxText, setMaxText] = useState("5");
  const [stepText, setStepText] = useState("1");
  const [pointsText, setPointsText] = useState("2.5, -1");
  const [labelsText, setLabelsText] = useState("A, B");
  const [title, setTitle] = useState("Number line");

  const state = useMemo(() => {
    /** Every branch returns the full shape so the JSX never needs a type guard. */
    const fallback = { error: "" as string | null, min: 0, max: 1, step: 1, points: [] as number[], labels: [] as string[] };

    const min = num(minText);
    const max = num(maxText);
    const step = num(stepText);
    if (!Number.isFinite(min) || !Number.isFinite(max) || !Number.isFinite(step)) {
      return { ...fallback, error: "Enter numbers for the minimum, maximum and step." };
    }
    if (max <= min) return { ...fallback, error: "The maximum must be greater than the minimum." };
    if (step <= 0) return { ...fallback, error: "The step must be greater than 0." };
    if (max - min > 500) {
      return { ...fallback, error: "That range is too wide to label — keep the span under 500 units." };
    }

    const span = max - min;
    const tickCount = span / step;
    if (Math.abs(tickCount - Math.round(tickCount)) > 1e-9) {
      return {
        ...fallback,
        error: `The step (${fmt(step, 4)}) does not divide the range (${fmt(span, 4)}) evenly, so the last tick would not land on the maximum.`,
      };
    }
    if (Math.round(tickCount) > 120) {
      return { ...fallback, error: "That step gives more than 120 ticks — increase the step." };
    }

    const pointsResult = pointsText.trim() ? parseNumbers(pointsText) : { ok: true as const, value: [] as number[] };
    if (!pointsResult.ok) return { ...fallback, error: pointsResult.issues[0].message };
    const labels = labelsText.split(",").map((label) => label.trim());

    return { error: null as string | null, min, max, step, points: pointsResult.value, labels };
  }, [minText, maxText, stepText, pointsText, labelsText]);

  const svg = state.error
    ? placeholderSvg(state.error)
    : numberLineSvg({
        min: state.min,
        max: state.max,
        step: state.step,
        points: state.points,
        labels: state.labels,
        title: title.trim() || "Number line",
      });

  return (
    <SvgSheetShell
      svg={svg}
      alt={state.error ? "Number line placeholder" : `Number line from ${state.min} to ${state.max}`}
      exportName="number-line"
      message={state.error}
      controls={
        <>
          <div className="space-y-1.5">
            <label htmlFor="nl-min" className="block text-sm font-medium">
              Minimum
            </label>
            <input
              id="nl-min"
              type="number"
              value={minText}
              onChange={(event) => setMinText(event.target.value)}
              className="h-10 w-24 rounded-md border border-input bg-background px-3 text-sm"
            />
          </div>
          <div className="space-y-1.5">
            <label htmlFor="nl-max" className="block text-sm font-medium">
              Maximum
            </label>
            <input
              id="nl-max"
              type="number"
              value={maxText}
              onChange={(event) => setMaxText(event.target.value)}
              className="h-10 w-24 rounded-md border border-input bg-background px-3 text-sm"
            />
          </div>
          <div className="space-y-1.5">
            <label htmlFor="nl-step" className="block text-sm font-medium">
              Step
            </label>
            <input
              id="nl-step"
              type="number"
              min={0}
              step={0.1}
              value={stepText}
              onChange={(event) => setStepText(event.target.value)}
              className="h-10 w-24 rounded-md border border-input bg-background px-3 text-sm"
            />
          </div>
          <div className="space-y-1.5">
            <label htmlFor="nl-points" className="block text-sm font-medium">
              Points
            </label>
            <input
              id="nl-points"
              type="text"
              value={pointsText}
              placeholder="2.5, -1"
              onChange={(event) => setPointsText(event.target.value)}
              className="h-10 w-40 rounded-md border border-input bg-background px-3 text-sm"
            />
          </div>
          <div className="space-y-1.5">
            <label htmlFor="nl-labels" className="block text-sm font-medium">
              Point labels
            </label>
            <input
              id="nl-labels"
              type="text"
              value={labelsText}
              placeholder="A, B"
              onChange={(event) => setLabelsText(event.target.value)}
              className="h-10 w-40 rounded-md border border-input bg-background px-3 text-sm"
            />
          </div>
          <div className="space-y-1.5">
            <label htmlFor="nl-title" className="block text-sm font-medium">
              Title
            </label>
            <input
              id="nl-title"
              type="text"
              value={title}
              onChange={(event) => setTitle(event.target.value)}
              className="h-10 w-48 rounded-md border border-input bg-background px-3 text-sm"
            />
          </div>
        </>
      }
      footnote={
        state.error ? null : (
          <p>
            {state.points.length > 0
              ? `${state.points.length} point(s) plotted. Points outside the range are skipped silently — widen the range if one is missing.`
              : "No points plotted yet. Enter comma separated values above to mark them."}
          </p>
        )
      }
    />
  );
}
