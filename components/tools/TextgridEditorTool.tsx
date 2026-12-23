"use client";

/** TextGrid editor: read a Praat annotation file, edit labels, write it back. */

import { useEffect, useState } from "react";
import { FileDropShell } from "@/components/tools/shells/FileDropShell";
import { Button } from "@/components/ui/button";
import { downloadBlob } from "@/lib/tools-kit/download";
import { fmtBytes } from "@/lib/tools-kit/format";
import {
  fillGaps,
  mergeInterval,
  parseTextGrid,
  splitInterval,
  toTable,
  writeTextGrid,
  type IntervalTier,
  type TextGrid,
} from "@/lib/tools-kit/textgrid";

export default function TextgridEditorTool() {
  return (
    <FileDropShell
      accept=".TextGrid,.textgrid,.txt,text/plain"
      maxBytes={10 * 1024 * 1024}
      instructions="Drop a Praat .TextGrid to read its tiers, edit interval labels, split or merge intervals, then write the file back — or export the labels as a CSV table."
      renderResult={(files) => <Editor file={files[0]} />}
    />
  );
}

function Editor({ file }: { file: File }) {
  const [grid, setGrid] = useState<TextGrid | null>(null);
  const [status, setStatus] = useState<string | null>(null);
  const [active, setActive] = useState(0);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const text = await file.text();
        if (cancelled) return;
        setGrid(parseTextGrid(text));
        setStatus(null);
        setActive(0);
      } catch (cause) {
        if (!cancelled) {
          setGrid(null);
          setStatus((cause as Error).message);
        }
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [file]);

  if (status) {
    return <p className="rounded-md border border-destructive/40 p-3 text-sm text-destructive">{status}</p>;
  }
  if (!grid) return <p className="text-sm text-muted-foreground">Reading {file.name}…</p>;

  const current: TextGrid = grid;
  const tier = current.tiers[active];
  const intervalTier: IntervalTier | null = tier && tier.kind === "IntervalTier" ? tier : null;
  const pointTier = tier && tier.kind === "TextTier" ? tier : null;

  function patchTier(mutate: (tier: IntervalTier) => IntervalTier) {
    if (!intervalTier) return;
    setGrid({ ...current, tiers: current.tiers.map((entry, index) => (index === active ? mutate(intervalTier) : entry)) });
  }

  function setLabel(index: number, text: string) {
    patchTier((current) => ({
      ...current,
      intervals: current.intervals.map((interval, i) => (i === index ? { ...interval, text } : interval)),
    }));
  }

  function setBoundary(index: number, edge: "xmin" | "xmax", value: number) {
    patchTier((current) => ({
      ...current,
      intervals: current.intervals.map((interval, i) => (i === index ? { ...interval, [edge]: value } : interval)),
    }));
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2 text-sm">
        <span className="text-muted-foreground">
          {file.name} · {fmtBytes(file.size)} · {current.tiers.length} tier{current.tiers.length === 1 ? "" : "s"} · {current.xmin}–{current.xmax}s
        </span>
        <Button
          size="sm"
          variant="outline"
          onClick={() => downloadBlob(new Blob([writeTextGrid(current)], { type: "text/plain" }), file.name.replace(/\.txt$/i, "") || "edited.TextGrid")}
        >
          Download .TextGrid
        </Button>
        <Button size="sm" variant="outline" onClick={() => downloadBlob(new Blob([toTable(current)], { type: "text/csv" }), "textgrid-labels.csv")}>
          Download CSV
        </Button>
        {intervalTier ? (
          <Button size="sm" variant="outline" onClick={() => patchTier((current) => fillGaps(current))}>
            Fill gaps
          </Button>
        ) : null}
      </div>

      <div className="flex flex-wrap gap-2">
        {current.tiers.map((entry, index) => (
          <button
            key={`${entry.name}-${index}`}
            type="button"
            onClick={() => setActive(index)}
            className={`rounded-full border px-3 py-1 text-xs ${index === active ? "bg-foreground text-background" : "text-muted-foreground"}`}
          >
            {entry.name || `tier ${index + 1}`} · {entry.kind === "IntervalTier" ? `${entry.intervals.length} intervals` : `${entry.points.length} points`}
          </button>
        ))}
      </div>

      {intervalTier ? (
        <div className="overflow-x-auto rounded-md border">
          <table className="w-full text-sm">
            <thead>
              <tr className="text-left text-xs text-muted-foreground">
                <th className="py-1 pl-2">#</th>
                <th className="py-1">Start</th>
                <th className="py-1">End</th>
                <th className="py-1">Label</th>
                <th className="py-1 pr-2 text-right">Edit</th>
              </tr>
            </thead>
            <tbody>
              {intervalTier.intervals.map((interval, index) => (
                <tr key={index} className="border-t">
                  <td className="py-1 pl-2 tabular-nums text-muted-foreground">{index + 1}</td>
                  {(["xmin", "xmax"] as const).map((edge) => (
                    <td key={edge} className="py-1 pr-2">
                      <input
                        type="number"
                        step={0.01}
                        value={interval[edge]}
                        onChange={(event) => setBoundary(index, edge, Number(event.target.value))}
                        className="h-7 w-24 rounded border bg-background px-1 text-xs tabular-nums"
                      />
                    </td>
                  ))}
                  <td className="py-1 pr-2">
                    <input
                      value={interval.text}
                      onChange={(event) => setLabel(index, event.target.value)}
                      className="h-7 w-full min-w-40 rounded border bg-background px-1 text-xs"
                    />
                  </td>
                  <td className="py-1 pr-2 text-right">
                    <div className="flex justify-end gap-1">
                      <button
                        type="button"
                        className="rounded border px-1.5 py-0.5 text-xs"
                        onClick={() => {
                          const midpoint = Number(((interval.xmin + interval.xmax) / 2).toFixed(4));
                          try {
                            patchTier((current) => splitInterval(current, index, midpoint));
                          } catch {
                            /* nothing sensible to do: the midpoint always splits */
                          }
                        }}
                      >
                        split
                      </button>
                      <button
                        type="button"
                        className="rounded border px-1.5 py-0.5 text-xs disabled:opacity-40"
                        disabled={index >= intervalTier.intervals.length - 1}
                        onClick={() => {
                          try {
                            patchTier((current) => mergeInterval(current, index));
                          } catch {
                            /* last interval: the button is already disabled */
                          }
                        }}
                      >
                        merge
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : pointTier ? (
        <div className="overflow-x-auto rounded-md border">
          <table className="w-full text-sm">
            <thead>
              <tr className="text-left text-xs text-muted-foreground">
                <th className="py-1 pl-2">Time</th>
                <th className="py-1">Mark</th>
              </tr>
            </thead>
            <tbody>
              {pointTier.points.map((point, index) => (
                <tr key={index} className="border-t">
                  <td className="py-1 pl-2 tabular-nums">{point.x}</td>
                  <td className="py-1">{point.text}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : null}

      <p className="text-xs text-muted-foreground">
        Times are in seconds from the start of the recording, and Praat expects intervals to stay ordered and non-overlapping — the
        downloaded file keeps whatever you edited, so run Fill gaps if you moved boundaries around.
      </p>
    </div>
  );
}
