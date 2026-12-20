"use client";

/**
 * Subtitle Converter — SRT ⇄ WebVTT ⇄ ASS with an optional timeline shift.
 * Parsing and serialisation are hand-written (lib/tools-kit/subtitle.ts).
 */

import { useState } from "react";
import { DualTextShell } from "@/components/tools/shells/DualTextShell";
import { convertSubtitles, type SubtitleFormat } from "@/lib/tools-kit/subtitle";
import { fail, ok, type ToolOutcome } from "@/lib/tools-kit/types";

const LABELS: Record<SubtitleFormat, string> = {
  srt: "SRT (.srt)",
  vtt: "WebVTT (.vtt)",
  ass: "ASS / SSA (.ass)",
};

const FORMATS: SubtitleFormat[] = ["srt", "vtt", "ass"];

export default function SubtitleConverterTool() {
  const [from, setFrom] = useState<SubtitleFormat>("srt");
  const [to, setTo] = useState<SubtitleFormat>("vtt");
  const [offsetMs, setOffsetMs] = useState("0");
  const [shiftFrom, setShiftFrom] = useState("1");

  const run = (input: string): ToolOutcome<string> => {
    if (!input.trim()) return ok("");
    const parsedOffset = Number(offsetMs);
    const parsedShiftFrom = Number(shiftFrom);
    const result = convertSubtitles(input, {
      from,
      to,
      offsetMs: Number.isFinite(parsedOffset) ? parsedOffset : 0,
      shiftFrom: Number.isFinite(parsedShiftFrom) ? Math.max(1, parsedShiftFrom) : 1,
    });
    if (!result.ok) return fail(result.issues[0].message);
    return ok(result.value.text);
  };

  return (
    <DualTextShell
      inputLabel="Subtitle source"
      outputLabel="Converted subtitles"
      inputPlaceholder={"1\n00:00:01,000 --> 00:00:03,500\nHello there"}
      onRun={run}
      runLabel="Convert subtitles"
      downloadName={`subtitles.${to}`}
      options={
        <div className="flex flex-wrap items-end gap-4">
          <div className="space-y-1.5">
            <label htmlFor="sub-from" className="block text-sm font-medium">
              Input format
            </label>
            <select
              id="sub-from"
              value={from}
              onChange={(event) => setFrom(event.target.value as SubtitleFormat)}
              className="h-10 rounded-md border border-input bg-background px-3 text-sm"
            >
              {FORMATS.map((format) => (
                <option key={format} value={format}>
                  {LABELS[format]}
                </option>
              ))}
            </select>
          </div>
          <div className="space-y-1.5">
            <label htmlFor="sub-to" className="block text-sm font-medium">
              Output format
            </label>
            <select
              id="sub-to"
              value={to}
              onChange={(event) => setTo(event.target.value as SubtitleFormat)}
              className="h-10 rounded-md border border-input bg-background px-3 text-sm"
            >
              {FORMATS.map((format) => (
                <option key={format} value={format}>
                  {LABELS[format]}
                </option>
              ))}
            </select>
          </div>
          <div className="space-y-1.5">
            <label htmlFor="sub-offset" className="block text-sm font-medium">
              Shift (milliseconds)
            </label>
            <input
              id="sub-offset"
              type="number"
              step={100}
              value={offsetMs}
              onChange={(event) => setOffsetMs(event.target.value)}
              className="h-10 w-36 rounded-md border border-input bg-background px-3 text-sm"
            />
          </div>
          <div className="space-y-1.5">
            <label htmlFor="sub-from-cue" className="block text-sm font-medium">
              Shift from cue #
            </label>
            <input
              id="sub-from-cue"
              type="number"
              min={1}
              step={1}
              value={shiftFrom}
              onChange={(event) => setShiftFrom(event.target.value)}
              className="h-10 w-32 rounded-md border border-input bg-background px-3 text-sm"
            />
          </div>
        </div>
      }
      footer={(output) => {
        if (!output) return null;
        const cues = output.split(/\n{2,}/).filter((block) => block.trim()).length;
        return (
          <p className="text-sm text-muted-foreground">
            {cues} cue{cues === 1 ? "" : "s"} written. Negative shifts clamp at 00:00:00.000 so no cue
            starts before the beginning of the file.
          </p>
        );
      }}
    />
  );
}
