"use client";

/**
 * Base85 Encoder — UTF-8 text to Adobe Ascii85.
 */

import { useState } from "react";
import { DualTextShell } from "@/components/tools/shells/DualTextShell";
import { ascii85Encode } from "@/lib/tools-kit/encoding";
import { ok, type ToolOutcome } from "@/lib/tools-kit/types";

export default function Base85EncoderTool() {
  const [wrap, setWrap] = useState(false);

  const run = (input: string): ToolOutcome<string> => {
    if (!input.trim()) return ok("");
    const encoded = ascii85Encode(new TextEncoder().encode(input));
    if (!wrap) return ok(encoded);

    const body = encoded.slice(2, -2);
    const lines = body.match(/.{1,72}/g) ?? [];
    return ok(`<~${lines.join("\n")}~>`);
  };

  return (
    <DualTextShell
      inputLabel="Text"
      outputLabel="Ascii85"
      inputPlaceholder="Hello, world!"
      initialInput=""
      onRun={run}
      runLabel="Encode"
      downloadName="encoded.ascii85"
      options={
        <div className="flex flex-wrap items-end gap-4">
          <label className="flex items-center gap-2 text-sm">
            <input type="checkbox" checked={wrap} onChange={(event) => setWrap(event.target.checked)} />
            Wrap the body at 72 characters
          </label>
          <p className="text-xs text-muted-foreground">
            Output uses Adobe framing (<span className="font-mono">&lt;~ … ~&gt;</span>) and the <span className="font-mono">z</span> shortcut for four zero bytes.
          </p>
        </div>
      }
    />
  );
}
