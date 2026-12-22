"use client";

/** Registration block lookup: type, bit allocation and the covered range. */

import { DualTextShell } from "@/components/tools/shells/DualTextShell";
import { blockKindForPrefix, blockRange, describeMac, lookupPrefixes } from "@/lib/tools-kit/oui";
import { fail, ok } from "@/lib/tools-kit/types";

const DETAIL: Record<string, string> = {
  "MA-L": "Large block: 24 registry bits, 24 NIC bits. The classic OUI.",
  "MA-M": "Medium block: 28 registry bits, 20 NIC bits, shared by 16 customers.",
  "MA-S": "Small block: 36 registry bits, 12 NIC bits, shared by 4,096 customers.",
};

const hexOf = (input: string) => input.replace(/[^0-9a-fA-F]/g, "").toLowerCase();

export default function MacAddressBlockLookupTool() {
  return (
    <DualTextShell
      inputLabel="MAC address or registry prefix"
      outputLabel="Registration block"
      inputPlaceholder={"00:1a:11:2b:3c:4d\n70:b3:d5:0\n8c:1f:64:0a"}
      rows={10}
      runLabel="Describe block"
      downloadName="mac-blocks.txt"
      onRun={(input) => {
        const lines = input.split(/\r?\n/).map((line) => line.trim()).filter(Boolean);
        if (lines.length === 0) return fail("Paste a MAC address or a registry prefix.");
        const blocks: string[] = [];
        for (const line of lines) {
          const hex = hexOf(line);
          // A 6, 7 or 9 digit prefix already states its own registration shape.
          const prefixKind = hex.length === 12 ? null : blockKindForPrefix(hex);
          if (prefixKind) {
            const range = blockRange(hex, prefixKind);
            const known = lookupPrefixes(hex.slice(0, 6));
            const vendor = known.ok ? known.value[0]?.vendor : undefined;
            blocks.push(
              [
                `# ${line}`,
                `type        ${prefixKind} — ${DETAIL[prefixKind]}`,
                `registry    /${range.registryBits} bits`,
                `NIC bits    ${range.nicBits}`,
                `addresses   ${range.count.toLocaleString("en-US")}`,
                `range       ${range.first} → ${range.last}`,
                `holder      ${vendor ?? "not in the curated table"}`,
              ].join("\n"),
            );
            continue;
          }
          const mac = describeMac(line);
          if (!mac.ok) {
            blocks.push(`# ${line}\n  ${mac.issues[0].message}`);
            continue;
          }
          const value = mac.value;
          if (!value.block) {
            blocks.push(
              `# ${line}\n  prefix ${value.oui}: not in the curated table, so the registration type is unknown here. A 24-bit prefix is an MA-L, 28 bits MA-M, 36 bits MA-S; the registry lists every assignment.`,
            );
            continue;
          }
          const range = blockRange(value.hex, value.block);
          blocks.push(
            [
              `# ${line}`,
              `prefix      ${value.oui}`,
              `type        ${value.block} — ${DETAIL[value.block] ?? ""}`,
              `registry    /${range.registryBits} bits`,
              `NIC bits    ${range.nicBits}`,
              `addresses   ${range.count.toLocaleString("en-US")}`,
              `range       ${range.first} → ${range.last}`,
              `holder      ${value.vendor ?? "—"}`,
            ].join("\n"),
          );
        }
        return ok(blocks.join("\n\n"));
      }}
      footer={
        <p className="text-xs text-muted-foreground">
          The registration type follows the prefix length: 24 bits is MA-L, 28 is MA-M, 36 is MA-S, and
          the remaining bits are the customer&apos;s. A full MAC whose prefix is not in the table is
          reported as unknown rather than guessed.
        </p>
      }
    />
  );
}
