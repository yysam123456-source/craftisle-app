"use client";

/** Rule-based spacing between Chinese and Latin text or numbers. */

import { DualTextShell } from "@/components/tools/shells/DualTextShell";
import { formatChinese } from "@/lib/tools-kit/text-i18n";
import { ok, type ToolOutcome } from "@/lib/tools-kit/types";

export default function ChineseTextFormatterTool() {
  const run = (input: string): ToolOutcome<string> => {
    if (!input.trim()) return ok("");
    const result = formatChinese(input);
    return ok(`${result.text}\n\n# ${result.changed} spacing edit(s) applied locally.`);
  };

  return (
    <DualTextShell
      inputLabel="Chinese text"
      outputLabel="Formatted text"
      inputPlaceholder="这篇文档使用CSS和HTML排版"
      onRun={run}
      runLabel="Format spacing"
      downloadName="formatted-chinese.txt"
      footer={() => (
        <p>
          Rules add spaces between Han characters and Latin letters or digits, and tidy punctuation
          spacing. They do not change words, handle vertical writing, or convert full-width forms.
          Different style guides may disagree with the result.
        </p>
      )}
    />
  );
}
