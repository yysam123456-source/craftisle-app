/**
 * DMARC aggregate-report (RUA) reader for the B7 family. Reports are XML that
 * arrives by mail; this parses one report at a time without a DOM, so it runs
 * identically in the browser and in tests.
 */

import { fail, ok, type ToolOutcome } from "./types";

export type DmarcRecord = {
  sourceIp: string;
  count: number;
  disposition: string;
  authDkim: string;
  authSpf: string;
  headerFrom: string;
  envelopeFrom: string | null;
  policyDkim: string;
  policySpf: string;
};

export type DmarcSummary = {
  orgName: string | null;
  email: string | null;
  reportId: string | null;
  dateBegin: string | null;
  dateEnd: string | null;
  domain: string | null;
  policy: string | null;
  records: DmarcRecord[];
  totalMessages: number;
  byDisposition: { none: number; quarantine: number; reject: number };
  authDkimFail: number;
  authSpfFail: number;
  alignedDkimFail: number;
  alignedSpfFail: number;
  bySourceIp: { ip: string; messages: number; failed: number }[];
  headerFroms: string[];
  warnings: string[];
};

const unescapeXml = (value: string): string =>
  value
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&amp;/g, "&");

/** Read the first <name>…</name> inside a fragment, tolerating namespace prefixes. */
function tag(scope: string, name: string): string | null {
  const match = scope.match(new RegExp(`<(?:[\\w.-]+:)?${name}\\b[^>]*>([\\s\\S]*?)</(?:[\\w.-]+:)?${name}>`, "i"));
  return match ? unescapeXml(match[1]).trim() : null;
}

function blocks(scope: string, name: string): string[] {
  const pattern = new RegExp(`<(?:[\\w.-]+:)?${name}\\b[^>]*>[\\s\\S]*?</(?:[\\w.-]+:)?${name}>`, "gi");
  return scope.match(pattern) ?? [];
}

const toIso = (seconds: string | null): string | null => {
  if (!seconds) return null;
  const value = Number(seconds);
  if (!Number.isFinite(value) || value <= 0) return null;
  return new Date(value * 1000).toISOString().replace(".000Z", "Z");
};

