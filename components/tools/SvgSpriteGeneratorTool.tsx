"use client";

/**
 * SVG Sprite Generator — combine icon files into one sprite of <symbol>
 * elements plus a ready-to-paste <use> snippet per icon.
 */

import { useEffect, useState } from "react";
import { FileDropShell } from "@/components/tools/shells/FileDropShell";
import { Button } from "@/components/ui/button";
import { copyText } from "@/lib/tools-kit/copy";
import { downloadText } from "@/lib/tools-kit/download";
import { fmtBytes } from "@/lib/tools-kit/format";
import { svgToSprite, type SpriteResult } from "@/lib/tools-kit/svg-codec";
import { MAX_BYTES } from "@/lib/tools-kit/types";

function SpriteRunner({ files, clear }: { files: File[]; clear: () => void }) {
  const [status, setStatus] = useState<"working" | "done" | "error">("working");
  const [message, setMessage] = useState<string | null>(null);
  const [result, setResult] = useState<SpriteResult | null>(null);
  const [copied, setCopied] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;

    const run = async () => {
      setStatus("working");
      setMessage(null);
      setResult(null);

      const sources: { name: string; src: string }[] = [];
      for (const file of files.slice(0, 50)) {
        sources.push({ name: file.name, src: await file.text() });
      }
      if (cancelled) return;

      const outcome = svgToSprite(sources);
      if (cancelled) return;
      if (!outcome.ok) {
        setStatus("error");
        setMessage(outcome.issues[0].message);
        return;
      }
      setResult(outcome.value);
      setStatus("done");
      if (outcome.value.warnings.length > 0) setMessage(outcome.value.warnings.join(" "));
    };

    void run();
    return () => {
      cancelled = true;
    };
  }, [files]);

  return (
    <div className="space-y-4" aria-live="polite">
      {status === "working" && <p className="text-sm text-muted-foreground">Reading the icons…</p>}

      {message && (
        <p className="rounded-md border border-amber-300 bg-amber-50 px-3 py-2 text-sm text-amber-900 dark:border-amber-800 dark:bg-amber-950/40 dark:text-amber-200">
          {message}
        </p>
      )}

      {result && (
        <>
          <div className="flex flex-wrap items-center gap-2">
            <Button
              type="button"
              onClick={() => downloadText(result.sprite, "sprite.svg", "image/svg+xml")}
            >
              Download sprite.svg
            </Button>
            <Button
              type="button"
              variant="outline"
              onClick={async () => {
                if (await copyText(result.sprite)) setCopied("sprite");
              }}
            >
              {copied === "sprite" ? "Copied" : "Copy sprite markup"}
            </Button>
            <Button type="button" variant="ghost" onClick={clear}>
              Start over
            </Button>
            <span className="text-sm text-muted-foreground">
              {result.symbols.length} symbol(s) · {fmtBytes(result.sprite.length)}
            </span>
          </div>

          <ul className="space-y-2">
            {result.symbols.map((symbol) => (
              <li key={symbol.id} className="rounded-lg border bg-card p-3 text-sm">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="font-medium">
                    #{symbol.id}{" "}
                    <span className="text-xs text-muted-foreground">({symbol.name}, viewBox {symbol.viewBox})</span>
                  </span>
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={async () => {
                      if (await copyText(symbol.useSnippet)) setCopied(symbol.id);
                    }}
                  >
                    {copied === symbol.id ? "Copied" : "Copy <use>"}
                  </Button>
                </div>
                <code className="mt-1 block break-all font-mono text-xs text-muted-foreground">
                  {symbol.useSnippet}
                </code>
              </li>
            ))}
          </ul>

          <p className="text-sm text-muted-foreground">
            The sprite's root element is hidden with <code>display:none</code>; reference an icon with the
            snippet above. <code>currentColor</code> passes through, so icons inherit text colour.
          </p>
        </>
      )}
    </div>
  );
}

export default function SvgSpriteGeneratorTool() {
  return (
    <FileDropShell
      accept=".svg,image/svg+xml"
      multiple
      maxFiles={50}
      maxBytes={MAX_BYTES.image}
      instructions="Drop up to 50 SVG icons. Each needs a viewBox (or a width and height to derive one from). Everything is assembled in your browser."
      renderResult={(files, { clear }) => <SpriteRunner files={files} clear={clear} />}
    />
  );
}
