"use client";

/** Vendor or prefix lookup against the curated OUI table. */

import { DualTextShell } from "@/components/tools/shells/DualTextShell";
import { blockKindForPrefix, blockRange, localPrefixCount, lookupPrefixes, tableSize } from "@/lib/tools-kit/oui";
import { fail, ok } from "@/lib/tools-kit/types";

export default function MacAddressVendorLookupTool() {
  return (
    <DualTextShell
      inputLabel="Vendor name or prefix"
      outputLabel="Matching prefixes"
      inputPlaceholder={"Apple\n00:1a:11\nqemu"}
      rows={10}
      runLabel="Look up"
      downloadName="oui-lookup.txt"
      onRun={(input) => {
        const lines = input.split(/\r?\n/).map((line) => line.trim()).filter(Boolean);
        if (lines.length === 0) return fail("Enter a vendor name or a prefix.");
        const blocks: string[] = [];
        for (const line of lines) {
          const found = lookupPrefixes(line);
          if (!found.ok) {
            blocks.push(`# ${line}\n  ${found.issues[0].message}`);
            continue;
          }
          const rows = [`# ${line}`];
          for (const entry of found.value) {
            const kind = blockKindForPrefix(entry.prefix);
            if (!kind) {
              rows.push(`  ${entry.prefix.replace(".", ":")}  not an IEEE assignment      ${entry.vendor}`);
              continue;
            }
            const range = blockRange(entry.prefix, kind);
            rows.push(
              `  ${entry.prefix.replace(".", ":")}  ${kind}  ${String(range.count).padStart(11)}  ${entry.vendor}`,
            );
          }
          rows.push(`  (${found.value.length} match${found.value.length === 1 ? "" : "es"})`);
          blocks.push(rows.join("\n"));
        }
        return ok(blocks.join("\n\n"));
      }}
      footer={
        <p className="text-xs text-muted-foreground">
          {tableSize()} registered prefixes plus {localPrefixCount()} locally administered ones, searched
          by vendor substring or by leading hex digits. The count column is how many addresses one
          registration covers: a 24-bit MA-L block is 16,777,216, a 28-bit MA-M block 1,048,576.
        </p>
      }
    />
  );
}
