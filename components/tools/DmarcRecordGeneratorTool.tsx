"use client";

/** DMARC record generator — builds the TXT record and explains each tag. */

import { FieldCalcShell } from "@/components/tools/shells/FieldCalcShell";
import { buildDmarc, type DmarcValues } from "@/lib/tools-kit/net-records";
import { ok, type ResultRow, type ToolOutcome } from "@/lib/tools-kit/types";

export default function DmarcRecordGeneratorTool() {
  const compute = (values: Record<string, string>): ToolOutcome<ResultRow[]> => {
    const payload: DmarcValues = {
      policy: (values.policy as DmarcValues["policy"]) || "none",
      subdomainPolicy: (values.sp as DmarcValues["subdomainPolicy"]) || "",
      rua: values.rua || "",
      ruf: values.ruf || "",
      pct: values.pct || "",
      adkim: (values.adkim as DmarcValues["adkim"]) || "",
      aspf: (values.aspf as DmarcValues["aspf"]) || "",
      fo: values.fo || "",
      ri: values.ri || "",
    };
    const record = buildDmarc(payload);
    if (!record.ok) return record;

    const rows: ResultRow[] = [{ label: "TXT record", value: record.value, hint: "Publish at _dmarc.yourdomain.com" }];
    rows.push({
      label: "Host",
      value: "_dmarc (or _dmarc.sub for a subdomain policy)",
      hint: "Exactly one DMARC record may exist per host",
    });
    rows.push({ label: "Type", value: "TXT" });
    rows.push({
      label: "p",
      value: payload.policy,
      hint:
        payload.policy === "none"
          ? "Monitor only: receivers report but change nothing"
          : payload.policy === "quarantine"
            ? "Failing mail goes to spam or the junk folder"
            : "Failing mail is rejected outright",
    });
    if (payload.subdomainPolicy) {
      rows.push({ label: "sp", value: payload.subdomainPolicy, hint: "Applies to subdomains that have no record of their own" });
    }
    rows.push({
      label: "Alignment",
      value: `adkim=${payload.adkim || "r (relaxed)"}, aspf=${payload.aspf || "r (relaxed)"}`,
      hint: "Relaxed accepts a subdomain of the From domain; strict demands an exact match",
    });
    if (payload.pct) rows.push({ label: "pct", value: `${payload.pct}%`, hint: "Share of failing mail the policy is applied to" });
    if (payload.rua) rows.push({ label: "Reports", value: payload.rua, hint: "Aggregate reports arrive as XML once a day" });
    return ok(rows);
  };

  return (
    <FieldCalcShell
      fields={[
        {
          kind: "select",
          key: "policy",
          label: "Policy (p)",
          options: [
            { value: "none", label: "none — monitor only" },
            { value: "quarantine", label: "quarantine — spam folder" },
            { value: "reject", label: "reject — refuse the mail" },
          ],
        },
        {
          kind: "select",
          key: "sp",
          label: "Subdomain policy (sp, optional)",
          options: [
            { value: "", label: "inherit from p" },
            { value: "none", label: "none" },
            { value: "quarantine", label: "quarantine" },
            { value: "reject", label: "reject" },
          ],
        },
        { kind: "text", key: "rua", label: "Aggregate reports (rua)", placeholder: "mailto:dmarc@example.com" },
        { kind: "text", key: "ruf", label: "Forensic reports (ruf, optional)", placeholder: "mailto:forensic@example.com" },
        { kind: "number", key: "pct", label: "Percentage (pct, optional)", placeholder: "100", min: 0, max: 100 },
        {
          kind: "select",
          key: "adkim",
          label: "DKIM alignment",
          options: [
            { value: "", label: "relaxed (default)" },
            { value: "r", label: "relaxed (r)" },
            { value: "s", label: "strict (s)" },
          ],
        },
        {
          kind: "select",
          key: "aspf",
          label: "SPF alignment",
          options: [
            { value: "", label: "relaxed (default)" },
            { value: "r", label: "relaxed (r)" },
            { value: "s", label: "strict (s)" },
          ],
        },
      ]}
      initialValues={{ policy: "none", sp: "", rua: "", ruf: "", pct: "", adkim: "", aspf: "" }}
      compute={compute}
      resultLabel="DMARC record"
      footnote={
        <p>
          Start at <span className="font-mono">p=none</span> with a reporting address: you get daily XML reports without
          risking legitimate mail. Read the reports, fix SPF and DKIM for every sender you actually use, then move to{" "}
          <span className="font-mono">quarantine</span> and finally <span className="font-mono">reject</span>. Publishing{" "}
          <span className="font-mono">reject</span> before your own transactional senders are aligned silently drops
          receipts and password resets. Only one DMARC record may exist per host — a second TXT record at{" "}
          <span className="font-mono">_dmarc</span> is itself a permanent error, so replace rather than add. Records are
          built locally from the values above; nothing is published or queried.
        </p>
      }
    />
  );
}
