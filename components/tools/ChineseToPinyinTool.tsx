"use client";

/** Han → Pinyin with tone marks, numbers or no tone. */

import { useState } from "react";
import { DualTextShell } from "@/components/tools/shells/DualTextShell";
import { toPinyin, type PinyinStyle } from "@/lib/tools-kit/text-i18n";
import { ok, type ToolOutcome } from "@/lib/tools-kit/types";

export default function ChineseToPinyinTool() {
  const [style, setStyle] = useState<PinyinStyle>("marks");
  const [gap, setGap] = useState(" ");

  const run = (input: string): ToolOutcome<string> => {
    if (!input.trim()) return ok("");
    const result = toPinyin(input, style);
    const joined = gap === "none" ? result.text.replace(/\s+/g, "") : result.text;
    const lines = [joined, "", `# ${result.changed} character(s) converted locally.`];
    if (result.uncovered > 0) lines.push(`# ${result.uncovered} character(s) outside the common map stayed unchanged.`);
    return ok(lines.join("\n"));
  };

  return (
    <DualTextShell
      inputLabel="Chinese text"
      outputLabel="Pinyin"
      inputPlaceholder="汉字拼音转换"
      onRun={run}
      runLabel="Convert to Pinyin"
      downloadName="pinyin.txt"
      options={
        <div className="flex flex-wrap items-end gap-4">
          <div className="space-y-1.5">
            <label htmlFor="p2p-style" className="block text-sm font-medium">Tone style</label>
            <select id="p2p-style" value={style} onChange={(event) => setStyle(event.target.value as PinyinStyle)}
              className="h-10 rounded-md border border-input bg-background px-3 text-sm">
              <option value="marks">Tone marks (hàn)</option>
              <option value="numbers">Tone numbers (han4)</option>
              <option value="plain">No tone (han)</option>
            </select>
          </div>
          <div className="space-y-1.5">
            <label htmlFor="p2p-gap" className="block text-sm font-medium">Gap</label>
            <select id="p2p-gap" value={gap} onChange={(event) => setGap(event.target.value)}
              className="h-10 rounded-md border border-input bg-background px-3 text-sm">
              <option value=" ">Space</option>
              <option value="none">None</option>
            </select>
          </div>
        </div>
      }
      footer={() => (
        <p>
          The table covers about 3,500 common characters from Unicode Unihan kMandarin. Homographs get
          only their most common reading — there is no sentence-level disambiguation — and non-Han
          characters are passed through. Conversion is local and nothing is uploaded.
        </p>
      )}
    />
  );
}
