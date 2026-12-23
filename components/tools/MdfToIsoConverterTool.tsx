"use client";

/** MDF to ISO: many .mdf dumps are raw 2352-byte sectors; strip them down to ISO data. */

import { useState } from "react";
import { FileDropShell } from "@/components/tools/shells/FileDropShell";
import { Button } from "@/components/ui/button";
import { downloadBlob } from "@/lib/tools-kit/download";
import { describeLayout, detectImage, rawToIso, sectorsToMsf, type ImageLayout } from "@/lib/tools-kit/disc-image";
import { fmtBytes } from "@/lib/tools-kit/format";

const MAX_BYTES = 1_500 * 1024 * 1024;

export default function MdfToIsoConverterTool() {
  return (
    <FileDropShell
      accept=".mdf,.iso,application/octet-stream"
      maxBytes={MAX_BYTES}
      instructions="Drop an .mdf disc image. Raw 2352-byte sectors are detected from the sync pattern and stripped to plain 2048-byte ISO data. Already-ISO files pass through untouched."
      renderResult={(files) => <Converter file={files[0]} />}
    />
  );
}

function Converter({ file }: { file: File }) {
  const [layout, setLayout] = useState<ImageLayout | null>(null);
  const [iso, setIso] = useState<Uint8Array | null>(null);
  const [status, setStatus] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function convert() {
    setBusy(true);
    setStatus("Reading the image…");
    try {
      const bytes = new Uint8Array(await file.arrayBuffer());
      const detected = detectImage(bytes);
      setLayout(detected);
      const out = rawToIso(bytes, detected);
      setIso(out);
      setStatus(`Wrote ${fmtBytes(out.length)} from ${detected.sectors.toLocaleString()} sectors of ${fmtBytes(bytes.length)}.`);
    } catch (cause) {
      setStatus((cause as Error).message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-3 text-sm">
        <span className="text-muted-foreground">
          {file.name} · {fmtBytes(file.size)}
        </span>
        <Button size="sm" onClick={convert} disabled={busy}>
          {busy ? "Converting…" : "Convert to ISO"}
        </Button>
        {iso ? (
          <Button
            size="sm"
            variant="outline"
            onClick={() =>
              downloadBlob(new Blob([iso as BlobPart], { type: "application/x-iso9660-image" }), file.name.replace(/\.(mdf|bin|img)$/i, "") + ".iso")
            }
          >
            Download .iso
          </Button>
        ) : null}
      </div>

      {status ? <p className="text-sm text-muted-foreground">{status}</p> : null}

      {layout ? (
        <div className="rounded-md border p-3 text-sm">
          <p className="font-medium">{describeLayout(layout)}</p>
          <p className="mt-1 text-xs text-muted-foreground">
            Last sector starts at {sectorsToMsf(Math.max(0, layout.sectors - 1))}. Disc images are usually read in the order the sectors
            appear, so a clean strip is all an ISO needs.
          </p>
        </div>
      ) : null}

      <p className="text-xs text-muted-foreground">
        An .mdf paired with an .mds can describe a copy-protected or mixed-mode disc. Stripping raw sectors recovers the data track, not
        the protection; if the ISO does not open, the protection is why.
      </p>
    </div>
  );
}
