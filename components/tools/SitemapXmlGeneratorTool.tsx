"use client";

/**
 * Sitemap XML Generator — a valid sitemap or sitemap index, built locally.
 */

import { useState } from "react";
import { DualTextShell } from "@/components/tools/shells/DualTextShell";
import { buildSitemap, type SitemapOptions } from "@/lib/tools-kit/url-kit";
import { fail, ok, type ToolOutcome } from "@/lib/tools-kit/types";

const FREQUENCIES = ["always", "hourly", "daily", "weekly", "monthly", "yearly", "never"];

export default function SitemapXmlGeneratorTool() {
  const [lastmod, setLastmod] = useState("");
  const [changefreq, setChangefreq] = useState("");
  const [priority, setPriority] = useState("");
  const [index, setIndex] = useState(false);

  const run = (input: string): ToolOutcome<string> => {
    if (!input.trim()) return ok("");
    const options: SitemapOptions = {
      lastmod: lastmod.trim() || undefined,
      changefreq: (changefreq || undefined) as SitemapOptions["changefreq"],
      priority: priority.trim() === "" ? undefined : Number(priority),
      index,
    };
    const result = buildSitemap(input.split(/\r?\n/), options);
    if (!result.ok) return fail(result.issues[0].message);
    return ok(result.value);
  };

  return (
    <DualTextShell
      inputLabel="Absolute URLs (one per line)"
      outputLabel="sitemap.xml"
      inputPlaceholder={"https://example.com/\nhttps://example.com/about"}
      initialInput=""
      onRun={run}
      runLabel="Generate"
      downloadName="sitemap.xml"
      downloadMime="application/xml"
      options={
        <div className="flex flex-wrap items-end gap-4">
          <div className="space-y-1.5">
            <label htmlFor="sxg-lastmod" className="block text-sm font-medium">
              lastmod (optional)
            </label>
            <input
              id="sxg-lastmod"
              type="date"
              value={lastmod}
              onChange={(event) => setLastmod(event.target.value)}
              className="h-10 rounded-md border border-input bg-background px-3 text-sm"
            />
          </div>
          <div className="space-y-1.5">
            <label htmlFor="sxg-freq" className="block text-sm font-medium">
              changefreq
            </label>
            <select
              id="sxg-freq"
              value={changefreq}
              onChange={(event) => setChangefreq(event.target.value)}
              className="h-10 rounded-md border border-input bg-background px-3 text-sm"
            >
              <option value="">not set</option>
              {FREQUENCIES.map((value) => (
                <option key={value} value={value}>
                  {value}
                </option>
              ))}
            </select>
          </div>
          <div className="space-y-1.5">
            <label htmlFor="sxg-prio" className="block text-sm font-medium">
              priority (0–1)
            </label>
            <input
              id="sxg-prio"
              type="number"
              min={0}
              max={1}
              step={0.1}
              value={priority}
              onChange={(event) => setPriority(event.target.value)}
              className="h-10 w-28 rounded-md border border-input bg-background px-3 text-sm"
            />
          </div>
          <label className="flex items-center gap-2 text-sm">
            <input type="checkbox" checked={index} onChange={(event) => setIndex(event.target.checked)} />
            Build a sitemap index instead
          </label>
        </div>
      }
      footer={
        <p className="text-sm text-muted-foreground">
          The file is generated from your pasted URLs — nothing is crawled, fetched or uploaded. Values are
          escaped, lastmod is never invented, and an index simply points at other sitemap URLs rather than
          listing pages.
        </p>
      }
    />
  );
}
