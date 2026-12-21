"use client";

/** Batch ISBN-10/13 check digits and two-way conversion. */

import { DualTextShell } from "@/components/tools/shells/DualTextShell";
import { parseIdList, validateIsbn } from "@/lib/tools-kit/validator-ids";
import { ok, type ToolOutcome } from "@/lib/tools-kit/types";

export default function IsbnValidatorTool() {
  const run = (input: string): ToolOutcome<string> => {
    const ids = parseIdList(input);
    if (ids.length === 0) return ok("");
    const lines = ["input,kind,valid,converted,reason"];
    for (const id of ids) {
      const outcome = validateIsbn(id);
      if (!outcome.ok) {
        lines.push(`"${id.replace(/"/g, '""')}",,,,"${outcome.issues[0].message.replace(/"/g, '""')}"`);
        continue;
      }
      const result = outcome.value;
      lines.push(
        `"${result.value}",${result.kind ?? ""},${result.valid},"${result.converted ?? ""}","${result.reason.replace(/"/g, '""')}"`
      );
    }
    return ok(lines.join("\n"));
  };

  return (
    <DualTextShell
      inputLabel="ISBNs (one per line)"
      outputLabel="CSV report"
      inputPlaceholder={"9780306406157\n0306406152"}
      onRun={run}
      runLabel="Validate ISBNs"
      downloadName="isbn-validation.csv"
      downloadMime="text/csv;charset=utf-8"
      footer={() => (
        <p>
          ISBN-10 uses a mod-11 check digit (X is valid); ISBN-13 uses mod-10. A correct check digit
          does not mean the book exists — this tool never queries an ISBN registry or bookstore.
          Conversion only works between a 978-prefixed ISBN-13 and ISBN-10.
        </p>
      )}
    />
  );
}
