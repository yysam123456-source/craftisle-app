"use client";

/**
 * URL Tracking Cleaner — strip known tracking parameters from pasted URLs.
 */

import { useState } from "react";
import { DualTextShell } from "@/components/tools/shells/DualTextShell";
import { cleanTracking, parseUrlList, TRACKING_PARAMS } from "@/lib/tools-kit/url-kit";
import { fail, ok, type ToolOutcome } from "@/lib/tools-kit/types";

export default function UrlTrackingCleanerTool() {
  const [custom, setCustom] = useState("");

  const run = (input: string): ToolOutcome<string> => {
    if (!input.trim()) return ok("");
    const urls = parseUrlList(input);
    const extra = custom
      .split(/[\s,]+/)
      .map((rule) => rule.trim().toLowerCase())
      .filter(Boolean);
    const rules = [...new Set([...TRACKING_PARAMS, ...extra])];

    const lines: string[] = [];
    const allRemoved: string[] = [];
    for (const url of urls) {
      const cleaned = cleanTracking(url, rules);
      if (!cleaned.ok) return fail(`${url}: ${cleaned.issues[0].message}`);
      lines.push(cleaned.value.url);
      allRemoved.push(...cleaned.value.removed);
    }

    const unique = [...new Set(allRemoved)].sort();
    return ok(
      [
        ...lines,
        "",
        `# ${urls.length} URL(s) processed.`,
        `# Removed parameters: ${unique.length ? unique.join(", ") : "none"}.`,
        "# No site was crawled and no URL was fetched — this is string rewriting only.",
      ].join("\n")
    );
  };

  return (
    <DualTextShell
      inputLabel="URLs (one per line)"
      outputLabel="Cleaned URLs"
      inputPlaceholder={"https://example.com/p?utm_source=mail&id=7\nhttps://example.com/q?fbclid=abc"}
      initialInput=""
      onRun={run}
      runLabel="Clean"
      downloadName="cleaned-urls.txt"
      options={
        <div className="flex flex-wrap items-end gap-4">
          <div className="min-w-[16rem] flex-1 space-y-1.5">
            <label htmlFor="utc-custom" className="block text-sm font-medium">
              Extra parameter names
            </label>
            <input
              id="utc-custom"
              type="text"
              value={custom}
              onChange={(event) => setCustom(event.target.value)}
              placeholder="ref_id, partner"
              className="h-10 w-full rounded-md border border-input bg-background px-3 text-sm"
            />
          </div>
          <p className="text-xs text-muted-foreground">
            {TRACKING_PARAMS.length} known parameters are always removed; add your own comma-separated names
            above. Matching is case-insensitive.
          </p>
        </div>
      }
      footer={
        <p className="text-sm text-muted-foreground">
          The fixed list is a local snapshot, not a live registry of every tracker. A custom parameter name
          beyond the list will not be found unless you add it. Other query parameters are preserved in order.
        </p>
      }
    />
  );
}
