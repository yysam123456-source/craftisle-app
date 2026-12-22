"use client";

/** DMARC aggregate report reader: summarise an RUA XML attachment. */

import { DualTextShell } from "@/components/tools/shells/DualTextShell";
import { formatDmarcSummary, parseDmarcReport } from "@/lib/tools-kit/dmarc-reports";
import { ok } from "@/lib/tools-kit/types";

const SAMPLE = `<?xml version="1.0" encoding="UTF-8"?>
<feedback>
  <report_metadata>
    <org_name>Example Receiver</org_name>
    <email>dmarc-reports@receiver.example</email>
    <report_id>2026-12-21T00:00:00Z_example.com</report_id>
    <date_range><begin>1766275200</begin><end>1766361600</end></date_range>
  </report_metadata>
  <policy_published>
    <domain>example.com</domain><p>quarantine</p>
  </policy_published>
  <record>
    <row><source_ip>203.0.113.24</source_ip><count>42</count>
      <policy_evaluated><disposition>none</disposition><dkim>pass</dkim><spf>pass</spf></policy_evaluated>
    </row>
    <identifiers><header_from>example.com</header_from></identifiers>
    <auth_results><dkim><domain>example.com</domain><result>pass</result></dkim><spf><domain>example.com</domain><result>pass</result></spf></auth_results>
  </record>
  <record>
    <row><source_ip>198.51.100.7</source_ip><count>6</count>
      <policy_evaluated><disposition>quarantine</disposition><dkim>fail</dkim><spf>fail</spf></policy_evaluated>
    </row>
    <identifiers><header_from>example.com</header_from><envelope_from>bounce.other.example</envelope_from></identifiers>
    <auth_results><spf><domain>bounce.other.example</domain><result>softfail</result></spf></auth_results>
  </record>
</feedback>`;

export default function DmarcReportViewerTool() {
  return (
    <DualTextShell
      inputLabel="DMARC aggregate report (XML)"
      outputLabel="Report summary"
      inputPlaceholder={"Paste the XML from the report attachment…"}
      initialInput={SAMPLE}
      rows={16}
      runLabel="Summarise report"
      downloadName="dmarc-summary.txt"
      onRun={(input) => {
        const report = parseDmarcReport(input);
        if (!report.ok) return report;
        return ok(formatDmarcSummary(report.value));
      }}
      footer={
        <p className="text-xs text-muted-foreground">
          One report per run. Records are grouped by source IP so a single noisy sender cannot hide
          behind forty small ones; the alignment counts use the policy verdict, not the raw one.
        </p>
      }
    />
  );
}
