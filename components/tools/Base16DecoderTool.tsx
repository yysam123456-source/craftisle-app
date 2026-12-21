"use client";

/**
 * Base16 Decoder — hex text to bytes, UTF-8 preview and a .bin download.
 */

import { DualTextShell } from "@/components/tools/shells/DualTextShell";
import { Button } from "@/components/ui/button";
import { base16Decode, base16Encode } from "@/lib/tools-kit/encoding";
import { downloadBlob } from "@/lib/tools-kit/download";
import { fmt } from "@/lib/tools-kit/format";
import { fail, ok, type ToolOutcome } from "@/lib/tools-kit/types";

export default function Base16DecoderTool() {
  const run = (input: string): ToolOutcome<string> => {
    if (!input.trim()) return ok("");
    const decoded = base16Decode(input);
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

    return ok(
      [
        `Bytes: ${bytes.length}`,
        `Hex: ${base16Encode(bytes)}`,
        strict ? "UTF-8: valid" : "UTF-8: invalid bytes were replaced with U+FFFD",
        "",
        text,
      ].join("\n")
    );
  };

  return (
    <DualTextShell
      inputLabel="Hex text"
      outputLabel="Decoded text"
      inputPlaceholder="48656c6c6f"
      initialInput=""
      onRun={run}
      runLabel="Decode"
      downloadName="decoded.txt"
      options={<p className="text-xs text-muted-foreground">Whitespace, colons and a leading 0x are ignored. An odd number of hex digits is an error, not a silent truncation.</p>}
      derive={(input) => {
        const decoded = base16Decode(input);
        if (!decoded.ok) return null;
        return (
          <div className="space-y-2">
            <p className="font-mono text-xs text-muted-foreground">
              {Array.from(decoded.value)
                .reduce<string[]>((rows, byte, index) => {
                  if (index % 16 === 0) rows.push("");
                  rows[rows.length - 1] += `${byte.toString(16).padStart(2, "0")} `;
                  return rows;
                }, [])
                .join("\n")}
            </p>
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
              Download .bin ({fmt(decoded.value.length, 0)} bytes)
            </Button>
          </div>
        );
      }}
    />
  );
}
