"use client";

/** pcap viewer: packet count, protocol mix, busiest ports and top talkers. */

import { useEffect, useState } from "react";
import { FileDropShell } from "@/components/tools/shells/FileDropShell";
import { Button } from "@/components/ui/button";
import { copyText } from "@/lib/tools-kit/copy";
import { downloadText } from "@/lib/tools-kit/download";
import { formatCaptureReport, readPcap } from "@/lib/tools-kit/pcap";

const MAX_CAPTURE = 64 * 1024 * 1024;

function CaptureView({ file }: { file: File }) {
  const [report, setReport] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    let cancelled = false;
    void file
      .arrayBuffer()
      .then((buffer) => {
        const outcome = readPcap(new Uint8Array(buffer));
        if (cancelled) return;
        if (!outcome.ok) setError(outcome.issues[0].message);
        else setReport(formatCaptureReport(outcome.value));
      })
      .catch(() => {
        if (!cancelled) setError("The file could not be read in this browser.");
      });
    return () => {
      cancelled = true;
    };
  }, [file]);

  if (error) return <p className="text-sm text-amber-700">{error}</p>;
  if (!report) return <p className="text-sm text-muted-foreground">Reading the capture locally…</p>;
  return (
    <div className="space-y-3 rounded-xl border bg-card p-4">
      <pre className="max-h-96 overflow-auto rounded bg-muted p-3 text-xs">{report}</pre>
      <div className="flex flex-wrap gap-2">
        <Button type="button" variant="outline" size="sm" onClick={() => { void copyText(report).then(() => setCopied(true)); }}>
          {copied ? "Copied" : "Copy report"}
        </Button>
        <Button type="button" variant="outline" size="sm" onClick={() => downloadText(report, "capture-summary.txt")}>
          Download report
        </Button>
      </div>
    </div>
  );
}

export default function PcapViewerTool() {
  return (
    <div className="space-y-5">
      <FileDropShell
        accept=".pcap,.cap,application/vnd.tcpdump.pcap"
        maxBytes={MAX_CAPTURE}
        maxFiles={1}
        instructions="Drop a classic .pcap file (up to 64 MiB). pcapng must be converted to pcap first."
        renderResult={(files) => (files[0] ? <CaptureView key={files[0].name} file={files[0]} /> : null)}
      />
      <p className="text-sm text-muted-foreground">
        The reader covers Ethernet, raw IP, Linux cooked and loopback frames, then IPv4 and IPv6 down to
        the TCP and UDP ports. Payloads are not decoded and nothing is reassembled, so this is a
        traffic-shape view, not a protocol dissector.
      </p>
    </div>
  );
}
