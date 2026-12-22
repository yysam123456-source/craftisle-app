/**
 * Mail header parser for the B7 family. Pure: it reads the header block a user
 * pastes and reports the transport chain, the authentication verdicts a
 * receiver recorded, and the address mismatches worth a second look.
 */

import { fail, ok, type ToolOutcome } from "./types";

export type HeaderField = { name: string; value: string };

export type ReceivedHop = {
  index: number;
  from: string | null;
  by: string | null;
  ip: string | null;
  date: string | null;
  raw: string;
};

export type HeaderReport = {
  fields: HeaderField[];
  occurrences: { name: string; count: number }[];
  from: string | null;
  fromDomain: string | null;
  replyTo: string | null;
  returnPath: string | null;
  subject: string | null;
  date: string | null;
  messageId: string | null;
  received: ReceivedHop[];
  auth: { spf: string | null; dkim: string | null; dmarc: string | null; raw: string | null };
  dkimDomains: string[];
  warnings: string[];
  notes: string[];
};

const FOLD = /^[ \t]/;

/** Split a raw header block into unfolded name/value pairs. */
export function splitHeaderFields(text: string): HeaderField[] {
  const fields: HeaderField[] = [];
  let current: HeaderField | null = null;

  for (const line of text.replace(/\r\n/g, "\n").split("\n")) {
    if (line.trim() === "") continue;
    if (FOLD.test(line) && current) {
      current.value += ` ${line.trim()}`;
      continue;
    }
    const colon = line.indexOf(":");
    if (colon === -1) continue;
    current = { name: line.slice(0, colon).trim(), value: line.slice(colon + 1).trim() };
    fields.push(current);
  }
  return fields;
}

const first = (fields: HeaderField[], name: string): string | null => {
  const hit = fields.find((field) => field.name.toLowerCase() === name.toLowerCase());
  return hit ? hit.value : null;
};

const domainOf = (address: string | null): string | null => {
  if (!address) return null;
  const angle = address.match(/<([^>]+)>/);
  const inner = (angle ? angle[1] : address).trim();
  const at = inner.lastIndexOf("@");
  if (at === -1) return null;
  return inner.slice(at + 1).replace(/[)>;,\s]+$/, "").toLowerCase() || null;
};

const IPV4 = /\b(?:25[0-5]|2[0-4]\d|1?\d?\d)(?:\.(?:25[0-5]|2[0-4]\d|1?\d?\d)){3}\b/;

function parseReceived(raw: string, index: number): ReceivedHop {
  const from = raw.match(/\bfrom\s+([^\s;]+)/i);
  const by = raw.match(/\bby\s+([^\s;]+)/i);
  const ip = raw.match(IPV4) || raw.match(/\[([0-9a-f:]{2,})]/i);
  const date = raw.match(/;\s*(.+)$/);
  return {
    index,
    from: from ? from[1] : null,
    by: by ? by[1] : null,
    ip: ip ? (ip[1] ?? ip[0]) : null,
    date: date ? date[1].trim() : null,
    raw: raw.replace(/\s+/g, " ").trim(),
  };
}

