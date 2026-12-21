"use client";

/** Font → WOFF1. The approved wawoff2 WASM module cannot bundle in a browser. */

import { useEffect, useState } from "react";
import { FileDropShell } from "@/components/tools/shells/FileDropShell";
import { downloadBlob } from "@/lib/tools-kit/download";
import { Button } from "@/components/ui/button";
import { fmtBytes } from "@/lib/tools-kit/format";
import { parseSfnt, woff1Encode } from "@/lib/tools-kit/font-kit";
import { MAX_BYTES } from "@/lib/tools-kit/types";

async function deflate(bytes: Uint8Array): Promise<Uint8Array> {
  if (typeof CompressionStream === "undefined") throw new Error("CompressionStream is unavailable in this browser.");
  const stream = new Blob([bytes as BlobPart]).stream().pipeThrough(new CompressionStream("deflate"));
  return new Uint8Array(await new Response(stream).arrayBuffer());
}

interface WoffReportProps {
  file: File;
}

function WoffReport({ file }: WoffReportProps) {
  const [result, setResult] = useState<{ bytes: Uint8Array; original: number } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(true);

  useEffect(() => {
    let cancelled = false;
    setBusy(true);
    setResult(null);
    setError(null);
    void file
      .arrayBuffer()
      .then((buffer) => {
        const parsed = parseSfnt(new Uint8Array(buffer));
        if (!parsed.ok) throw new Error(parsed.issues[0].message);
        return woff1Encode(parsed.value, deflate);
      })
      .then((outcome) => {
        if (cancelled) return;
        if (!outcome.ok) setError(outcome.issues[0].message);
        else setResult({ bytes: outcome.value, original: file.size });
      })
      .catch((reason: unknown) => {
        if (!cancelled) setError(reason instanceof Error ? reason.message : "The font could not be converted.");
      })
      .finally(() => {
        if (!cancelled) setBusy(false);
      });
    return () => {
      cancelled = true;
    };
  }, [file]);

  const download = () => {
    if (!result) return;
    const name = `${file.name.replace(/\.(ttf|otf)$/i, "")}.woff`;
    downloadBlob(new Blob([result.bytes as BlobPart], { type: "font/woff" }), name);
  };

  return (
    <div className="space-y-3 rounded-xl border bg-card p-4" aria-live="polite">
      <p className="text-sm text-muted-foreground">{file.name} · {fmtBytes(file.size)}</p>
      {busy ? <p className="text-sm text-muted-foreground">Compressing tables locally…</p> : null}
      {error ? <p className="rounded-md border border-amber-300 bg-amber-50 p-2 text-sm text-amber-900">{error}</p> : null}
      {result ? (
        <>
          <p className="text-sm">
            WOFF1 output: <strong>{fmtBytes(result.bytes.length)}</strong> from {fmtBytes(result.original)} original
            {result.bytes.length >= result.original ? " (compression did not help for this font)" : ""}.
          </p>
          <Button type="button" onClick={download}>Download .woff</Button>
        </>
      ) : null}
    </div>
  );
}

export default function FontToWoff2Tool() {
  return (
    <div className="space-y-4">
      <p className="rounded-md border border-amber-300 bg-amber-50 p-3 text-sm text-amber-900 dark:border-amber-800 dark:bg-amber-950/40 dark:text-amber-200">
        Honest limitation: this page outputs WOFF1 (<code>.woff</code>), not WOFF2. Browsers have no WOFF2
        encoder, and the approved WASM encoder cannot be bundled for the web. The file name and download
        reflect what is actually produced.
      </p>
      <FileDropShell
        accept=".ttf,.otf,font/ttf,font/otf"
        maxBytes={MAX_BYTES.image}
        multiple
        maxFiles={10}
        instructions="TTF or OTF input only. Tables are compressed with the browser's deflate stream; nothing is uploaded."
        renderResult={(files) => (
          <div className="space-y-4">
            {files.map((file, index) => <WoffReport key={`${file.name}-${file.size}-${index}`} file={file} />)}
          </div>
        )}
      />
      <p className="text-sm text-muted-foreground">
        CFF and variable-font tables are copied rather than transformed, so their size and fidelity may
        differ from a dedicated converter.
      </p>
    </div>
  );
}
