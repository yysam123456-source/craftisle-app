"use client";

/** Magnet link viewer — xt / dn / tr / ws and both info-hash encodings. */

import { DualTextShell } from "@/components/tools/shells/DualTextShell";
import { parseMagnet } from "@/lib/tools-kit/net-records";
import { fail, ok, type ToolOutcome } from "@/lib/tools-kit/types";

export default function MagnetLinkViewerTool() {
  const run = (input: string): ToolOutcome<string> => {
    const links = input.split(/\r?\n/).map((line) => line.trim()).filter(Boolean);
    if (links.length === 0) return fail("Paste a magnet link.");

    const out: string[] = [];
    for (const link of links) {
      const parsed = parseMagnet(link);
      if (!parsed.ok) return parsed;
      const report = parsed.value;
      out.push("# magnet");
      if (report.dn) out.push(`display name   ${report.dn}`);
      out.push(`exact source   ${report.xt.join("\n               ")}`);
      if (report.infoHash) {
        out.push(`info hash      ${report.infoHash.hex}`);
        out.push(`encoding       ${report.infoHash.kind}`);
      }
      if (report.exactLength) {
        const bytes = Number(report.exactLength);
        out.push(`exact length   ${report.exactLength} bytes${Number.isFinite(bytes) ? ` (${(bytes / 1024 / 1024).toFixed(1)} MB)` : ""}`);
      }
      out.push(`trackers       ${report.trackers.length}`);
      for (const tracker of report.trackers) out.push(`  ${tracker}`);
      if (report.webSeeds.length) {
        out.push(`web seeds      ${report.webSeeds.length}`);
        for (const seed of report.webSeeds) out.push(`  ${seed}`);
      }
      out.push("");
    }
    return ok(out.join("\n").trimEnd());
  };

  return (
    <DualTextShell
      inputLabel="Magnet links"
      outputLabel="Contents"
      inputPlaceholder={"magnet:?xt=urn:btih:c12fe1c06bba254a9dc9f519b335aa7c1367a88a&dn=debian.iso&tr=udp://tracker.example:6969"}
      onRun={run}
      runLabel="Inspect"
      downloadName="magnet.txt"
      rows={5}
      footer={() => (
        <p>
          A magnet link carries only an identifier, not the file: <span className="font-mono">xt=urn:btih:</span> names the
          torrent by its 20-byte info hash, either as 40 hex characters or as the older 32-character base32 form, which this
          tool converts for comparison. <span className="font-mono">dn</span> is a suggested display name written by whoever
          made the link — it is not verified and can say anything, so treat it as a label, not a fact. Trackers and web
          seeds only tell the client where to look, and DHT-only links carry none at all. Nothing is fetched or announced
          here: the link is parsed as text in your browser.
        </p>
      )}
    />
  );
}