/** Parse a pasted header block. Tolerates the header arriving after a body. */
export function analyseHeaders(text: string): ToolOutcome<HeaderReport> {
  const fields = splitHeaderFields(text);
  if (fields.length === 0) return fail("No header fields found. Paste the block from the message source.");

  const counts = new Map<string, number>();
  for (const field of fields) {
    const key = field.name.toLowerCase();
    counts.set(key, (counts.get(key) ?? 0) + 1);
  }
  const occurrences = [...counts.entries()]
    .map(([name, count]) => ({ name, count }))
    .sort((a, b) => b.count - a.count || a.name.localeCompare(b.name));

  const from = first(fields, "From");
  const replyTo = first(fields, "Reply-To");
  const returnPath = first(fields, "Return-Path");
  const fromDomain = domainOf(from);

  const received = fields
    .filter((field) => field.name.toLowerCase() === "received")
    .map((field, index) => parseReceived(field.value, index + 1));

  const authRaw = fields
    .filter((field) => field.name.toLowerCase() === "authentication-results")
    .map((field) => field.value)
    .join(" | ");

  const verdict = (mechanism: string): string | null => {
    const hit = authRaw.match(new RegExp(`\\b${mechanism}\\s*=\\s*([a-z]+)`, "i"));
    return hit ? hit[1].toLowerCase() : null;
  };

  const dkimDomains = [...new Set(
    fields
      .filter((field) => field.name.toLowerCase() === "dkim-signature")
      .map((field) => {
        const hit = field.value.match(/\bd\s*=\s*([^;\s]+)/i);
        return hit ? hit[1].toLowerCase() : "";
      })
      .filter(Boolean)
  )];

  const warnings: string[] = [];
  const notes: string[] = [];

  const fromCount = counts.get("from") ?? 0;
  if (fromCount > 1) warnings.push(`There are ${fromCount} From fields; a message must have exactly one.`);
  if (fromCount === 0) warnings.push("There is no From field.");
  if (!first(fields, "Date")) warnings.push("There is no Date field.");
  if (!first(fields, "Message-ID")) warnings.push("There is no Message-ID field; some filters treat that as a spam signal.");

  const replyDomain = domainOf(replyTo);
  if (replyDomain && fromDomain && replyDomain !== fromDomain) {
    warnings.push(`Reply-To points to ${replyDomain}, which differs from the From domain ${fromDomain}. That is a standard business-email-compromise pattern.`);
  }
  const returnDomain = domainOf(returnPath);
  if (returnDomain && fromDomain && returnDomain !== fromDomain) {
    notes.push(`The envelope sender is ${returnDomain} while the visible From domain is ${fromDomain}. This is normal for mailing lists and many senders; SPF is checked against the envelope, not the header.`);
  }

  const mismatchedDkim = dkimDomains.filter((domain) => domain !== fromDomain);
  if (dkimDomains.length > 0 && mismatchedDkim.length === dkimDomains.length && fromDomain) {
    notes.push(`Every DKIM signature is on ${dkimDomains.join(", ")} rather than ${fromDomain}. DMARC alignment then depends on the envelope sender matching.`);
  }

  if (received.length === 0) warnings.push("There is no Received field, so the transport path cannot be traced.");
  else if (received.length === 1) notes.push("Only one Received hop is present; internal relays usually add more.");

  if (authRaw) {
    for (const mechanism of ["spf", "dkim", "dmarc"] as const) {
      const result = verdict(mechanism);
      if (result && result !== "pass") {
        warnings.push(`Authentication-Results records ${mechanism}=${result}.`);
      }
    }
  } else {
    notes.push("No Authentication-Results field: the message reached you without a receiver recording its verdicts.");
  }

  return ok({
    fields,
    occurrences,
    from,
    fromDomain,
    replyTo,
    returnPath,
    subject: first(fields, "Subject"),
    date: first(fields, "Date"),
    messageId: first(fields, "Message-ID"),
    received,
    auth: { spf: verdict("spf"), dkim: verdict("dkim"), dmarc: verdict("dmarc"), raw: authRaw || null },
    dkimDomains,
    warnings,
    notes,
  });
}

/** Render the report as the plain-text block the tool shows. */
export function formatHeaderReport(report: HeaderReport): string {
  const line = (label: string, value: string | null) => `${label.padEnd(18)}${value ?? "—"}`;
  const out: string[] = [];
  out.push(line("From", report.from));
  out.push(line("From domain", report.fromDomain));
  out.push(line("Reply-To", report.replyTo));
  out.push(line("Return-Path", report.returnPath));
  out.push(line("Subject", report.subject));
  out.push(line("Date", report.date));
  out.push(line("Message-ID", report.messageId));
  out.push(line("Header fields", String(report.fields.length)));
  out.push("");
  out.push("AUTHENTICATION");
  out.push(line("  SPF", report.auth.spf));
  out.push(line("  DKIM", report.auth.dkim));
  out.push(line("  DMARC", report.auth.dmarc));
  if (report.dkimDomains.length) out.push(line("  DKIM domain", report.dkimDomains.join(", ")));
  out.push("");
  out.push(`RECEIVED HOPS (${report.received.length}, newest first)`);
  if (report.received.length === 0) out.push("  none");
  for (const hop of report.received) {
    out.push(`  ${hop.index}. ${hop.from ?? "?"} → ${hop.by ?? "?"}${hop.ip ? ` [${hop.ip}]` : ""}`);
    if (hop.date) out.push(`     ${hop.date}`);
  }
  out.push("");
  out.push("REPEATED FIELDS");
  const repeated = report.occurrences.filter((entry) => entry.count > 1);
  if (repeated.length === 0) out.push("  none");
  for (const entry of repeated) out.push(`  ${entry.name} × ${entry.count}`);
  if (report.warnings.length) {
    out.push("");
    out.push("WARNINGS");
    for (const warning of report.warnings) out.push(`  ! ${warning}`);
  }
  if (report.notes.length) {
    out.push("");
    out.push("NOTES");
    for (const note of report.notes) out.push(`  - ${note}`);
  }
  return out.join("\n");
}
