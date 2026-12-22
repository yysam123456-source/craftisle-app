"use client";

/** MAC ↔ IPv6 link-local: build fe80::/64 from a MAC, or recover the MAC. */

import { useState } from "react";
import { DualTextShell } from "@/components/tools/shells/DualTextShell";
import { eui64ToMac, formatIPv6, macToEui64, macToLinkLocal, parseIPv6, parseMac } from "@/lib/tools-kit/net-addressing";
import { fail, ok } from "@/lib/tools-kit/types";

export default function MacToIpv6LinkLocalTool() {
  const [mode, setMode] = useState<"to-link-local" | "to-mac">("to-link-local");

  return (
    <DualTextShell
      inputLabel={mode === "to-link-local" ? "MAC addresses" : "IPv6 addresses"}
      outputLabel={mode === "to-link-local" ? "Link-local addresses" : "MAC addresses"}
      inputPlaceholder={mode === "to-link-local" ? "00:1a:2b:3c:4d:5e" : "fe80::21a:2bff:fe3c:4d5e"}
      rows={12}
      runLabel={mode === "to-link-local" ? "Build fe80::" : "Recover MAC"}
      downloadName="link-local.txt"
      options={
        <div className="space-y-1.5">
          <label htmlFor="ll-mode" className="block text-sm font-medium">
            Direction
          </label>
          <select
            id="ll-mode"
            value={mode}
            onChange={(event) => setMode(event.target.value as "to-link-local" | "to-mac")}
            className="h-10 w-full rounded-md border border-input bg-background px-3 text-sm"
          >
            <option value="to-link-local">MAC → link-local</option>
            <option value="to-mac">link-local → MAC</option>
          </select>
        </div>
      }
      onRun={(input) => {
        const lines = input.split(/\r?\n/).map((line) => line.trim()).filter(Boolean);
        if (lines.length === 0) return fail("Paste at least one value.");
        const out: string[] = [];

        for (const line of lines) {
          if (mode === "to-link-local") {
            const mac = parseMac(line);
            if (!mac.ok) return mac;
            const eui = macToLinkLocal(mac.value);
            out.push(`# ${line}`);
            out.push(`EUI-64      ${macToEui64(mac.value).match(/.{4}/g)!.join(":")}`);
            out.push(`link-local  ${formatIPv6(eui)}`);
            out.push("");
            continue;
          }
          const parsed = parseIPv6(line.replace(/\/\d+$/, ""));
          if (!parsed.ok) return parsed;
          const value = parsed.value;
          // Link-local addresses live in fe80::/10; anything else is not reversible here.
          if ((value & (0xffc0n << 112n)) !== (0xfe80n << 112n)) {
            out.push(`# ${line}`);
            out.push("  ! That is not a fe80::/10 link-local address.");
            out.push("");
            continue;
          }
          const iid = value & 0xffff_ffff_ffff_ffffn;
          const mac = eui64ToMac(iid.toString(16).padStart(16, "0"));
          out.push(`# ${line}`);
          out.push(/^[0-9a-f]{12}$/i.test(mac) ? `MAC         ${mac.match(/.{2}/g)!.join(":")}` : "MAC         not an EUI-64 derived identifier");
          out.push("");
        }
        return ok(out.join("\n").trimEnd());
      }}
      footer={
        <p className="text-xs text-muted-foreground">
          The interface identifier flips the universal/local bit of the MAC and inserts ff:fe in the
          middle. Reversing it only works for addresses built that way — privacy extensions and
          stable-privacy addresses carry no MAC at all.
        </p>
      }
    />
  );
}
