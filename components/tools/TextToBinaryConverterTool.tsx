"use client";

/** UTF-8 text ↔ 8-bit binary, with byte grouping options. */

import { useState } from "react";
import { DualTextShell } from "@/components/tools/shells/DualTextShell";
import { binaryToText, textToBinary } from "@/lib/tools-kit/encoding";
import { ok, type ToolOutcome } from "@/lib/tools-kit/types";

type Direction = "encode" | "decode";
type Separator = "space" | "newline" | "comma" | "none";

export default function TextToBinaryConverterTool() {
  const [direction, setDirection] = useState<Direction>("encode");
  const [separator, setSeparator] = useState<Separator>("space");
  const [perLine, setPerLine] = useState(8);

  const run = (input: string): ToolOutcome<string> => {
    if (!input) return ok("");
    if (direction === "decode") {
      const decoded = binaryToText(input);
      if (!decoded.ok) return decoded;
      return ok(decoded.value);
    }

    const groups = textToBinary(input).split(" ");
    const gap = separator === "newline" ? "\n" : separator === "comma" ? "," : separator === "none" ? "" : " ";
    const width = Number(perLine) > 0 ? Number(perLine) : groups.length;
    const lines: string[] = [];
    for (let index = 0; index < groups.length; index += width) {
      lines.push(groups.slice(index, index + width).join(gap));
    }
    return ok(lines.join("\n"));
  };

  return (
    <DualTextShell
      inputLabel={direction === "encode" ? "Text" : "Binary digits"}
      outputLabel={direction === "encode" ? "8-bit UTF-8 binary" : "Decoded text"}
      inputPlaceholder={direction === "encode" ? "Hello" : "01001000 01100101 01101100 01101100 01101111"}
      onRun={run}
      runLabel={direction === "encode" ? "Text to binary" : "Binary to text"}
      downloadName={direction === "encode" ? "text-as-binary.txt" : "binary-as-text.txt"}
      options={
        <div className="flex flex-wrap items-end gap-4">
          <div className="space-y-1.5">
            <label htmlFor="t2b-direction" className="block text-sm font-medium">Direction</label>
            <select
              id="t2b-direction"
              value={direction}
              onChange={(event) => setDirection(event.target.value as Direction)}
              className="h-10 rounded-md border border-input bg-background px-3 text-sm"
            >
              <option value="encode">Text → binary</option>
              <option value="decode">Binary → text</option>
            </select>
          </div>
          {direction === "encode" ? (
            <>
              <div className="space-y-1.5">
                <label htmlFor="t2b-sep" className="block text-sm font-medium">Byte separator</label>
                <select
                  id="t2b-sep"
                  value={separator}
                  onChange={(event) => setSeparator(event.target.value as Separator)}
                  className="h-10 rounded-md border border-input bg-background px-3 text-sm"
                >
                  <option value="space">Space</option>
                  <option value="newline">New line</option>
                  <option value="comma">Comma</option>
                  <option value="none">None</option>
                </select>
              </div>
              <div className="space-y-1.5">
                <label htmlFor="t2b-width" className="block text-sm font-medium">Bytes per line</label>
                <input
                  id="t2b-width"
                  type="number"
                  min={1}
                  max={64}
                  value={perLine}
                  onChange={(event) => setPerLine(Number(event.target.value))}
                  className="h-10 w-24 rounded-md border border-input bg-background px-3 text-sm"
                />
              </div>
            </>
          ) : null}
          <p className="text-xs text-muted-foreground">
            {direction === "encode"
              ? "Each byte is exactly eight digits; emoji occupy several bytes."
              : "Spaces, commas and new lines are accepted between 8-digit bytes."}
          </p>
        </div>
      }
      footer={() => (
        <p>
          Text is encoded as UTF-8 only — UTF-16, GBK and other legacy encodings are out of scope
          (use the text encoding converter). Decoding rejects any group that is not exactly eight
          binary digits instead of guessing.
        </p>
      )}
    />
  );
}
