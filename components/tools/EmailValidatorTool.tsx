"use client";

/**
 * Email Validator — syntax checks with common-typo suggestions, in bulk.
 * No MX lookup, no verification email, no network request at all.
 */

import { DualTextShell } from "@/components/tools/shells/DualTextShell";
import { validateEmailList } from "@/lib/tools-kit/email";
import { fail, ok, type ToolOutcome } from "@/lib/tools-kit/types";

export default function EmailValidatorTool() {
  const run = (input: string): ToolOutcome<string> => {
    if (!input.trim()) return ok("");
    const result = validateEmailList(input);
    if (!result.ok) return fail(result.issues[0].message);
    return ok(result.value.csv);
  };

  return (
    <DualTextShell
      inputLabel="Email addresses (one per line)"
      outputLabel="CSV report"
      inputPlaceholder={"ada@example.com\nnot-an-email\nsupport@gmial.com"}
      initialInput=""
      onRun={run}
      runLabel="Validate"
      downloadName="email-validation.csv"
      downloadMime="text/csv;charset=utf-8"
      options={
        <p className="text-xs text-muted-foreground">
          Addresses may be separated by newlines, commas or semicolons. Duplicates are removed
          case-insensitively and counted. The report columns are: email, valid, reason, suggestion.
        </p>
      }
      footer={(output) => {
        if (!output) return null;
        const rows = output.split("\n").slice(1).filter(Boolean);
        const valid = rows.filter((row) => row.includes(",yes,")).length;
        const invalid = rows.length - valid;
        return (
          <p className="text-sm text-muted-foreground">
            {rows.length} unique address(es) checked: {valid} valid-looking, {invalid} with a problem.
            A syntax pass never proves the mailbox exists — this tool makes no network request, so
            there is no MX lookup and no test email.
          </p>
        );
      }}
    />
  );
}
