"use client";

/** BIN + CUE to ISO: strip the sector headers off a raw disc dump. */

import { useEffect, useMemo, useState } from "react";
import { FileDropShell } from "@/components/tools/shells/FileDropShell";
import { Button } from "@/components/ui/button";
import { downloadBlob } from "@/lib/tools-kit/download";
import { describeLayout, detectImage, parseCue, rawToIso, sectorsToMsf, type ImageLayout } from "@/lib/tools-kit/disc-image";
import { fmtBytes } from "@/lib/tools-kit/format";

const MAX_BYTES = 1_500 * 1024 * 1024;

export default function BinCueToIsoConverterTool() {
  return (
    <FileDropShell
      accept=".bin,.cue,application/octet-stream"
      multiple
      maxFiles={2}
      maxBytes={MAX_BYTES}
      instructions="Drop a .cue and its .bin together. The image is read in this tab, the 2352-byte sector headers and error-correction bytes are stripped, and you get a plain .iso that ordinary tools can open."
      renderResult={(files) => <Converter files={files} />}
    />
  );
}

function Converter({ files }: { files: File[] }) {
  const [layout, setLayout] = useState<ImageLayout | null>(null);
  const [iso, setIso] = useState<Uint8Array | null>(null);
  const [status, setStatus] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const cueFile = files.find((file) => /\.cue$/i.test(file.name)) ?? null;
  const binFile = files.find((file) => /\.bin$/i.test(file.name)) ?? null;

  const cue = useMemo(() => {
    if (!cueFile) return null;
    return cueFile.text().then((text) => parseCue(text));
  }, [cueFile]);

  useEffect(() => {
    setLayout(null);
    setIso(null);
    setStatus(null);
  }, [files]);

  async function convert() {
    if (!binFile) return;
    setBusy(true);
    setStatus("Reading the image…");
    try {
      const bytes = new Uint8Array(await binFile.arrayBuffer());
      const detected = detectImage(bytes);
      setLayout(detected);
      const out = rawToIso(bytes, detected);
      setIso(out);
      setStatus(`Wrote ${fmtBytes(out.length)} of ISO data from ${detected.sectors.toLocaleString()} sectors.`);
    } catch (cause) {
      setStatus((cause as Error).message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-3 text-sm">
        <span className={binFile ? "text-muted-foreground" : "text-destructive"}>
          {binFile ? `Image: ${binFile.name} (${fmtBytes(binFile.size)})` : "Add the .bin file as well as the .cue."}
        </span>
        {cueFile ? <span className="text-muted-foreground">Cue: {cueFile.name}</span> : null}
        <Button size="sm" onClick={convert} disabled={!binFile || busy}>
          {busy ? "Converting…" : "Convert to ISO"}
        </Button>
        {iso ? (
          <Button
            size="sm"
            variant="outline"
            onClick={() => downloadBlob(new Blob([iso as BlobPart], { type: "application/x-iso9660-image" }), (cueFile ? cueFile.name.replace(/\.cue$/i, "") : "disc") + ".iso")}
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
            {layout.sectorSize === 2352
              ? `Every 2352-byte sector kept its 2048 user bytes starting at byte ${layout.dataOffset}.`
              : "This was already an ISO; the copy is byte-for-byte identical."}
          </p>
        </div>
      ) : null}

      <TrackList cuePromise={cue} />
    </div>
  );
}

function TrackList({ cuePromise }: { cuePromise: Promise<import("@/lib/tools-kit/disc-image").CueSheet> | null }) {
  const [sheet, setSheet] = useState<import("@/lib/tools-kit/disc-image").CueSheet | null>(null);

  useEffect(() => {
    let cancelled = false;
    if (!cuePromise) {
      setSheet(null);
      return;
    }
    cuePromise.then((parsed) => {
      if (!cancelled) setSheet(parsed);
    });
    return () => {
      cancelled = true;
    };
  }, [cuePromise]);

  if (!sheet || sheet.tracks.length === 0) {
    return <p className="text-xs text-muted-foreground">With a .cue file the track list appears here, with its INDEX 01 start times.</p>;
  }

  return (
    <div className="overflow-x-auto rounded-md border">
      <table className="w-full text-sm">
        <thead>
          <tr className="text-left text-xs text-muted-foreground">
            <th className="py-1 pl-2">Track</th>
            <th className="py-1">Mode</th>
            <th className="py-1 text-right pr-2">Start</th>
          </tr>
        </thead>
        <tbody>
          {sheet.tracks.map((track) => (
            <tr key={track.number} className="border-t">
              <td className="py-0.5 pl-2 tabular-nums">{String(track.number).padStart(2, "0")}</td>
              <td className="py-0.5">{track.mode}</td>
              <td className="py-0.5 pr-2 text-right tabular-nums">{sectorsToMsf(track.index01)}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <p className="px-2 py-1 text-xs text-muted-foreground">
        A cue with several tracks and mixed modes cannot be flattened into one ISO: the ISO is the data track. Audio tracks stay in the
        .bin.
      </p>
    </div>
  );
}
