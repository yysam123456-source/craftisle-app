"use client";

/** MAC address reader: notation, bits, OUI and a curated vendor match. */

import { DualTextShell } from "@/components/tools/shells/DualTextShell";
import { blockRange, describeMac, tableSize } from "@/lib/tools-kit/oui";
import { fail, ok } from "@/lib/tools-kit/types";

export default function MacAddressLookupTool() {
  return (
    <DualTextShell
      inputLabel="MAC addresses"
      outputLabel="Address breakdown"
      inputPlaceholder={"00:1a:11:2b:3c:4d\naa-bb-cc-dd-ee-ff\n001a.112b.3c4d"}
      rows={12}
      runLabel="Read addresses"
      downloadName="mac-addresses.txt"
      onRun={(input) => {
        const lines = input.split(/\r?\n/).map((line) => line.trim()).filter(Boolean);
        if (lines.length === 0) return fail("Paste at least one MAC address.");
        const blocks: string[] = [];
        for (const line of lines) {
          const mac = describeMac(line);
          if (!mac.ok) {
            blocks.push(`# ${line}\n  ${mac.issues[0].message}`);
            continue;
          }
          const value = mac.value;
          const rows = [
            `# ${line}`,
            `canonical   ${value.canonical}`,
            `OUI         ${value.oui}   NIC ${value.nic}`,
            `vendor      ${value.vendor ?? value.localSoftware ?? "not in the curated table"}`,
            `bits        ${value.multicast ? "group" : "unicast"}, ${value.local ? "locally administered" : "globally unique"}`,
          ];
          if (value.block) {
            const range = blockRange(value.hex, value.block);
            rows.push(`block       ${value.block}, ${range.nicBits} NIC bits, ${range.count.toLocaleString("en-US")} addresses`);
            rows.push(`range       ${range.first} → ${range.last}`);
          }
          for (const warning of value.warnings) rows.push(`! ${warning}`);
          blocks.push(rows.join("\n"));
        }
        return ok(blocks.join("\n\n"));
      }}
      footer={
        <p className="text-xs text-muted-foreground">
          The table holds {tableSize()} prefixes, each checked against a vendor lookup service when it
          was added, so a miss means “not in this table” rather than “no vendor”. The group and local
          bits are read from the first octet, which is how multicast, randomised and virtual addresses
          are recognised.
        </p>
      }
    />
  );
}
