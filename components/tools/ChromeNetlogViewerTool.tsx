"use client";

/** Chrome net-export log reader: hosts, failures, error codes, event mix. */

import { DualTextShell } from "@/components/tools/shells/DualTextShell";
import { formatNetlogSummary, summariseNetlog } from "@/lib/tools-kit/netlog";
import { fail, ok } from "@/lib/tools-kit/types";

export default function ChromeNetlogViewerTool() {
  return (
    <DualTextShell
      inputLabel="net-export log (JSON)"
      outputLabel="Request summary"
      inputPlaceholder={'{"constants":{"logEventTypes":{"URL_REQUEST":5}},"events":[…]}'}
      rows={14}
      runLabel="Summarise log"
      downloadName="netlog-summary.txt"
      onRun={(input) => {
        const summary = summariseNetlog(input);
        if (!summary.ok) return fail(summary.issues[0].message);
        return ok(formatNetlogSummary(summary.value));
      }}
      footer={
        <p className="text-xs text-muted-foreground">
          Chrome writes the log to <code>chrome://net-export</code>; pick “Include raw bytes” only if you
          need payloads, since it makes the file enormous. Requests are matched by source id, so a
          redirect shows as one row per hop. Byte-level detail (sockets, QUIC sessions, proxy steps) is
          counted in the event mix rather than expanded.
        </p>
      }
    />
  );
}
