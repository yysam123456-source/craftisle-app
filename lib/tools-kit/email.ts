/**
 * Email syntax validation with common-typo suggestions.
 *
 * 🔴 What this is NOT: it never contacts a mail server, never looks up MX
 * records and never sends a verification email. There is no network request in
 * this module at all, so "valid" means "plausible syntax", not "this mailbox
 * exists". The page says so in bold, and the FAQ repeats it.
 *
 * The checks follow the practical subset of RFC 5322 that real providers
 * accept: length limits, dot-atom rules for the local part, LDH labels for the
 * domain, and IP-literal domains.
 */

import { fail, ok, type ToolOutcome } from "./types";

export interface EmailCheck {
  email: string;
  valid: boolean;
  reason?: string;
  /** Suggested corrected address when a well-known domain was mistyped. */
  suggestion?: string;
}

export interface EmailBatchResult {
  checks: EmailCheck[];
  validCount: number;
  invalidCount: number;
  duplicateCount: number;
  csv: string;
}

/** Well-known domains and the typos people actually make. */
const DOMAIN_FIXES: Record<string, string> = {
  "gmial.com": "gmail.com",
  "gmai.com": "gmail.com",
  "gmail.co": "gmail.com",
  "gmail.con": "gmail.com",
  "gmail.cm": "gmail.com",
  "gnmail.com": "gmail.com",
  "gmaill.com": "gmail.com",
  "gamil.com": "gmail.com",
  "hotmial.com": "hotmail.com",
  "hotmail.co": "hotmail.com",
  "hotmal.com": "hotmail.com",
  "outlok.com": "outlook.com",
  "outllok.com": "outlook.com",
  "outlook.co": "outlook.com",
  "yaho.com": "yahoo.com",
  "yahooo.com": "yahoo.com",
  "yahoo.co": "yahoo.com",
  "yandex.ru.ua": "yandex.ru",
  "iclod.com": "icloud.com",
  "icloud.co": "icloud.com",
  "qq.con": "qq.com",
  "qq.cm": "qq.com",
  "163.con": "163.com",
  "163.co": "163.com",
  "126.con": "126.com",
  "sina.con": "sina.com",
  "sohu.con": "sohu.com",
  "foxmail.co": "foxmail.com",
  "protonmail.co": "protonmail.com",
  "proton.me.co": "proton.me",
  "me.com.con": "me.com",
  "zoho.co": "zoho.com",
  "live.con": "live.com",
  "msn.con": "msn.com",
  "aol.co": "aol.com",
};

/**
 * Allowed characters in an unquoted local part. Dots are included here because
 * the dot-atom rules (no leading, trailing or doubled dot) are enforced
 * separately in `checkLocal` — this regex only guards the character set.
 */
