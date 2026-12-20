"use client";

/**
 * Histogram Maker — bins the data (Sturges by default) and draws printable bars.
 */

import { useMemo, useState } from "react";
import { SvgSheetShell } from "@/components/tools/shells/SvgSheetShell";
import { fmt, num } from "@/lib/tools-kit/format";
import { histogramBins, parseNumbers, sturgesBins } from "@/lib/tools-kit/math-stats";
import { histogramSvg, placeholderSvg } from "@/lib/tools-kit/svg-chart";

const SAMPLE = "2, 3, 3, 4, 5, 5, 5, 6, 6, 7, 8, 9, 11, 12, 14, 16";

export default function HistogramMakerTool() {
  const [text, setText] = useState(SAMPLE);
  const [binText, setBinText] = useState("");
  const [title, setTitle] = useState("Histogram");

  const state = useMemo(() => {
    const parsed = parseNumbers(text);
    if (!parsed.ok) return { error: parsed.issues[0].message, bins: null };
    const custom = binText.trim() === "" ? undefined : num(binText);
    if (custom !== undefined && (!Number.isFinite(custom) || custom < 1 || custom > 60)) {
      return { error: "The bin count must be a whole number between 1 and 60. Leave it empty to use Sturges' rule.", bins: null };
    }
    return {
      error: null,
      bins: histogramBins(parsed.value, custom === undefined ? undefined : Math.round(custom)),
    };
  }, [text, binText]);

  const bins = state.bins;
  const svg = bins ? histogramSvg({ bins, title: title.trim() || "Histogram" }) : placeholderSvg(state.error ?? "Add numbers");

  const defaultCount = bins ? sturgesBins(bins.n) : 0;

  return (
    <SvgSheetShell
      svg={svg}
      alt={bins ? `Histogram of ${bins.n} values in ${bins.bins.length} bins` : "Histogram placeholder"}
      exportName="histogram"
      message={state.error}
      controls={
        <>
          <div className="space-y-1.5">
            <label htmlFor="hm-title" className="block text-sm font-medium">
              Chart title
            </label>
            <input
              id="hm-title"
              type="text"
              value={title}
              onChange={(event) => setTitle(event.target.value)}
              className="h-10 w-56 rounded-md border border-input bg-background px-3 text-sm"
            />
          </div>
          <div className="space-y-1.5">
            <label htmlFor="hm-bins" className="block text-sm font-medium">
              Bins (empty = Sturges)
            </label>
            <input
              id="hm-bins"
              type="number"
              min={1}
              max={60}
              value={binText}
              placeholder={String(defaultCount || "auto")}
              onChange={(event) => setBinText(event.target.value)}
              className="h-10 w-40 rounded-md border border-input bg-background px-3 text-sm"
            />
          </div>
          <div className="min-w-[16rem] flex-1 space-y-1.5">
            <label htmlFor="hm-data" className="block text-sm font-medium">
              Values (comma or space separated)
            </label>
            <textarea
              id="hm-data"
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
        bins ? (
          <div className="space-y-2">
            <p>
              Bin intervals are half-open [low, high) except the last one, which includes the maximum.
              With {bins.n} values Sturges&apos; rule suggests {defaultCount} bin(s); the chart currently
              uses {bins.bins.length}.
            </p>
            <div className="grid gap-x-6 gap-y-1 sm:grid-cols-2">
              {bins.bins.map((bin, index) => (
                <div key={index} className="flex justify-between gap-3 border-b py-0.5">
                  <span>
                    {fmt(bin.lo, 4)} – {fmt(bin.hi, 4)}
                  </span>
                  <span className="font-mono">{bin.count}</span>
                </div>
              ))}
            </div>
          </div>
        ) : null
      }
    />
  );
}
