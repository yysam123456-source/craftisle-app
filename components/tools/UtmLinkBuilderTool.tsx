"use client";

/**
 * UTM Link Builder — tag one URL or a whole list of paths with campaign
 * parameters, with duplicate utm_* parameters removed and existing query
 * parameters preserved.
 */

import { useState } from "react";
import { DualTextShell } from "@/components/tools/shells/DualTextShell";
import { buildUtmUrls, urlsToCsv, type UtmParams } from "@/lib/tools-kit/utm";
import { fail, ok, type ToolOutcome } from "@/lib/tools-kit/types";

export default function UtmLinkBuilderTool() {
  const [params, setParams] = useState<UtmParams>({
    source: "newsletter",
    medium: "email",
    campaign: "spring_launch",
    term: "",
    content: "",
  });
  const [encode, setEncode] = useState(true);
  const [indexContent, setIndexContent] = useState(false);
  const [asCsv, setAsCsv] = useState(false);

  const update = (key: keyof UtmParams, value: string) => {
    setParams((prev) => ({ ...prev, [key]: value }));
  };

  const run = (input: string): ToolOutcome<string> => {
    if (!input.trim()) return ok("");
    const result = buildUtmUrls(input, params, { encode, indexContent });
    if (!result.ok) return fail(result.issues[0].message);
    const { urls, warnings, skipped } = result.value;
    const lines: string[] = [];
    lines.push(asCsv ? urlsToCsv(urls, params) : urls.join("\n"));
    if (warnings.length > 0) {
      lines.push("", "# Warnings");
      lines.push(...warnings.map((warning) => `# ${warning}`));
    }
    if (skipped.length > 0) {
      lines.push("", "# Skipped lines that are not a URL or path");
      lines.push(...skipped.map((line) => `# ${line}`));
    }
    return ok(lines.join("\n"));
  };

  const field = (key: keyof UtmParams, label: string, placeholder: string) => (
    <div className="space-y-1.5">
      <label htmlFor={`utm-${key}`} className="block text-sm font-medium">
        {label}
      </label>
      <input
        id={`utm-${key}`}
        type="text"
        value={params[key]}
        placeholder={placeholder}
        onChange={(event) => update(key, event.target.value)}
        className="h-10 w-44 rounded-md border border-input bg-background px-3 text-sm"
      />
    </div>
  );

  return (
    <DualTextShell
      inputLabel="Base URLs or paths (one per line)"
      outputLabel={asCsv ? "Tagged URLs (CSV)" : "Tagged URLs"}
      inputPlaceholder={"https://example.com/pricing\n/blog/launch-post"}
      initialInput=""
      onRun={run}
      runLabel="Build links"
      downloadName={asCsv ? "utm-links.csv" : "utm-links.txt"}
      options={
        <div className="space-y-3">
          <div className="flex flex-wrap items-end gap-4">
            {field("source", "utm_source *", "newsletter")}
            {field("medium", "utm_medium *", "email")}
            {field("campaign", "utm_campaign *", "spring_launch")}
            {field("term", "utm_term", "paid keyword")}
            {field("content", "utm_content", "hero_button")}
          </div>
          <div className="flex flex-wrap items-center gap-4">
            <label className="flex items-center gap-2 text-sm">
              <input
                type="checkbox"
                checked={encode}
                onChange={(event) => setEncode(event.target.checked)}
              />
              Percent-encode values
            </label>
            <label className="flex items-center gap-2 text-sm">
              <input
                type="checkbox"
                checked={indexContent}
                onChange={(event) => setIndexContent(event.target.checked)}
              />
              Append -1 … -N to utm_content
            </label>
            <label className="flex items-center gap-2 text-sm">
              <input
                type="checkbox"
                checked={asCsv}
                onChange={(event) => setAsCsv(event.target.checked)}
              />
              Output CSV
            </label>
          </div>
        </div>
      }
      footer={
        <p className="text-sm text-muted-foreground">
          Existing utm_* parameters are replaced rather than duplicated, and every other query
          parameter keeps its original order. Relative paths are accepted and returned as paths. The
          builder never shortens or resolves your links.
        </p>
      }
    />
  );
}