/** Parse one aggregate report. Aggregated reports bundle many records per send. */
export function parseDmarcReport(xml: string): ToolOutcome<DmarcSummary> {
  const text = xml.trim();
  if (text === "") return fail("Paste a DMARC aggregate report (the XML attachment).");
  if (!/<(?:\w+:)?feedback\b/i.test(text)) {
    return fail("That does not look like a DMARC aggregate report. Look for a <feedback> root element.");
  }

  const recordBlocks = blocks(text, "record");
  if (recordBlocks.length === 0) return fail("The report contains no <record> elements.");

  const records: DmarcRecord[] = [];
  for (const block of recordBlocks) {
    const policy = tag(block, "policy_evaluated") ?? "";
    const auth = tag(block, "auth_results") ?? "";
    const authDkim = tag(auth, "dkim") ?? "";
    const authSpf = tag(auth, "spf") ?? "";
    const row = tag(block, "row") ?? "";
    records.push({
      sourceIp: tag(row, "source_ip") ?? tag(block, "source_ip") ?? "unknown",
      count: Number(tag(row, "count") ?? tag(block, "count") ?? "0") || 0,
      disposition: tag(policy, "disposition") ?? "none",
      authDkim: tag(authDkim, "result") ?? (authDkim.trim() || "none"),
      authSpf: tag(authSpf, "result") ?? (authSpf.trim() || "none"),
      headerFrom: tag(block, "header_from") ?? "unknown",
      envelopeFrom: tag(block, "envelope_from"),
      policyDkim: tag(policy, "dkim") ?? "unknown",
      policySpf: tag(policy, "spf") ?? "unknown",
    });
  }

  const byDisposition = { none: 0, quarantine: 0, reject: 0 };
  let authDkimFail = 0;
  let authSpfFail = 0;
  let alignedDkimFail = 0;
  let alignedSpfFail = 0;
  const ipMap = new Map<string, { messages: number; failed: number }>();
  const warnings: string[] = [];

  for (const record of records) {
    const key = record.disposition.toLowerCase();
    if (key === "quarantine") byDisposition.quarantine += record.count;
    else if (key === "reject") byDisposition.reject += record.count;
    else byDisposition.none += record.count;

    const dkimBad = record.authDkim !== "pass";
    const spfBad = record.authSpf !== "pass";
    if (dkimBad) authDkimFail += record.count;
    if (spfBad) authSpfFail += record.count;
    if (record.policyDkim !== "pass") alignedDkimFail += record.count;
    if (record.policySpf !== "pass") alignedSpfFail += record.count;

    const entry = ipMap.get(record.sourceIp) ?? { messages: 0, failed: 0 };
    entry.messages += record.count;
    if (record.policyDkim !== "pass" && record.policySpf !== "pass") entry.failed += record.count;
    ipMap.set(record.sourceIp, entry);
  }

  const totalMessages = records.reduce((sum, record) => sum + record.count, 0);
  const bySourceIp = [...ipMap.entries()]
    .map(([ip, value]) => ({ ip, ...value }))
    .sort((a, b) => b.messages - a.messages || a.ip.localeCompare(b.ip));

  const headerFroms = [...new Set(records.map((record) => record.headerFrom))];
  if (headerFroms.length > 1) warnings.push(`Records cover ${headerFroms.length} different header-from domains: ${headerFroms.join(", ")}.`);

  const worst = [...bySourceIp].sort((a, b) => b.failed - a.failed || b.messages - a.messages)[0];
  if (worst && worst.failed > 0) {
    warnings.push(`${worst.ip} sent ${worst.messages} messages and ${worst.failed} of them failed both alignment checks. Check whether that sender is legitimate before tightening the policy.`);
  }
  if (byDisposition.reject > 0) warnings.push(`${byDisposition.reject} messages were rejected. Confirm no legitimate sender is in that bucket.`);

  const begin = toIso(tag(text, "begin"));
  const end = toIso(tag(text, "end"));
  if (begin && end) {
    const spanHours = (Date.parse(end) - Date.parse(begin)) / 3_600_000;
    if (spanHours > 26) warnings.push(`The reporting window spans ${Math.round(spanHours)} hours; a daily report is usually 24.`);
  }

  return ok({
    orgName: tag(text, "org_name"),
    email: tag(text, "email"),
    reportId: tag(text, "report_id"),
    dateBegin: begin,
    dateEnd: end,
    domain: tag(text, "domain"),
    policy: (() => {
      const policy = tag(text, "policy_published");
      return policy ? tag(policy, "p") : null;
    })(),
    records,
    totalMessages,
    byDisposition,
    authDkimFail,
    authSpfFail,
    alignedDkimFail,
    alignedSpfFail,
    bySourceIp,
    headerFroms,
    warnings,
  });
}

export function formatDmarcSummary(summary: DmarcSummary): string {
  const out: string[] = [];
  out.push(`Reporter          ${summary.orgName ?? "—"}${summary.email ? ` <${summary.email}>` : ""}`);
  out.push(`Report id         ${summary.reportId ?? "—"}`);
  out.push(`Domain            ${summary.domain ?? "—"}  policy ${summary.policy ?? "—"}`);
  out.push(`Window            ${summary.dateBegin ?? "—"} → ${summary.dateEnd ?? "—"}`);
  out.push(`Messages          ${summary.totalMessages}`);
  out.push("");
  out.push("OUTCOME");
  out.push(`  passed untouched  ${summary.byDisposition.none}`);
  out.push(`  quarantined       ${summary.byDisposition.quarantine}`);
  out.push(`  rejected          ${summary.byDisposition.reject}`);
  out.push("");
  out.push("AUTHENTICATION FAILURES (messages)");
  out.push(`  DKIM raw failure  ${summary.authDkimFail}`);
  out.push(`  SPF raw failure   ${summary.authSpfFail}`);
  out.push(`  DKIM unaligned    ${summary.alignedDkimFail}`);
  out.push(`  SPF unaligned     ${summary.alignedSpfFail}`);
  out.push("");
  out.push("BY SOURCE IP");
  for (const entry of summary.bySourceIp) {
    out.push(`  ${entry.ip.padEnd(28)}${String(entry.messages).padStart(6)} messages${entry.failed ? `, ${entry.failed} fully unaligned` : ""}`);
  }
  if (summary.warnings.length) {
    out.push("");
    out.push("WARNINGS");
    for (const warning of summary.warnings) out.push(`  ! ${warning}`);
  }
  return out.join("\n");
}
