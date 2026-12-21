"use client";

/** Hiragana/Katakana ↔ romaji with clearly bounded rules. */

import { useState } from "react";
import { DualTextShell } from "@/components/tools/shells/DualTextShell";
import { kanaToRomaji, romajiToKana } from "@/lib/tools-kit/text-i18n";
import { ok, type ToolOutcome } from "@/lib/tools-kit/types";

export default function KanaRomajiConverterTool() {
  const [direction, setDirection] = useState<"kana" | "romaji">("kana");
  const [katakana, setKatakana] = useState(false);

  const run = (input: string): ToolOutcome<string> => {
    if (!input.trim()) return ok("");
    const result = direction === "kana" ? kanaToRomaji(input) : romajiToKana(input);
    let text = result.text;
    if (direction === "romaji" && katakana) {
      text = Array.from(text).map((char) => {
        const code = char.codePointAt(0) ?? 0;
        return code >= 0x3041 && code <= 0x309f ? String.fromCodePoint(code + 0x60) : char;
      }).join("");
    }
    return ok(text);
  };

  return (
    <DualTextShell
      inputLabel={direction === "kana" ? "Hiragana or Katakana" : "Romaji"}
      outputLabel={direction === "kana" ? "Romaji" : "Kana"}
      inputPlaceholder={direction === "kana" ? "こんにちは" : "konnichiha"}
      onRun={run}
      runLabel="Convert"
      downloadName="kana-romaji.txt"
      options={
        <div className="flex flex-wrap items-end gap-4">
          <div className="space-y-1.5">
            <label htmlFor="kr-direction" className="block text-sm font-medium">Direction</label>
            <select id="kr-direction" value={direction} onChange={(event) => setDirection(event.target.value as "kana" | "romaji")}
              className="h-10 rounded-md border border-input bg-background px-3 text-sm">
              <option value="kana">Kana → Romaji</option>
              <option value="romaji">Romaji → Kana</option>
            </select>
          </div>
          {direction === "romaji" ? (
            <label className="flex items-center gap-2 text-sm">
              <input type="checkbox" checked={katakana} onChange={(event) => setKatakana(event.target.checked)} />
              Output Katakana
            </label>
          ) : null}
        </div>
      }
      footer={() => (
        <p>
          The rule table covers the common gojūon, voiced, half-voiced and small combinations. It does
          not handle contextual particle readings — は is written <code>ha</code> here even when spoken
          as <code>wa</code>, and を likewise. Long vowels are approximated.
        </p>
      )}
    />
  );
}
