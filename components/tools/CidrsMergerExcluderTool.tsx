"use client";

/**
 * CIDR merge + exclude. Paste a block list, optionally paste blocks to carve
 * out, and read back the minimal covering set. All arithmetic is local.
 */

import { useState } from "react";
import { DualTextShell } from "@/components/tools/shells/DualTextShell";
import { formatCidr, formatIPv4, planCidrs } from "@/lib/tools-kit/net-addressing";
import { fail, ok, type ToolOutcome } from "@/lib/tools-kit/types";

export default function CidrsMergerExcluderTool() {
  const [exclude, setExclude] = useState("");

  const run = (input: string): ToolOutcome<string> => {
    if (!input.trim()) return fail("Paste at least one IPv4 block, one per line.");
    const plan = planCidrs(input, exclude);
    if (!plan.ok) return plan;
    const { include, exclude: excluded, remaining, addressCount } = plan.value;
    const before = input.split(/\r?\n/).filter((line) => line.trim()).length;

    const lines: string[] = [];
    lines.push(`# ${before} input line(s) → ${include.length} merged block(s)`);
    for (const block of include) lines.push(`${formatCidr(block)}\t(${2 ** (32 - block.prefix)} addresses)`);
    if (excluded.length) {
      lines.push("");
      lines.push(`# excluded (${excluded.length} block(s))`);
      for (const block of excluded) lines.push(`${formatCidr(block)}`);
      lines.push("");
      lines.push(`# remaining (${remaining.length} range(s), ${addressCount} address(es))`);
      for (const range of remaining) {
        const single = range.start === range.end;
        lines.push(single ? formatIPv4(range.start) : `${formatIPv4(range.start)} - ${formatIPv4(range.end)}`);
      }
    }
    return ok(lines.join("\n"));
  };

  return (
    <DualTextShell
      inputLabel="Blocks to keep"
      outputLabel="Merged result"
      inputPlaceholder={"10.0.0.0/24\n10.0.1.0/24\n192.168.1.0/25"}
      onRun={run}
      runLabel="Merge blocks"
      downloadName="cidr-plan.txt"
      options={
        <div className="space-y-1.5">
          <label htmlFor="cidr-exclude" className="block text-sm font-medium">
            Blocks to exclude (optional)
          </label>
          <textarea
            id="cidr-exclude"
            value={exclude}
            onChange={(event) => setExclude(event.target.value)}
            rows={3}
            placeholder={"10.0.1.128/25"}
            className="w-full rounded-md border border-input bg-background px-3 py-2 font-mono text-sm"
          />
          <p className="text-xs text-muted-foreground">
            Blank lines and lines starting with # are ignored. A bare address counts as /32.
          </p>
        </div>
      }
      footer={() => (
        <p>
          Merging turns overlapping and adjacent blocks into the smallest covering set; excluding subtracts
          the second list and re-splits whatever is left into aligned blocks. Arithmetic uses unsigned
          32-bit integers, so a /0 covers the whole space and no address leaks past 255.255.255.255.
          Everything runs in your browser, so internal IP plans never leave the machine.
        </p>
      )}
    />
  );
}
