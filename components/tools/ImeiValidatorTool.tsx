"use client";

/** Batch IMEI format + Luhn check. No device database is contacted. */

import { DualTextShell } from "@/components/tools/shells/DualTextShell";
import { parseIdList, validateImei } from "@/lib/tools-kit/validator-ids";
import { ok, type ToolOutcome } from "@/lib/tools-kit/types";

export default function ImeiValidatorTool() {
  const run = (input: string): ToolOutcome<string> => {
    const ids = parseIdList(input);
    if (ids.length === 0) return ok("");
    const lines = ["input,valid,check_digit,expected,reason"];
    for (const id of ids) {
      const outcome = validateImei(id);
      if (!outcome.ok) {
        lines.push(`"${id.replace(/"/g, '""')}",false,,,"${outcome.issues[0].message.replace(/"/g, '""')}"`);
        continue;
      }
      const result = outcome.value;
      lines.push(
        `"${result.value}",${result.valid},${result.checkDigit},${result.expected},"${result.reason.replace(/"/g, '""')}"`
      );
    }
    return ok(lines.join("\n"));
  };

  return (
    <DualTextShell
      inputLabel="IMEI numbers (one per line)"
      outputLabel="CSV report"
      inputPlaceholder={"490154203237518\n351209061234567"}
      onRun={run}
      runLabel="Validate IMEIs"
      downloadName="imei-validation.csv"
      downloadMime="text/csv;charset=utf-8"
      footer={() => (
        <p>
          This checks the 15-digit format and Luhn check digit only. A valid checksum does not prove
          that a device exists, is genuine, is not blacklisted, or belongs to you — no external
          database is queried.
        </p>
      )}
    />
  );
}
