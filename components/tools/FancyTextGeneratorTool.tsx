"use client";

/** Unicode decorative text styles. */

import { DualTextShell } from "@/components/tools/shells/DualTextShell";
import { fancyStyles } from "@/lib/tools-kit/text-i18n";
import { ok, type ToolOutcome } from "@/lib/tools-kit/types";

export default function FancyTextGeneratorTool() {
  const run = (input: string): ToolOutcome<string> => {
    if (!input.trim()) return ok("");
    const lines = fancyStyles(input).map((style) => `${style.name}: ${style.text}`);
    lines.push("", "# These are Unicode characters, not a font conversion. Font support varies by device.");
    return ok(lines.join("\n"));
  };

  return (
    <DualTextShell
      inputLabel="Text"
      outputLabel="Styled variants"
      inputPlaceholder="Hello 123"
      onRun={run}
      runLabel="Generate styles"
      downloadName="fancy-text.txt"
      footer={() => (
        <p>
          Bold, italic, script, circled and squared styles use Unicode mathematical and enclosed
          alphanumeric code points. Some devices show tofu boxes, and screen readers may misread them.
          This is not a font-file transformation.
        </p>
      )}
    />
  );
}
