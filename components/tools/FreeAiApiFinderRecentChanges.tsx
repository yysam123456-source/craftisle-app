// Server component (NO "use client"): renders the "Recent changes" fold-out
// directly into the /api-finder SSR HTML. Data comes from the build-time import
// of public/data/free-ai-apis/intel.json (written daily by scripts/sync-ai-intel.mjs).
//
// ⚠️ No <h2>/<h3> headings here on purpose — /api-finder's heading outline is part
//    of the shipped baseline (audit:schema / page-matrix gates). <details>/<summary>
//    gives the fold-out its accessible name without adding a heading level.
// ⚠️ Renders nothing when intel.json has zero items (no empty block).

import { ChevronRight, ExternalLink } from "lucide-react";

import { Badge } from "@/components/ui/badge";
import intelJson from "@/public/data/free-ai-apis/intel.json";
import {
  INTEL_TYPE_LABELS,
  formatIntelDate,
  type IntelFile,
} from "@/lib/free-ai-apis";

const intel = intelJson as IntelFile;
const MAX_VISIBLE = 10;

export default function FreeAiApiFinderRecentChanges() {
  const items = Array.isArray(intel.items) ? intel.items : [];
  if (items.length === 0) return null;

  const visible = items.slice(0, MAX_VISIBLE);

  return (
    <section className="rounded-xl border bg-card p-4 sm:p-5" aria-label="Recent changes">
      <details className="group">
        <summary className="flex cursor-pointer list-none flex-wrap items-center gap-x-2 gap-y-1 text-sm font-semibold text-foreground transition hover:text-primary">
          <ChevronRight
            className="h-4 w-4 shrink-0 text-muted-foreground transition-transform group-open:rotate-90"
            aria-hidden="true"
          />
          <span>
            Recent changes · {items.length}
          </span>
          <span className="text-xs font-normal text-muted-foreground">
            updated{" "}
            <time dateTime={intel.generatedAt}>{formatIntelDate(intel.generatedAt, { year: true })}</time>
          </span>
        </summary>

        <p className="mt-2 text-xs text-muted-foreground">
          New free models on OpenRouter, free-tier changes in this directory, and posts from provider blogs.
        </p>

        <ul className="mt-3 space-y-2">
          {visible.map((item) => (
            <li
              key={item.id}
              className="flex flex-wrap items-baseline gap-x-2 gap-y-1 rounded-lg bg-muted/30 px-3 py-2 text-sm"
            >
              <Badge variant="outline" className="shrink-0">
                {INTEL_TYPE_LABELS[item.type] ?? item.type}
              </Badge>
              <span className="shrink-0 text-xs font-medium text-muted-foreground">
                {item.providerName}
              </span>
              <a
                href={item.url}
                target="_blank"
                rel="noopener noreferrer"
                className="min-w-0 flex-1 break-words text-foreground underline-offset-4 transition hover:text-primary hover:underline"
              >
                {item.title}
                <ExternalLink className="ml-1 inline h-3 w-3 align-baseline" aria-hidden="true" />
              </a>
              <time
                dateTime={item.publishedAt}
                className="shrink-0 text-xs text-muted-foreground"
              >
                {formatIntelDate(item.publishedAt)}
              </time>
            </li>
          ))}
        </ul>

        {items.length > MAX_VISIBLE ? (
          <p className="mt-2 text-xs text-muted-foreground">
            Showing the latest {MAX_VISIBLE} of {items.length} changes.
          </p>
        ) : null}
      </details>
    </section>
  );
}
