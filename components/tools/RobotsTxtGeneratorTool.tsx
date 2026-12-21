"use client";

/**
 * Robots.txt Generator — assemble a robots.txt from a few grouped rules.
 */

import { useState } from "react";
import { DualTextShell } from "@/components/tools/shells/DualTextShell";
import { buildRobots, type RobotsRules } from "@/lib/tools-kit/url-kit";
import { ok, type ToolOutcome } from "@/lib/tools-kit/types";

export default function RobotsTxtGeneratorTool() {
  const [agents, setAgents] = useState("*");
  const [disallow, setDisallow] = useState("/admin\n/private");
  const [allow, setAllow] = useState("");
  const [crawlDelay, setCrawlDelay] = useState("");
  const [sitemaps, setSitemaps] = useState("https://example.com/sitemap.xml");

  const run = (_input: string): ToolOutcome<string> => {
    const rules: RobotsRules = {
      groups: [
        {
          userAgents: agents.split(/[\s,]+/).filter(Boolean),
          disallow: disallow.split(/\r?\n/).map((line) => line.trim()).filter(Boolean),
          allow: allow.split(/\r?\n/).map((line) => line.trim()).filter(Boolean),
          crawlDelay: crawlDelay.trim() === "" ? undefined : Number(crawlDelay),
        },
      ],
      sitemaps: sitemaps.split(/\r?\n/).map((line) => line.trim()).filter(Boolean),
    };
    return ok(buildRobots(rules));
  };

  return (
    <DualTextShell
      inputLabel="Scratchpad (unused)"
      outputLabel="robots.txt"
      inputPlaceholder="The file is generated from the fields below."
      initialInput=""
      onRun={run}
      runLabel="Generate"
      downloadName="robots.txt"
      options={
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-1.5">
            <label htmlFor="rtg-agents" className="block text-sm font-medium">
              User-agents (comma separated)
            </label>
            <input
              id="rtg-agents"
              type="text"
              value={agents}
              onChange={(event) => setAgents(event.target.value)}
              className="h-10 w-full rounded-md border border-input bg-background px-3 text-sm"
            />
          </div>
          <div className="space-y-1.5">
            <label htmlFor="rtg-delay" className="block text-sm font-medium">
              Crawl-delay (seconds)
            </label>
            <input
              id="rtg-delay"
              type="number"
              min={0}
              value={crawlDelay}
              onChange={(event) => setCrawlDelay(event.target.value)}
              className="h-10 w-full rounded-md border border-input bg-background px-3 text-sm"
            />
          </div>
          <div className="space-y-1.5">
            <label htmlFor="rtg-dis" className="block text-sm font-medium">
              Disallow paths (one per line)
            </label>
            <textarea
              id="rtg-dis"
              value={disallow}
              rows={4}
              onChange={(event) => setDisallow(event.target.value)}
              className="w-full rounded-md border border-input bg-background px-3 py-2 font-mono text-xs"
            />
          </div>
          <div className="space-y-1.5">
            <label htmlFor="rtg-allow" className="block text-sm font-medium">
              Allow paths (one per line)
            </label>
            <textarea
              id="rtg-allow"
              value={allow}
              rows={4}
              onChange={(event) => setAllow(event.target.value)}
              className="w-full rounded-md border border-input bg-background px-3 py-2 font-mono text-xs"
            />
          </div>
          <div className="space-y-1.5 sm:col-span-2">
            <label htmlFor="rtg-sitemaps" className="block text-sm font-medium">
              Sitemap URLs (one per line)
            </label>
            <textarea
              id="rtg-sitemaps"
              value={sitemaps}
              rows={2}
              onChange={(event) => setSitemaps(event.target.value)}
              className="w-full rounded-md border border-input bg-background px-3 py-2 font-mono text-xs"
            />
          </div>
        </div>
      }
      footer={
        <p className="text-sm text-muted-foreground">
          This generates a text file from the fields above. It does not fetch your site, verify that the
          paths exist, or check that a crawler is actually respecting the rules — that needs a live crawl.
        </p>
      }
    />
  );
}
