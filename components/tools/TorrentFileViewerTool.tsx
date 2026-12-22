"use client";

/** Read a .torrent file: metadata, file list, trackers, consistency warnings. */

import { useEffect, useState } from "react";
import { FileDropShell } from "@/components/tools/shells/FileDropShell";
import { Button } from "@/components/ui/button";
import { copyText } from "@/lib/tools-kit/copy";
import { downloadText } from "@/lib/tools-kit/download";
import { formatTorrentSummary, parseBencode, summariseTorrent } from "@/lib/tools-kit/bencode";
import { ok, type ToolOutcome } from "@/lib/tools-kit/types";

function TorrentReport({ file }: { file: File }) {
  const [report, setReport] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    let cancelled = false;
    void file
      .arrayBuffer()
      .then((buffer): ToolOutcome<string> => {
        const parsed = parseBencode(new Uint8Array(buffer));
        if (!parsed.ok) return parsed;
        const summary = summariseTorrent(parsed.value);
        if (!summary.ok) return summary;
        return ok(formatTorrentSummary(summary.value));
      })
      .then((outcome) => {
        if (cancelled) return;
        if (outcome.ok) {
          setReport(outcome.value);
          setError(null);
        } else {
          setError(outcome.issues.map((issue) => issue.message).join(" "));
          setReport(null);
        }
      })
      .catch(() => {
        if (!cancelled) {
          setError("The file could not be read from disk.");
          setReport(null);
        }
      });
    return () => {
      cancelled = true;
    };
  }, [file]);

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap gap-2">
        <Button
          type="button"
          variant="outline"
          size="sm"
          disabled={!report}
          onClick={() => {
            if (!report) return;
            void copyText(report).then(() => {
              setCopied(true);
              window.setTimeout(() => setCopied(false), 1500);
            });
          }}
        >
          {copied ? "Copied" : "Copy"}
        </Button>
        <Button
          type="button"
          variant="outline"
          size="sm"
          disabled={!report}
          onClick={() => {
            if (report) downloadText(report, "torrent-summary.txt");
          }}
        >
          Download
        </Button>
      </div>
      {error ? (
        <p className="rounded-md border border-destructive/40 bg-destructive/5 px-3 py-2 text-sm text-destructive">
          {error}
        </p>
      ) : (
        <pre className="max-h-[28rem] overflow-auto rounded-md border border-input bg-muted/30 p-3 font-mono text-xs leading-relaxed whitespace-pre">
          {report ?? "Reading…"}
        </pre>
      )}
    </div>
  );
}

export default function TorrentFileViewerTool() {
  return (
    <FileDropShell
      accept=".torrent,application/x-bittorrent"
      maxBytes={8 * 1024 * 1024}
      maxFiles={1}
      instructions="Drop a .torrent file. It is decoded in this tab; the file and its announce URLs are never uploaded."
      renderResult={(files) => (files[0] ? <TorrentReport file={files[0]} /> : null)}
    />
  );
}
