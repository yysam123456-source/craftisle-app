"use client";

/** NATO phonetic alphabet encoder and decoder with a quick reference table. */

import { useState } from "react";
import { DualTextShell } from "@/components/tools/shells/DualTextShell";
import { NATO_WORDS, natoDecode, natoEncode } from "@/lib/tools-kit/text-i18n";
import { ok, type ToolOutcome } from "@/lib/tools-kit/types";

export default function NatoPhoneticAlphabetTranslatorTool() {
  const [direction, setDirection] = useState<"encode" | "decode">("encode");
  const [keepPunctuation, setKeepPunctuation] = useState(true);

  const run = (input: string): ToolOutcome<string> => {
    if (!input.trim()) return ok("");
    return direction === "encode" ? ok(natoEncode(input, keepPunctuation)) : natoDecode(input);
  };

  return (
    <DualTextShell
      inputLabel={direction === "encode" ? "Letters and digits" : "NATO words"}
      outputLabel={direction === "encode" ? "NATO words" : "Decoded text"}
      inputPlaceholder={direction === "encode" ? "ABC-123" : "Alfa Bravo Charlie"}
      onRun={run}
      runLabel={direction === "encode" ? "Spell out" : "Decode"}
      downloadName="nato-text.txt"
      options={
        <div className="flex flex-wrap items-end gap-4">
          <div className="space-y-1.5">
            <label htmlFor="nato-direction" className="block text-sm font-medium">Direction</label>
            <select id="nato-direction" value={direction} onChange={(event) => setDirection(event.target.value as "encode" | "decode")}
              className="h-10 rounded-md border border-input bg-background px-3 text-sm">
              <option value="encode">Text → NATO</option>
              <option value="decode">NATO → Text</option>
            </select>
          </div>
          {direction === "encode" ? (
            <label className="flex items-center gap-2 text-sm">
              <input type="checkbox" checked={keepPunctuation} onChange={(event) => setKeepPunctuation(event.target.checked)} />
              Keep punctuation and spaces
            </label>
          ) : null}
        </div>
      }
      footer={() => (
        <div className="space-y-2">
          <p>
            Only A–Z and 0–9 are translated. Decoding needs exact NATO words (Alfa, Juliett, X-ray);
            an unknown word produces a readable error. Other military alphabets are not supported.
          </p>
          <details className="text-xs">
            <summary className="cursor-pointer">Full alphabet</summary>
            <p className="mt-2 font-mono leading-relaxed">
              {Object.entries(NATO_WORDS).map(([letter, word]) => `${letter}=${word}`).join(" · ")}
            </p>
          </details>
        </div>
      )}
    />
  );
}
