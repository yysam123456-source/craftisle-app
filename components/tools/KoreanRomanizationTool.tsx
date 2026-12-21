"use client";

/** Hangul → Revised Romanization with a per-syllable breakdown. */

import { DualTextShell } from "@/components/tools/shells/DualTextShell";
import { koreanRomanize } from "@/lib/tools-kit/text-i18n";
import { ok, type ToolOutcome } from "@/lib/tools-kit/types";

export default function KoreanRomanizationTool() {
  const run = (input: string): ToolOutcome<string> => {
    if (!input.trim()) return ok("");
    const result = koreanRomanize(input);
    const lines = [result.text];
    if (result.uncovered > 0) lines.push("", `# ${result.uncovered} Hangul syllable(s) could not be decomposed.`);
    lines.push(`# ${result.changed} character(s) romanised locally.`);
    return ok(lines.join("\n"));
  };

  return (
    <DualTextShell
      inputLabel="Korean text"
      outputLabel="Romanised text"
      inputPlaceholder="안녕하세요"
      onRun={run}
      runLabel="Romanize"
      downloadName="korean-romanization.txt"
      footer={() => (
        <p>
          Hangul syllables are decomposed into jamo and mapped with Revised Romanization rules. This is
          rule-based: proper nouns with irregular readings are only covered for a handful of common
          city names, and mixed Hanja or old Hangul is not handled. Nothing is uploaded.
        </p>
      )}
    />
  );
}
