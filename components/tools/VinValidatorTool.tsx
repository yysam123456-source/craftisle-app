"use client";

/** VIN format, 9th-position check digit and model-year code. */

import { DualTextShell } from "@/components/tools/shells/DualTextShell";
import { parseIdList, validateVin } from "@/lib/tools-kit/validator-ids";
import { ok, type ToolOutcome } from "@/lib/tools-kit/types";

export default function VinValidatorTool() {
  const run = (input: string): ToolOutcome<string> => {
    const ids = parseIdList(input);
    if (ids.length === 0) return ok("");
    const lines = ["input,valid,check_char,expected,model_year,reason"];
    for (const id of ids) {
      const outcome = validateVin(id);
      if (!outcome.ok) {
        lines.push(`"${id.replace(/"/g, '""')}",false,,,,"${outcome.issues[0].message.replace(/"/g, '""')}"`);
        continue;
      }
      const result = outcome.value;
      lines.push(
        `"${result.value}",${result.valid},${result.checkChar},${result.expected},${result.year ?? ""},"${result.reason.replace(/"/g, '""')}"`
      );
    }
    return ok(lines.join("\n"));
  };

  return (
    <DualTextShell
      inputLabel="VINs (one per line)"
      outputLabel="CSV report"
      inputPlaceholder="1HGCM82633A004352"
      onRun={run}
      runLabel="Validate VINs"
      downloadName="vin-validation.csv"
      downloadMime="text/csv;charset=utf-8"
      footer={() => (
        <p>
          This checks the 17-character alphabet (I, O and Q are forbidden), the 9th-character check
          digit and reads the 10th character as a model year on a 30-year cycle. It does not look up
          the manufacturer, model, recall history, ownership or authenticity — nothing is sent anywhere.
        </p>
      )}
    />
  );
}
