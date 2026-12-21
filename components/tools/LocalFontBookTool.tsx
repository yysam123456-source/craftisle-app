"use client";

/** List fonts installed on the device via the Local Font Access API. */

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { copyText } from "@/lib/tools-kit/copy";
import { listLocalFonts } from "@/lib/tools-kit/font-kit";

const COMMON_FONTS = ["Arial", "Calibri", "Courier New", "Georgia", "Helvetica", "Noto Sans", "Segoe UI", "Times New Roman", "Verdana"];

export default function LocalFontBookTool() {
  const [fonts, setFonts] = useState<string[]>([]);
  const [message, setMessage] = useState<string | null>(null);
  const [preview, setPreview] = useState("The quick brown fox jumps over the lazy dog");
  const [copied, setCopied] = useState(false);

  const list = async () => {
    setMessage(null);
    const outcome = await listLocalFonts();
    if (!outcome.ok) {
      setFonts([]);
      setMessage(outcome.issues[0].message);
      return;
    }
    setFonts(outcome.value);
    setMessage(`Found ${outcome.value.length} font families. Nothing was uploaded.`);
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center gap-2">
        <Button type="button" onClick={() => void list()}>List installed fonts</Button>
        <Button type="button" variant="outline" onClick={() => { void copyText(fonts.join("\n")).then(setCopied); }} disabled={fonts.length === 0}>
          {copied ? "Copied" : "Copy font names"}
        </Button>
      </div>

      {message ? <p className="rounded-md border border-amber-300 bg-amber-50 p-3 text-sm text-amber-900 dark:border-amber-800 dark:bg-amber-950/40 dark:text-amber-200">{message}</p> : null}

      {fonts.length > 0 ? (
        <div className="grid gap-4 lg:grid-cols-2">
          <div>
            <p className="mb-2 text-sm font-medium">Font families ({fonts.length})</p>
            <ul className="max-h-96 overflow-auto rounded-xl border bg-card p-2 text-sm">
              {fonts.map((font) => <li key={font} className="rounded px-2 py-1 hover:bg-muted">{font}</li>)}
            </ul>
          </div>
          <div className="space-y-2">
            <label htmlFor="lfb-preview" className="block text-sm font-medium">Preview text</label>
            <Textarea id="lfb-preview" value={preview} rows={3} onChange={(event) => setPreview(event.target.value)} />
            <p className="text-sm text-muted-foreground">Select a font name above to preview it here.</p>
          </div>
        </div>
      ) : (
        <div className="space-y-2">
          <p className="text-sm font-medium">Common system fonts (reference only, not detected)</p>
          <p className="text-sm text-muted-foreground">{COMMON_FONTS.join(" · ")}</p>
        </div>
      )}

      <p className="text-sm text-muted-foreground">
        The Local Font Access API is available in Chrome and Edge only and requires your permission.
        If it is missing or declined, this page shows a reference list instead — it does not probe your
        system by other means. Font data is never uploaded.
      </p>
    </div>
  );
}
