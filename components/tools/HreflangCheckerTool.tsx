"use client";

/**
 * Hreflang Checker — extract and sanity-check the hreflang annotations in a
 * pasted HTML or XML sitemap. No HTTP request is made.
 */

import { DualTextShell } from "@/components/tools/shells/DualTextShell";
import { extractHreflang } from "@/lib/tools-kit/xml-tools";
import { fail, ok, type ToolOutcome } from "@/lib/tools-kit/types";

export default function HreflangCheckerTool() {
  const run = (input: string): ToolOutcome<string> => {
    if (!input.trim()) return ok("");
    const report = extractHreflang(input);
    if (!report.ok) return fail(report.issues[0].message);

    const byLang = new Map<string, string[]>();
    for (const entry of report.value.entries) {
      const list = byLang.get(entry.lang) ?? [];
      list.push(entry.href);
      byLang.set(entry.lang, list);
    }

    const lines: string[] = [
      `${report.value.entries.length} hreflang link(s) · ${report.value.languages.length} language(s)`,
      "",
      "language | href | absolute",
      ...report.value.entries.map(
        (entry) => `${entry.lang} | ${entry.href} | ${entry.self ? "yes" : "no"}`
      ),
      "",
      "Duplicated language/href pairs are already de-duplicated above.",
    ];

    const duplicates = [...byLang.entries()].filter(([, hrefs]) => hrefs.length > 1);
    if (duplicates.length > 0) {
      lines.push("", "Languages with more than one URL:");
      for (const [lang, hrefs] of duplicates) lines.push(`  ${lang}: ${hrefs.join(" , ")}`);
    }

    if (report.value.warnings.length > 0) {
      lines.push("", "Warnings:");
      for (const warning of report.value.warnings) lines.push(`  - ${warning}`);
    }

    lines.push(
      "",
      "# This checks syntax and labelled pairs only. It does not crawl the URLs, verify that each page links back, or check the IANA language registry."
    );

    return ok(lines.join("\n"));
  };

  return (
    <DualTextShell
      inputLabel="Page HTML or XML sitemap"
      outputLabel="Hreflang report"
      inputPlaceholder={'<link rel="alternate" hreflang="de" href="https://example.com/de/" />'}
      initialInput=""
      onRun={run}
      runLabel="Check"
      downloadName="hreflang-report.txt"
      options={<p className="text-xs text-muted-foreground">Paste the raw HTML of a page or the XML of a sitemap. The tool finds <span className="font-mono">rel="alternate" hreflang</span> links and checks their shape — it never fetches the URLs.</p>}
      footer={
        <p className="text-sm text-muted-foreground">
          Correct hreflang also requires <strong>reciprocal links</strong> and a self-referencing entry.
          Those need a live crawl, so they are outside this static checker. The BCP47 check is structural
          only — it does not consult the IANA registry.
        </p>
      }
    />
  );
}
