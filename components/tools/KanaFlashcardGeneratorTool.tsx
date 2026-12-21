"use client";

/** Printable A4 kana flashcards via the shared SVG sheet shell. */

import { useState } from "react";
import { SvgSheetShell } from "@/components/tools/shells/SvgSheetShell";
import { KANA_CARD_SETS, kanaFlashcardSvg } from "@/lib/tools-kit/text-visual";

export default function KanaFlashcardGeneratorTool() {
  const [selected, setSelected] = useState<string[]>([KANA_CARD_SETS[0].name]);
  const [showRomaji, setShowRomaji] = useState(true);
  const result = kanaFlashcardSvg(selected, showRomaji);

  const toggle = (name: string) => {
    setSelected((previous) => previous.includes(name) ? previous.filter((item) => item !== name) : [...previous, name]);
  };

  return (
    <SvgSheetShell
      svg={result.ok ? result.value : '<svg xmlns="http://www.w3.org/2000/svg" width="100" height="20"><text x="0" y="15">Choose a row</text></svg>'}
      alt="Printable kana flashcard sheet"
      exportName="kana-flashcards"
      controls={
        <>
          <div className="flex flex-wrap gap-3">
            {KANA_CARD_SETS.map((set) => (
              <label key={set.name} className="flex items-center gap-2 text-sm">
                <input type="checkbox" checked={selected.includes(set.name)} onChange={() => toggle(set.name)} />
                {set.name}
              </label>
            ))}
          </div>
          <label className="flex items-center gap-2 text-sm">
            <input type="checkbox" checked={showRomaji} onChange={(event) => setShowRomaji(event.target.checked)} />
            Show romaji
          </label>
        </>
      }
      message={result.ok ? null : result.issues[0].message}
      footnote={
        <p>
          The sheet is a black-and-white-friendly A4 grid with cut lines. It contains only the common
          kana listed above and has no audio; use the kana converter for pronunciation practice.
          Printing uses a hidden iframe so site navigation never appears on paper.
        </p>
      }
    />
  );
}
