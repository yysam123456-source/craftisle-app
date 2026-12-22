"use client";

/** Port number lookup — well-known ports, by number or service name. */

import { DualTextShell } from "@/components/tools/shells/DualTextShell";
import { findPorts } from "@/lib/tools-kit/net-tables";
import { fail, ok, type ToolOutcome } from "@/lib/tools-kit/types";

export default function PortNumberLookupTool() {
  const run = (input: string): ToolOutcome<string> => {
    const queries = input.split(/[\s,]+/).map((token) => token.trim()).filter(Boolean);
    if (queries.length === 0) return fail("Type a port number or a service name.");

    const out: string[] = [];
    for (const query of queries) {
      const hits = findPorts(query);
      if (hits.length === 0) {
        out.push(`${query}\tnot in the table`);
        const numeric = Number(query);
        if (/^\d+$/.test(query) && numeric >= 0 && numeric <= 1023) {
          out.push("\t(0–1023 is the system range; a port without a name here is simply unassigned or vendor-specific)");
        } else if (/^\d+$/.test(query)) {
          out.push("\t(above 1023 is the user/registered range — usually the application's own choice)");
        }
        continue;
      }
      for (const hit of hits) {
        out.push(`${hit.port}\t${hit.service}\t${hit.transport}${hit.note ? `\t${hit.note}` : ""}`);
      }
    }
    return ok(out.join("\n"));
  };

  return (
    <DualTextShell
      inputLabel="Ports or service names"
      outputLabel="Lookup result"
      inputPlaceholder={"443\npostgres\n8080, ssh"}
      onRun={run}
      runLabel="Look up"
      downloadName="ports.txt"
      rows={4}
      footer={() => (
        <p>
          The table holds the well-known ports a browser-era admin actually meets — web, mail, DNS, database, container
          and media ports — with the transport they normally use. A missing number means the port is unassigned or
          vendor-specific, not that it is free: 1024–49151 is the registered range and 49152–65535 is ephemeral, so the
          same number can mean different things on different stacks. Anything above 1023 answering on your own machine is
          worth identifying with the owning process. Lookups are a local table match, so scanned host lists stay on your
          machine.
        </p>
      )}
    />
  );
}
