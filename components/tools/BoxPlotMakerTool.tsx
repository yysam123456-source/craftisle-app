"use client";

/**
 * Box Plot Maker — five-number summary, Tukey fences and a printable SVG.
 */

import { useMemo, useState } from "react";
import { SvgSheetShell } from "@/components/tools/shells/SvgSheetShell";
import { fmt, num } from "@/lib/tools-kit/format";
import { parseNumbers, summarize } from "@/lib/tools-kit/math-stats";
import { boxPlotSvg, placeholderSvg } from "@/lib/tools-kit/svg-chart";

const SAMPLE = "12, 15, 14, 10, 18, 21, 13, 16, 15, 43";

export default function BoxPlotMakerTool() {
  const [text, setText] = useState(SAMPLE);
  const [title, setTitle] = useState("Box plot");

  const state = useMemo(() => {
    const parsed = parseNumbers(text);
    if (!parsed.ok) return { error: parsed.issues[0].message, summary: null };
    if (parsed.value.length < 2) {
      return { error: "Enter at least two numbers — a box plot needs a spread to summarise.", summary: null };
    }
    return { error: null, summary: summarize(parsed.value) };
  }, [text]);

  const summary = state.summary;
  const svg = summary
    ? boxPlotSvg({ summary, title: title.trim() || "Box plot" })
    : placeholderSvg(state.error ?? "Add numbers to draw a box plot");

  return (
    <SvgSheetShell
      svg={svg}
      alt={
        summary
          ? `Box and whisker plot of ${summary.n} values, median ${fmt(summary.median, 2)}`
          : "Box plot placeholder"
      }
      exportName="box-plot"
      message={state.error}
      controls={
        <>
          <div className="space-y-1.5">
            <label htmlFor="bp-title" className="block text-sm font-medium">
              Chart title
            </label>
            <input
              id="bp-title"
              type="text"
              value={title}
              onChange={(event) => setTitle(event.target.value)}
              className="h-10 w-56 rounded-md border border-input bg-background px-3 text-sm"
            />
          </div>
          <div className="min-w-[16rem] flex-1 space-y-1.5">
            <label htmlFor="bp-data" className="block text-sm font-medium">
              Values (comma or space separated)
            </label>
            <textarea
              id="bp-data"
              value={text}
              rows={3}
              spellCheck={false}
              onChange={(event) => setText(event.target.value)}
              className="w-full rounded-md border border-input bg-background px-3 py-2 font-mono text-xs"
            />
          </div>
        </>
      }
      footnote={
        summary ? (
          <div className="space-y-2">
            <p>
              Quantiles use linear interpolation between order statistics — the same rule as Excel
              QUARTILE.INC. Whiskers end at the furthest point still inside the Tukey fences
              (Q1 − 1.5·IQR, Q3 + 1.5·IQR); anything beyond is drawn as an outlier ring.
            </p>
            <dl className="grid gap-x-6 gap-y-1 sm:grid-cols-3">
              {[
                ["n", String(summary.n)],
                ["Minimum", fmt(summary.min, 4)],
                ["Q1", fmt(summary.q1, 4)],
                ["Median", fmt(summary.median, 4)],
                ["Q3", fmt(summary.q3, 4)],
                ["Maximum", fmt(summary.max, 4)],
                ["IQR", fmt(summary.iqr, 4)],
                ["Lower fence", fmt(summary.lowerFence, 4)],
                ["Upper fence", fmt(summary.upperFence, 4)],
                ["Mean", fmt(summary.mean, 4)],
                ["Sample SD", fmt(summary.sampleSd, 4)],
                ["Outliers", summary.outliers.length ? summary.outliers.map((v) => fmt(v, 2)).join(", ") : "none"],
              ].map(([label, value]) => (
                <div key={label} className="flex justify-between gap-3 border-b py-0.5">
                  <dt>{label}</dt>
                  <dd className="font-mono">{value}</dd>
                </div>
              ))}
            </dl>
          </div>
        ) : null
      }
    />
  );
}
