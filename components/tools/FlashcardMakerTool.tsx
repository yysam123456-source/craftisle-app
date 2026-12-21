"use client";

/** Local flashcards with shuffle/quiz and browser-only persistence. */

import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { copyText } from "@/lib/tools-kit/copy";
import { downloadText } from "@/lib/tools-kit/download";
import { flashcardsFromText, type Flashcard } from "@/lib/tools-kit/text-visual";
import { load, save, storageAvailable } from "@/lib/tools-kit/local-store";

const KEY = "craftisle-flashcards-v1";

export default function FlashcardMakerTool() {
  const [source, setSource] = useState(() => load(KEY, "question: answer\nsecond question: second answer"));
  const [cards, setCards] = useState<Flashcard[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [index, setIndex] = useState(0);
  const [revealed, setRevealed] = useState(false);
  const [persistent, setPersistent] = useState(true);

  useEffect(() => {
    setPersistent(storageAvailable());
    const outcome = flashcardsFromText(source);
    if (!outcome.ok) {
      setError(outcome.issues[0].message);
      setCards([]);
      return;
    }
    setError(null);
    setCards(outcome.value);
    setIndex((previous) => Math.min(previous, Math.max(0, outcome.value.length - 1)));
    save(KEY, source);
  }, [source]);

  const shuffle = () => {
    setCards((previous) => {
      const next = previous.slice();
      for (let i = next.length - 1; i > 0; i -= 1) {
        const j = Math.floor(Math.random() * (i + 1));
        [next[i], next[j]] = [next[j], next[i]];
      }
      return next;
    });
    setIndex(0);
    setRevealed(false);
  };

  const current = cards[index];

  return (
    <div className="space-y-5">
      <div className="grid gap-4 lg:grid-cols-2">
        <div className="space-y-1.5">
          <label htmlFor="fc-source" className="block text-sm font-medium">Cards (one per line)</label>
          <Textarea id="fc-source" value={source} rows={8} onChange={(event) => setSource(event.target.value)} className="font-mono text-xs" />
          <p className="text-xs text-muted-foreground">Use <code>front: back</code>, <code>front — back</code> or a tab.</p>
        </div>
        <div className="space-y-3">
          <div className="space-y-1.5">
            <label className="block text-sm font-medium">Quiz</label>
            <div className="min-h-[8rem] rounded-xl border bg-card p-5 text-center">
              {error ? <p className="text-sm text-amber-700">{error}</p> : current ? (
                <>
                  <p className="text-lg font-medium">{current.front}</p>
                  <p className="mt-3 text-sm text-muted-foreground">{revealed ? current.back : "Click Reveal to see the answer."}</p>
                </>
              ) : <p className="text-sm text-muted-foreground">Cards appear here.</p>}
            </div>
          </div>
          <div className="flex flex-wrap gap-2">
            <Button type="button" onClick={() => setRevealed(true)} disabled={!current}>Reveal</Button>
            <Button type="button" variant="outline" onClick={() => { setRevealed(false); setIndex((previous) => (previous + 1) % Math.max(1, cards.length)); }} disabled={cards.length === 0}>Next</Button>
            <Button type="button" variant="outline" onClick={shuffle} disabled={cards.length === 0}>Shuffle</Button>
          </div>
          <p className="text-xs text-muted-foreground">Card {cards.length === 0 ? 0 : index + 1} of {cards.length}</p>
        </div>
      </div>

      <div className="flex flex-wrap gap-2">
        <Button type="button" variant="outline" onClick={() => { void copyText(source).then(() => undefined); }} disabled={!source}>Copy deck</Button>
        <Button type="button" variant="outline" onClick={() => downloadText(source, "flashcards.txt")} disabled={!source}>Download deck</Button>
      </div>
      <p className="text-sm text-muted-foreground">
        {persistent
          ? "Your deck is saved in this browser's localStorage only. Clearing site data removes it."
          : "localStorage is unavailable here — the deck lasts only for this session."}
        There is no cloud sync, no account and no spaced-repetition scheduling.
      </p>
    </div>
  );
}
