"use client";

/** Plain-text note saved only in this browser, with UTF-8 download. */

import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { copyText } from "@/lib/tools-kit/copy";
import { downloadText } from "@/lib/tools-kit/download";
import { load, save, storageAvailable } from "@/lib/tools-kit/local-store";

const KEY = "craftisle-notepad-v1";

export default function OnlineNotepadTool() {
  const [text, setText] = useState(() => load(KEY, ""));
  const [persistent, setPersistent] = useState(true);
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    setPersistent(storageAvailable());
  }, []);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      const okSave = save(KEY, text);
      setSaved(okSave);
    }, 300);
    return () => window.clearTimeout(timer);
  }, [text]);

  const words = text.trim() ? text.trim().split(/\s+/).length : 0;
  const characters = Array.from(text).length;

  return (
    <div className="space-y-4">
      <div className="space-y-1.5">
        <label htmlFor="notepad" className="block text-sm font-medium">Note</label>
        <Textarea id="notepad" value={text} rows={18} onChange={(event) => setText(event.target.value)}
          placeholder="Type a draft here. It is saved in this browser only."
          className="min-h-[360px] font-mono text-sm" />
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <Button type="button" variant="outline" onClick={() => { void copyText(text).then(() => undefined); }} disabled={!text}>Copy</Button>
        <Button type="button" variant="outline" onClick={() => downloadText(text, "note.txt")} disabled={!text}>Download .txt</Button>
        <Button type="button" variant="ghost" onClick={() => setText("")}>Clear</Button>
      </div>
      <div aria-live="polite" className="space-y-1 text-sm text-muted-foreground">
        <p>{words} words · {characters} characters</p>
        <p>
          {persistent
            ? saved ? "Saved in this browser." : "Saving…"
            : "Storage unavailable — this note lasts only for the current session."}
        </p>
        <p>
          This is a single local draft: no encryption, no upload, no sync across devices and no version
          history. Clearing browser data permanently removes it.
        </p>
      </div>
    </div>
  );
}
