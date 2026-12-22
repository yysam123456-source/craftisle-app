"use client";

/** IPv6 → MAC: recover the hardware address from an EUI-64 identifier. */

import { DualTextShell } from "@/components/tools/shells/DualTextShell";
import { fail, ok, type ToolOutcome } from "@/lib/tools-kit/types";
import { formatIPv6, ipv6ToMac, parseIPv6 } from "@/lib/tools-kit/net-addressing";

export default function Ipv6AddressToMacTool() {
  const run = (input: string): ToolOutcome<string> => {
    const lines = input.split(/\r?\n/).map((line) => line.trim()).filter(Boolean);
    if (lines.length === 0) return fail("Paste at least one IPv6 address.");

    const out: string[] = [];
    for (const line of lines) {
      const cleaned = line.replace(/\/(\d{1,3})$/, "");
      const parsed = parseIPv6(cleaned);
      if (!parsed.ok) return parsed;
      const recovered = ipv6ToMac(parsed.value);
      out.push(`# ${line}`);
      out.push(`canonical   ${formatIPv6(parsed.value)}`);
      if (!recovered.ok) {
        out.push(`result      no EUI-64 — ${recovered.issues[0].message}`);
        out.push("");
        continue;
      }
      out.push(`kind        ${recovered.value.kind}`);
      out.push(`EUI-64      ${recovered.value.eui64.match(/.{4}/g)!.join(":")}`);
      out.push(`MAC         ${recovered.value.mac.match(/.{2}/g)!.join(":")}`);
      out.push("");
    }
    return ok(out.join("\n").trimEnd());
  };

  return (
    <DualTextShell
      inputLabel="IPv6 addresses"
      outputLabel="Hardware address"
      inputPlaceholder={"fe80::21a:2bff:fe3c:4d5e\n2001:db8:1:2:21a:2bff:fe3c:4d5e"}
      onRun={run}
      runLabel="Recover MAC"
      downloadName="mac-from-ipv6.txt"
      hideDownload
      footer={() => (
        <p>
          Only addresses that embed an EUI-64 identifier can be reversed — the recoverable half is the <span className="font-mono">ff:fe</span>{" "}
          marker sitting in the middle of the interface identifier, and the universal/local bit is flipped back on the way
          out. Most modern devices use privacy extensions (RFC 4941), which replace that identifier with a random value on
          purpose, so a plain <span className="font-mono">2001:db8::/32</span> client address usually has no MAC inside it and
          this tool says so instead of inventing one. Zone identifiers such as <span className="font-mono">%en0</span> and a
          trailing prefix length are ignored. Nothing is resolved over the network.
        </p>
      )}
    />
  );
}
