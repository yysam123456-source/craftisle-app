"use client";

/** Searchable IPA symbol picker — composed output stays in the browser. */

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { copyText } from "@/lib/tools-kit/copy";
import { downloadText } from "@/lib/tools-kit/download";
import { IPA_SYMBOLS } from "@/lib/tools-kit/text-i18n";

export default function IpaKeyboardTool() {
  const [composed, setComposed] = useState("");
  const [filter, setFilter] = useState("");
  const [copied, setCopied] = useState(false);

  const groups = IPA_SYMBOLS.map((group) => ({
    ...group,
    symbols: group.symbols.filter((symbol) => symbol.toLowerCase().includes(filter.toLowerCase())),
  })).filter((group) => group.symbols.length > 0);

  return (
    <div className="space-y-5">
      <div className="grid gap-4 lg:grid-cols-2">
        <div className="space-y-1.5">
          <label htmlFor="ipa-filter" className="block text-sm font-medium">Search symbols</label>
          <input id="ipa-filter" value={filter} placeholder="e.g. schwa or ʃ" onChange={(event) => setFilter(event.target.value)}
            className="h-10 w-full rounded-md border border-input bg-background px-3 text-sm" />
        </div>
        <div className="space-y-1.5">
          <label htmlFor="ipa-output" className="block text-sm font-medium">Composed transcription</label>
          <Textarea id="ipa-output" value={composed} rows={3} readOnly spellCheck={false}
            onChange={(event) => setComposed(event.target.value)}
            className="bg-muted/40 text-lg" />
        </div>
      </div>

      <div className="space-y-3">
        {groups.map((group) => (
          <div key={group.name} className="space-y-2 rounded-xl border bg-muted/20 p-3">
            <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">{group.name}</p>
            <div className="flex flex-wrap gap-2">
              {group.symbols.map((symbol) => (
                <Button key={symbol} type="button" variant="outline" size="sm"
                  onClick={() => setComposed((previous) => `${previous}${symbol}`)}
                  title={`Insert ${symbol}`} className="min-w-[2.5rem] text-lg">
                  {symbol}
                </Button>
              ))}
            </div>
          </div>
        ))}
        {groups.length === 0 ? <p className="text-sm text-muted-foreground">No symbols match that search.</p> : null}
      </div>

      <div className="flex flex-wrap gap-2">
        <Button type="button" onClick={() => { void copyText(composed).then(setCopied); }} disabled={!composed}>
          {copied ? "Copied" : "Copy transcription"}
        </Button>
        <Button type="button" variant="outline" onClick={() => downloadText(composed, "ipa-transcription.txt")} disabled={!composed}>
          Download
        </Button>
        <Button type="button" variant="ghost" onClick={() => setComposed("")}>Clear</Button>
      </div>
      <p className="text-sm text-muted-foreground">
        This is a curated set of common IPA symbols, not extIPA or every diacritic combination.
        Whether a symbol displays depends on your device fonts — use the font glyph checker if one
        appears as a box. Everything happens locally.
      </p>
    </div>
  );
}
