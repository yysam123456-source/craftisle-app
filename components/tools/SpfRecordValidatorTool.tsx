"use client";

/** SPF record validator — mechanisms, qualifiers and the 10-lookup budget. */

import { DualTextShell } from "@/components/tools/shells/DualTextShell";
import { analyseSpf } from "@/lib/tools-kit/net-records";
import { fail, ok, type ToolOutcome } from "@/lib/tools-kit/types";

export default function SpfRecordValidatorTool() {
  const run = (input: string): ToolOutcome<string> => {
    const record = input.split(/\r?\n/).find((line) => /v=spf1/i.test(line));
    if (!record) return fail("No v=spf1 record found in the input.");
    const report = analyseSpf(record);
    if (!report.ok) return report;

    const out: string[] = [];
    out.push(`# ${report.value.mechanisms.length} mechanism(s), ${report.value.lookupCount} DNS lookup(s) counted`);
    out.push("");
    out.push("qualifier  mechanism            argument                       lookup");
    for (const mechanism of report.value.mechanisms) {
      out.push(
        `${mechanism.qualifier}          ${mechanism.kind.padEnd(20)} ${(mechanism.argument || "-").padEnd(30)} ${mechanism.countsTowardLimit ? "yes" : "no"}`
      );
    }
    out.push("");
    out.push("# qualifier meaning: + pass, - fail, ~ softfail, ? neutral");
    if (report.value.warnings.length) {
      out.push("");
      out.push("# warnings");
      for (const warning of report.value.warnings) out.push(`- ${warning}`);
    }
    return ok(out.join("\n"));
  };

  return (
    <DualTextShell
      inputLabel="SPF record"
      outputLabel="Mechanism breakdown"
      inputPlaceholder={"v=spf1 include:_spf.google.com ip4:203.0.113.0/24 ~all"}
      onRun={run}
      runLabel="Validate"
      downloadName="spf.txt"
      rows={6}
      footer={() => (
        <p>
          SPF is evaluated left to right and the first matching mechanism decides the verdict, which is why the{" "}
          <span className="font-mono">all</span> mechanism belongs at the end — anything after it is dead code. Mechanisms
          that trigger a DNS query (<span className="font-mono">include</span>, <span className="font-mono">a</span>,{" "}
          <span className="font-mono">mx</span>, <span className="font-mono">ptr</span>, <span className="font-mono">exists</span>,{" "}
          <span className="font-mono">redirect</span>) share a budget of ten per check; going over produces a permanent error
          at the receiver, not a soft fail. This validator counts what one record implies locally — it does not resolve
          names, so nested includes are not expanded and the real total can only be lower-bounded here.
        </p>
      )}
    />
  );
}
