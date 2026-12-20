"use client";

/**
 * Image to ASCII Art — luminance-mapped text art you can copy or save as .txt.
 * No colour ANSI, and the output is only grid-aligned in a monospace font.
 */

import { useEffect, useState } from "react";
import { FileDropShell } from "@/components/tools/shells/FileDropShell";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { copyText } from "@/lib/tools-kit/copy";
import { downloadText } from "@/lib/tools-kit/download";
import { bitmapFromFile } from "@/lib/tools-kit/image-canvas";
import { ASCII_RAMPS, asciiFromBitmap, type AsciiRamp } from "@/lib/tools-kit/image-pixel";

const RAMPS: { value: AsciiRamp; label: string }[] = [
  { value: "10", label: "10 levels — .:-=+*#%@" },
  { value: "70", label: "70 levels — fine detail" },
  { value: "blocks", label: "Blocks — ░▒▓█" },
];

function AsciiRunner({ files, clear }: { files: File[]; clear: () => void }) {
  const [width, setWidth] = useState(100);
  const [ramp, setRamp] = useState<AsciiRamp>("10");
  const [invert, setInvert] = useState(false);
  const [output, setOutput] = useState<string>("");
  const [message, setMessage] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    let cancelled = false;

    const run = async () => {
      setMessage(null);
      const file = files[0];
      const decoded = await bitmapFromFile(file, { maxSide: 1200 });
      if (cancelled) return;
      if (!decoded.ok) {
        setOutput("");
        setMessage(decoded.issues[0].message);
        return;
      }
      setOutput(asciiFromBitmap(decoded.value, { width, ramp, invert }));
    };

    void run();
    return () => {
      cancelled = true;
    };
  }, [files, invert, ramp, width]);

  const lines = output ? output.split("\n") : [];

  return (
    <div className="space-y-4" aria-live="polite">
      <div className="flex flex-wrap items-end gap-4">
        <div className="space-y-1.5">
          <label htmlFor="iaa-width" className="block text-sm font-medium">
            Width · {width} characters
          </label>
          <input
            id="iaa-width"
            type="range"
            min={40}
            max={200}
            value={width}
            onChange={(event) => setWidth(Number(event.target.value))}
            className="w-56"
          />
        </div>
        <div className="space-y-1.5">
          <label htmlFor="iaa-ramp" className="block text-sm font-medium">
            Character set
          </label>
          <select
            id="iaa-ramp"
            value={ramp}
            onChange={(event) => setRamp(event.target.value as AsciiRamp)}
            className="h-10 rounded-md border border-input bg-background px-3 text-sm"
          >
            {RAMPS.map((entry) => (
              <option key={entry.value} value={entry.value}>
                {entry.label}
              </option>
            ))}
          </select>
        </div>
        <label className="flex items-center gap-2 text-sm">
          <input type="checkbox" checked={invert} onChange={(event) => setInvert(event.target.checked)} />
          Invert (light on dark)
        </label>
        <Button
          type="button"
          variant="outline"
          onClick={async () => setCopied(await copyText(output))}
          disabled={!output}
        >
          {copied ? "Copied" : "Copy text"}
        </Button>
        <Button
          type="button"
          variant="outline"
          onClick={() => downloadText(output, "ascii-art.txt", "text/plain;charset=utf-8")}
          disabled={!output}
        >
          Download .txt
        </Button>
        <Button type="button" variant="ghost" onClick={clear}>
          Start over
        </Button>
      </div>

      {message && (
        <p className="rounded-md border border-amber-300 bg-amber-50 px-3 py-2 text-sm text-amber-900 dark:border-amber-800 dark:bg-amber-950/40 dark:text-amber-200">
          {message}
        </p>
      )}

      {output ? (
        <>
          <Textarea
            value={output}
            readOnly
            rows={18}
            spellCheck={false}
            aria-label="ASCII art output"
            className="font-mono text-[10px] leading-[1.05] min-h-[320px] whitespace-pre"
          />
          <p className="text-sm text-muted-foreground">
            {lines.length} line(s) × {width} characters. Only a luminance mapping — no colour ANSI codes —
            and the result lines up only in a monospace font.
          </p>
        </>
      ) : (
        <p className="text-sm text-muted-foreground">
          Drop an image to convert it. Brightness decides which character a pixel becomes.
        </p>
      )}
    </div>
  );
}

export default function ImageToAsciiArtTool() {
  return (
    <FileDropShell
      accept="image/*"
      maxBytes={30 * 1024 * 1024}
      instructions="Drop one image. It is sampled to a character grid on this device and written out as plain text you can copy."
      renderResult={(files, { clear }) => <AsciiRunner files={files} clear={clear} />}
    />
  );
}
