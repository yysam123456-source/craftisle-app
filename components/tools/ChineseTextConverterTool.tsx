"use client";

/** Simplified ↔ Traditional Chinese with an honest coverage report. */

import { useState } from "react";
import { DualTextShell } from "@/components/tools/shells/DualTextShell";
import { s2t, t2s } from "@/lib/tools-kit/text-i18n";
import { ok, type ToolOutcome } from "@/lib/tools-kit/types";

export default function ChineseTextConverterTool() {
  const [direction, setDirection] = useState<"s2t" | "t2s">("s2t");

  const run = (input: string): ToolOutcome<string> => {
    if (!input.trim()) return ok("");
    const result = direction === "s2t" ? s2t(input) : t2s(input);
    const lines = [result.text];
    if (result.uncovered > 0) {
      lines.push("", `# ${result.uncovered} Han character(s) were outside the common-character map and were left unchanged.`);
    }
    lines.push(`# ${result.changed} character(s) converted locally.`);
    return ok(lines.join("\n"));
  };

  return (
    <DualTextShell
      inputLabel="Chinese text"
      outputLabel="Converted text"
      inputPlaceholder="汉字转换测试"
      onRun={run}
      runLabel="Convert"
      downloadName="converted-chinese.txt"
      options={
        <div className="flex flex-wrap items-end gap-4">
          <div className="space-y-1.5">
            <label htmlFor="ctc-direction" className="block text-sm font-medium">Direction</label>
            <select id="ctc-direction" value={direction} onChange={(event) => setDirection(event.target.value as "s2t" | "t2s")}
              className="h-10 rounded-md border border-input bg-background px-3 text-sm">
              <option value="s2t">Simplified → Traditional</option>
              <option value="t2s">Traditional → Simplified</option>
            </select>
          </div>
          <p className="text-xs text-muted-foreground">
            Coverage is the common 3,500-character snapshot from Unicode Unihan; rare characters stay as typed.
          </p>
        </div>
      }
      footer={() => (
        <p>
          This is a per-character map, not regional wording conversion. Phrases such as 程序/程式 are
          not rewritten, and no Taiwan-specific vocabulary is applied. No text is uploaded.
        </p>
      )}
    />
  );
}
