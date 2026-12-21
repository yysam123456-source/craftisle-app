"use client";

/**
 * Cookie Parser — inspect Cookie / Set-Cookie headers offline.
 */

import { DualTextShell } from "@/components/tools/shells/DualTextShell";
import { fail, ok, type ToolOutcome } from "@/lib/tools-kit/types";

interface CookieEntry {
  name: string;
  value: string;
  attrs: Record<string, string>;
}

function parseCookieHeader(input: string): CookieEntry[] {
  const entries: CookieEntry[] = [];
  // Split on "; " but not inside a quoted value (good enough for headers).
  const parts = input.split(/;\s*/).filter(Boolean);
  for (const part of parts) {
    const eq = part.indexOf("=");
    if (eq < 0) {
      entries.push({ name: part.trim(), value: "", attrs: {} });
      continue;
    }
    const name = part.slice(0, eq).trim();
    const value = part.slice(eq + 1).trim().replace(/^"|"$/g, "");
    if (/^(HttpOnly|Secure|SameSite|Path|Domain|Expires|Max-Age|Priority)$/i.test(name)) continue;
    entries.push({ name, value, attrs: {} });
  }
  return entries;
}

function parseSetCookie(input: string): CookieEntry[] {
  const eq = input.indexOf("=");
  if (eq < 0) throw new Error("A Set-Cookie header needs a name=value pair.");
  const name = input.slice(0, eq).trim();
  const value = input.slice(eq + 1).split(";")[0].trim();
  const attrs: Record<string, string> = {};
  for (const part of input.slice(eq + 1).split(";").slice(1)) {
    const trimmed = part.trim();
    if (!trimmed) continue;
    const at = trimmed.indexOf("=");
    if (at < 0) attrs[trimmed] = "true";
    else attrs[trimmed.slice(0, at).trim()] = trimmed.slice(at + 1).trim();
  }
  return [{ name, value, attrs }];
}

export default function CookieParserTool() {
  const run = (input: string): ToolOutcome<string> => {
    if (!input.trim()) return ok("");
    const trimmed = input.trim();
    let entries: CookieEntry[];
    try {
      entries = /^Set-Cookie\s*:/i.test(trimmed)
        ? parseSetCookie(trimmed.replace(/^Set-Cookie\s*:/i, ""))
        : parseCookieHeader(trimmed.replace(/^Cookie\s*:/i, ""));
    } catch (error) {
      return fail(error instanceof Error ? error.message : "That header could not be parsed.");
    }
    if (entries.length === 0) return fail("No cookies were found in this header.");

    const lines = entries.map((entry, index) => {
      const attrs = Object.entries(entry.attrs)
        .map(([key, value]) => `${key}=${value}`)
        .join("; ");
      return [
        `${index + 1}. ${entry.name}`,
        `   value: ${entry.value}`,
        ...(attrs ? [`   attributes: ${attrs}`] : []),
      ].join("\n");
    });

    return ok(
      [
        `${entries.length} cookie(s) found`,
        "",
        ...lines,
        "",
        "# Parsed locally in this browser — nothing was stored or sent.",
      ].join("\n")
    );
  };

  return (
    <DualTextShell
      inputLabel="Cookie or Set-Cookie header"
      outputLabel="Parsed cookies"
      inputPlaceholder="Cookie: theme=dark; session=abc123"
      initialInput=""
      onRun={run}
      runLabel="Parse"
      downloadName="cookies.txt"
      options={<p className="text-xs text-muted-foreground">Paste a <span className="font-mono">Cookie:</span> or <span className="font-mono">Set-Cookie:</span> header. Values are shown as-is — never paste a real session cookie into a shared tool.</p>}
      footer={
        <p className="text-sm text-muted-foreground">
          This parser handles the name/value pairs and the common attributes. Cookie values are secrets:
          treat anything you paste here as compromised and rotate it if it was live.
        </p>
      }
    />
  );
}
