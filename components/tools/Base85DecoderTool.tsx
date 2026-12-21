"use client";

/**
 * Base85 Decoder — Adobe Ascii85 (`<~ … ~>`) back to bytes and text.
 */

import { DualTextShell } from "@/components/tools/shells/DualTextShell";
import { Button } from "@/components/ui/button";
import { ascii85Decode, base16Encode } from "@/lib/tools-kit/encoding";
import { downloadBlob } from "@/lib/tools-kit/download";
import { fail, ok, type ToolOutcome } from "@/lib/tools-kit/types";

export default function Base85DecoderTool() {
  const run = (input: string): ToolOutcome<string> => {
    if (!input.trim()) return ok("");
    const decoded = ascii85Decode(input);
    if (!decoded.ok) return fail(decoded.issues[0].message);
    const bytes = decoded.value;
    let strict = true;
    let text = "";
    try {
      text = new TextDecoder("utf-8", { fatal: true }).decode(bytes);
    } catch {
      strict = false;
      text = new TextDecoder("utf-8", { fatal: false }).decode(bytes);
    }
    return ok([`Bytes: ${bytes.length}`, `Hex: ${base16Encode(bytes)}`, strict ? "UTF-8: valid" : "UTF-8: lossy", "", text].join("\n"));
  };

  return (
    <DualTextShell
      inputLabel="Ascii85 text"
      outputLabel="Decoded text"
      inputPlaceholder={'<~87cURD]i,"Ebo73~>'}
      initialInput=""
      onRun={run}
      runLabel="Decode"
      downloadName="decoded.txt"
      options={<p className="text-xs text-muted-foreground">Adobe Ascii85 only — Z85, RFC 1924 and the b85 variant are not supported. Whitespace is ignored and <span className="font-mono">&lt;~ … ~&gt;</span> framing is optional.</p>}
      derive={(input) => {
        const decoded = ascii85Decode(input);
        if (!decoded.ok) return null;
        return (
          <div className="space-y-2">
            <p className="font-mono text-xs text-muted-foreground">{base16Encode(decoded.value)}</p>
            <Button
              type="button"
              size="sm"
              variant="outline"
              onClick={() =>
                downloadBlob(
                  new Blob([decoded.value as BlobPart], { type: "application/octet-stream" }),
                  "decoded.bin"
                )
              }
            >
              Download .bin
            </Button>
          </div>
        );
      }}
    />
  );
}