const LOCAL_ATOMS = /^[A-Za-z0-9.!#$%&'*+/=?^_`{|}~-]+$/;

/** Validate the domain part (LDH labels, or a bracketed IP literal). */
function checkDomain(domain: string): string | null {
  if (domain.length === 0) return "The domain part is missing.";
  if (domain.length > 253) return "The domain is longer than 253 characters.";

  // IP literal: [192.168.0.1] or [IPv6:...]
  if (domain.startsWith("[") && domain.endsWith("]")) {
    const inner = domain.slice(1, -1);
    const body = inner.replace(/^IPv6:/i, "");
    const isV4 = /^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/.test(body);
    const isV6 = /^[0-9A-Fa-f:]+$/.test(body) && body.includes(":");
    if (!isV4 && !isV6) return "The bracketed address is neither an IPv4 nor an IPv6 literal.";
    if (isV4 && body.split(".").some((part) => Number(part) > 255)) {
      return "The IPv4 address has an octet above 255.";
    }
    return null;
  }

  const labels = domain.split(".");
  if (labels.length < 2) return "The domain needs at least one dot (example.com).";
  if (labels.some((label) => label.length === 0)) {
    return "The domain contains an empty label (a double dot or a leading/trailing dot).";
  }
  for (const label of labels) {
    if (label.length > 63) return `The domain label "${label}" is longer than 63 characters.`;
    if (!/^[A-Za-z0-9-]+$/.test(label)) {
      return `The domain label "${label}" contains characters that are not letters, digits or hyphens.`;
    }
    if (label.startsWith("-") || label.endsWith("-")) {
      return `The domain label "${label}" starts or ends with a hyphen.`;
    }
  }
  const tld = labels[labels.length - 1];
  if (tld.length < 2) return "The top-level domain is too short.";
  if (!/^[A-Za-z]{2,}$/.test(tld) && !/^xn--[A-Za-z0-9-]+$/.test(tld)) {
    return `"${tld}" is not a valid top-level domain (letters only, or an xn-- punycode label).`;
  }
  return null;
}

/** Validate the local part (dot-atom rules, practical subset). */
function checkLocal(local: string): string | null {
  if (local.length === 0) return "The part before the @ is missing.";
  if (local.length > 64) return "The part before the @ is longer than 64 characters.";
  if (local.startsWith(".") || local.endsWith(".")) {
    return "The part before the @ starts or ends with a dot.";
  }
  if (local.includes("..")) return "The part before the @ contains two dots in a row.";
  if (local.startsWith('"') && local.endsWith('"') && local.length > 2) return null; // quoted local part
  if (!LOCAL_ATOMS.test(local)) {
    return "The part before the @ contains a character that is not allowed in an unquoted address.";
  }
  return null;
}

/** Suggest a corrected domain when a well-known one looks misspelled. */
export function suggestEmail(email: string): string | undefined {
  const at = email.lastIndexOf("@");
  if (at < 0) return undefined;
  const local = email.slice(0, at);
  const domain = email.slice(at + 1).toLowerCase();
  const fixed = DOMAIN_FIXES[domain];
  if (!fixed) return undefined;
  return `${local}@${fixed}`;
}

/** Validate one address. */
export function validateEmail(email: string): EmailCheck {
  const value = (email || "").trim();
  if (!value) return { email: value, valid: false, reason: "The address is empty." };

  if (value.length > 254) {
    return { email: value, valid: false, reason: "The address is longer than the 254 character limit." };
  }
  if (/\s/.test(value)) {
    return { email: value, valid: false, reason: "The address contains whitespace." };
  }
  const at = value.lastIndexOf("@");
  if (at < 0) return { email: value, valid: false, reason: "There is no @ sign." };
  if (value.indexOf("@") !== at) {
    return {
      email: value,
      valid: false,
      reason: "There is more than one @ sign (only quoted addresses may contain one).",
    };
  }

  const local = value.slice(0, at);
  const domain = value.slice(at + 1);

  const localProblem = checkLocal(local);
  if (localProblem) return { email: value, valid: false, reason: localProblem };

  const domainProblem = checkDomain(domain);
  if (domainProblem) return { email: value, valid: false, reason: domainProblem };

  const suggestion = suggestEmail(value);
  if (suggestion) {
    return {
      email: value,
      valid: true,
      suggestion,
      reason: `Syntax is valid, but "${domain}" is a common misspelling — did you mean ${suggestion}?`,
    };
  }

  return { email: value, valid: true };
}

function escapeCsv(value: string): string {
  return /[",\n]/.test(value) ? `"${value.replace(/"/g, '""')}"` : value;
}

/** Validate a list of addresses (newline, comma or semicolon separated). */
export function validateEmailList(input: string): ToolOutcome<EmailBatchResult> {
  const raw = (input || "").trim();
  if (!raw) return fail("Paste at least one email address — one per line, or separated by commas.");

  const candidates = raw
    .split(/[\n,;]+/)
    .map((item) => item.trim())
    .filter(Boolean);

  if (candidates.length === 0) {
    return fail("No addresses were found in the input.");
  }

  const seen = new Set<string>();
  let duplicateCount = 0;
  const checks: EmailCheck[] = [];

  for (const candidate of candidates) {
    const key = candidate.toLowerCase();
    if (seen.has(key)) {
      duplicateCount += 1;
      continue;
    }
    seen.add(key);
    checks.push(validateEmail(candidate));
  }

  const validCount = checks.filter((check) => check.valid).length;
  const csv = [
    "email,valid,reason,suggestion",
    ...checks.map((check) =>
      [
        escapeCsv(check.email),
        check.valid ? "yes" : "no",
        escapeCsv(check.reason ?? ""),
        escapeCsv(check.suggestion ?? ""),
      ].join(",")
    ),
  ].join("\n");

  return ok({
    checks,
    validCount,
    invalidCount: checks.length - validCount,
    duplicateCount,
    csv,
  });
}
