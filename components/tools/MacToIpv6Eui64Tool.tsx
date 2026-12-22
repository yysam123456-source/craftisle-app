"use client";

/** MAC → EUI-64 interface identifier, link-local address and custom /64 address. */

import { useState } from "react";
import { DualTextShell } from "@/components/tools/shells/DualTextShell";
import { fail, ok, type ToolOutcome } from "@/lib/tools-kit/types";
import { formatIPv6, macToEui64, macToLinkLocal, macToPrefix64, parseMac } from "@/lib/tools-kit/net-addressing";

export default function MacToIpv6Eui64Tool() {
  const [prefix, setPrefix] = useState("2001:db8:1:2::");

  const run = (input: string): ToolOutcome<string> => {
    const lines = input.split(/\r?\n/).map((line) => line.trim()).filter(Boolean);
    if (lines.length === 0) return fail("Paste at least one MAC address.");

    const out: string[] = [];
    for (const line of lines) {
      const mac = parseMac(line);
      if (!mac.ok) return mac;
      const eui = macToEui64(mac.value);
      const linkLocal = formatIPv6(macToLinkLocal(mac.value));
      out.push(`# ${line.trim()}`);
      out.push(`MAC          ${mac.value.match(/.{2}/g)!.join(":")}`);
      out.push(`EUI-64       ${eui.match(/.{4}/g)!.join(":")}`);
      out.push(`link-local   ${linkLocal}/64`);
      if (prefix.trim()) {
        const global = macToPrefix64(prefix, mac.value);
        if (!global.ok) return global;
        out.push(`with prefix  ${formatIPv6(global.value)}`);
      }
      out.push("");
    }
    return ok(out.join("\n").trimEnd());
  };

  return (
    <DualTextShell
      inputLabel="MAC addresses"
      outputLabel="EUI-64 addresses"
      inputPlaceholder={"00:1a:2b:3c:4d:5e\nAA-BB-CC-DD-EE-FF"}
      onRun={run}
      runLabel="Build EUI-64"
      downloadName="eui64.txt"
      options={
        <div className="space-y-1.5">
          <label htmlFor="eui-prefix" className="block text-sm font-medium">
            /64 prefix for a global address (optional)
          </label>
          <input
            id="eui-prefix"
            value={prefix}
            onChange={(event) => setPrefix(event.target.value)}
            className="h-10 w-full rounded-md border border-input bg-background px-3 font-mono text-sm"
            placeholder="2001:db8:1:2::"
          />
        </div>
      }
      footer={() => (
        <p>
          The interface identifier is built from the 48-bit MAC by inserting <span className="font-mono">ff:fe</span> in
          the middle and flipping the universal/local bit of the first octet — that is the whole of RFC 4291 Appendix A.
          The link-local column always uses <span className="font-mono">fe80::/64</span>. Private, randomised MACs (the
          second hex digit is 2, 6, A or E after the flip) produce identifiers that are locally administered, which is
          expected on modern phones and laptops. Conversion is local; no address is resolved or sent anywhere.
        </p>
      )}
    />
  );
}
