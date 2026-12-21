"use client";

/**
 * Base16 Encoder — text to lowercase hex with formatting options.
 */

import { useState } from "react";
import { DualTextShell } from "@/components/tools/shells/DualTextShell";
import { base16Encode } from "@/lib/tools-kit/encoding";
import { fail, ok, type ToolOutcome } from "@/lib/tools-kit/types";

export default function Base16EncoderTool() {
  const [uppercase, setUppercase] = useState(false);
  const [separator, setSeparator] = useState("none");
  const [perLine, setPerLine] = useState("0");

  const run = (input: string): ToolOutcome<string> => {
    if (!input.trim()) return ok("");
    const bytes = new TextEncoder().encode(input);
    let hex = base16Encode(bytes);
    if (uppercase) hex = hex.toUpperCase();

    const separatorText = separator === "space" ? " " : separator === "colon" ? ":" : separator === "comma" ? "," : "";
    if (separatorText) hex = hex.match(/.{2}/g)?.join(separatorText) ?? hex;

    const width = Number(perLine);
    if (Number.isFinite(width) && width > 0) {
      const units = separatorText ? hex.split(separatorText) : hex.match(/.{2}/g) ?? [];
      const charsPerLine = separatorText ? width : width * 2;
      const lines: string[] = [];
      let current = "";
      for (const unit of units) {
        const candidate = current ? `${current}${separatorText}${unit}` : unit;
        if (candidate.length > charsPerLine && current) {
          lines.push(current);
          current = unit;
        } else {
          current = candidate;
        }
      }
      if (current) lines.push(current);
      hex = lines.join("\n");
    }

    return ok(`${hex}\n\n# ${bytes.length} bytes of UTF-8 text`);
  };

  return (
    <DualTextShell
      inputLabel="Text"
      outputLabel="Hex"
      inputPlaceholder="Hello"
      initialInput=""
      onRun={run}
      runLabel="Encode"
      downloadName="encoded.hex"
      options={
        <div className="flex flex-wrap items-end gap-4">
          <label className="flex items-center gap-2 text-sm">
            <input type="checkbox" checked={uppercase} onChange={(event) => setUppercase(event.target.checked)} />
            Uppercase A–F
          </label>
          <div className="space-y-1.5">
            <label htmlFor="b16-sep" className="block text-sm font-medium">
              Byte separator
            </label>
            <select
              id="b16-sep"
              value={separator}
              onChange={(event) => setSeparator(event.target.value)}
              className="h-10 rounded-md border border-input bg-background px-3 text-sm"
            >
              <option value="none">None</option>
              <option value="space">Space</option>
              <option value="colon">Colon</option>
              <option value="comma">Comma</option>
            </select>
          </div>
          <div className="space-y-1.5">
            <label htmlFor="b16-line" className="block text-sm font-medium">
              Bytes per line (0 = no wrap)
            </label>
            <input
              id="b16-line"
              type="number"
              min={0}
              max={1024}
              value={perLine}
              onChange={(event) => setPerLine(event.target.value)}
              className="h-10 w-28 rounded-md border border-input bg-background px-3 text-sm"
            />
          </div>
          <p className="text-xs text-muted-foreground">Input is encoded as UTF-8; non-UTF-8 sources need a different tool.</p>
        </div>
      }
      footer={(output) => (output ? <p className="text-sm text-muted-foreground">Lowercase hex is the default; letters A–F are shown as given by the uppercase switch.</p> : null)}
    />
  );
}
