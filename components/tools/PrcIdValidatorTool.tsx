"use client";

/** PRC resident ID format and GB 11643 check digit — no identity lookup. */

import { DualTextShell } from "@/components/tools/shells/DualTextShell";
import { parseIdList, validatePrcId } from "@/lib/tools-kit/validator-ids";
import { ok, type ToolOutcome } from "@/lib/tools-kit/types";

export default function PrcIdValidatorTool() {
  const run = (input: string): ToolOutcome<string> => {
    const ids = parseIdList(input);
    if (ids.length === 0) return ok("");
    const lines = ["input,valid,province,birth_date,sequence,check_char,expected,reason"];
    for (const id of ids) {
      const outcome = validatePrcId(id);
      if (!outcome.ok) {
        lines.push(`"${id.replace(/"/g, '""')}",false,,,,,,"${outcome.issues[0].message.replace(/"/g, '""')}"`);
        continue;
      }
      const result = outcome.value;
      lines.push(
        [
          `"${result.value}"`,
          result.valid,
          `"${result.province ?? ""}"`,
          `"${result.birthDate ?? ""}"`,
          `"${result.sequence ?? ""}"`,
          result.checkChar,
          result.expected,
          `"${result.reason.replace(/"/g, '""')}${result.upgradedFrom15 ? `; upgraded from 15 digits to ${result.upgradedFrom15}` : ""}"`,
        ].join(",")
      );
    }
    return ok(lines.join("\n"));
  };

  return (
    <DualTextShell
      inputLabel="Resident ID numbers (one per line)"
      outputLabel="CSV report"
      inputPlaceholder="11010519491231002X"
      onRun={run}
      runLabel="Validate IDs"
      downloadName="prc-id-validation.csv"
      downloadMime="text/csv;charset=utf-8"
      footer={() => (
        <p>
          This is a pure format and MOD 11-2 checksum check. It does not perform identity
          verification, does not query any government database, and does not prove that a certificate
          is valid. The province is resolved only to provincial level; 15-digit legacy numbers are
          upgraded with a 19xx birth year before checking.
        </p>
      )}
    />
  );
}
