"use client";

/** Find characters missing from a font's cmap, locally. */

import { useEffect, useState } from "react";
import { FileDropShell } from "@/components/tools/shells/FileDropShell";
import { Textarea } from "@/components/ui/textarea";
import { parseSfnt, readCmap } from "@/lib/tools-kit/font-kit";
import { MAX_BYTES } from "@/lib/tools-kit/types";

interface GlyphReportProps {
  file: File;
  text: string;
}

function GlyphReport({ file, text }: GlyphReportProps) {
  const [result, setResult] = useState<{ missing: string[]; coverage: number; format: number } | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    void file
      .arrayBuffer()
      .then((buffer) => parseSfnt(new Uint8Array(buffer)))
      .then((outcome) => {
        if (cancelled) return;
        if (!outcome.ok) {
          setError(outcome.issues[0].message);
          return;
        }
        const cmap = readCmap(outcome.value);
        if (!cmap.ok) {
          setError(cmap.issues[0].message);
          return;
        }
        const chars = Array.from(new Set(Array.from(text)));
        if (chars.length === 0) {
          setError("Enter some text to check against this font.");
          return;
        }
        const missing = chars.filter((char) => !cmap.value.mappings.has(char.codePointAt(0) as number));
        setResult({
          missing,
          coverage: ((chars.length - missing.length) / chars.length) * 100,
          format: cmap.value.format,
        });
      })
      .catch(() => {
        if (!cancelled) setError("The font could not be read in this browser.");
      });
    return () => {
      cancelled = true;
    };
  }, [file, text]);

  return (
    <div className="space-y-3 rounded-xl border bg-card p-4" aria-live="polite">
      {error ? <p className="text-sm text-amber-700">{error}</p> : null}
      {result ? (
        <>
          <p className="text-sm">
            cmap format {result.format} · coverage <strong>{result.coverage.toFixed(1)}%</strong> · missing {result.missing.length} character{result.missing.length === 1 ? "" : "s"}
          </p>
          <pre className="max-h-60 overflow-auto rounded bg-muted p-3 text-xs">
            {result.missing.length > 0
              ? result.missing.map((char) => `${char}  U+${(char.codePointAt(0) as number).toString(16).toUpperCase().padStart(4, "0")}`).join("\n")
              : "No missing characters in the pasted text."}
          </pre>
        </>
      ) : !error ? <p className="text-sm text-muted-foreground">Checking characters…</p> : null}
    </div>
  );
}

export default function FontGlyphCheckerTool() {
  const [text, setText] = useState("Craftisle 字体 123こんにちは");
  return (
    <div className="space-y-5">
      <FileDropShell
        accept=".ttf,.otf,.woff,font/ttf,font/otf,font/woff"
        maxBytes={MAX_BYTES.image}
        instructions="Choose a TTF, OTF or WOFF1 font; WOFF2 is not supported here."
        renderResult={(files) => (
          <GlyphReport key={`${files[0].name}-${files[0].size}`} file={files[0]} text={text} />
        )}
      />
      <div className="space-y-1.5">
        <label htmlFor="fgc-text" className="block text-sm font-medium">Characters to check</label>
        <Textarea
          id="fgc-text"
          value={text}
          rows={4}
          onChange={(event) => setText(event.target.value)}
          className="font-mono text-xs"
        />
      </div>
      <p className="text-sm text-muted-foreground">
        Only cmap formats 4 and 12 are read, and this checks character mapping — not whether a glyph
        looks correct. WOFF2 input is refused rather than silently misread.
      </p>
    </div>
  );
}
