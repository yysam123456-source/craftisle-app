// Server component (NO "use client"): renders the "Free Software Giveaways" block
// on /directory from the build-time snapshot public/data/radar/giveaways.json,
// written daily by scripts/sync-giveaways.mjs.
//
// ⚠️ This block is intentionally NOT part of the directory taxonomy: giveaways
//    expire, so they get no category page, no detail page and no sitemap URL.
// ⚠️ Renders nothing when no giveaway is currently active (no empty block).

import { ExternalLink, Gift } from "lucide-react";

import { TrackedOutboundLink } from "@/components/directory/home/tracked-outbound-link";
import giveawaysJson from "@/public/data/radar/giveaways.json";
import {
  activeGiveaways,
  formatGiveawayDate,
  needsYear,
  type GiveawayFile,
} from "@/lib/giveaways";

const data = giveawaysJson as GiveawayFile;
const MAX_VISIBLE = 6;

export function FreeGiveaways() {
  const today = new Date().toISOString().slice(0, 10);
  const items = activeGiveaways(Array.isArray(data.items) ? data.items : [], {
    today,
    limit: MAX_VISIBLE,
  });
  if (items.length === 0) return null;

  return (
    <section
      className="border-t border-border/40 px-4 py-16 sm:px-6 lg:px-8"
      aria-labelledby="free-giveaways-heading"
    >
      <div className="container mx-auto max-w-5xl">
        <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
          <div>
            <div className="mb-3 inline-flex items-center gap-2 rounded-full border border-emerald-500/20 bg-emerald-500/10 px-4 py-1.5 text-xs font-semibold text-emerald-600 dark:text-emerald-400">
              <Gift className="h-3.5 w-3.5" aria-hidden="true" />
              Limited-time free licenses
            </div>
            <h2 id="free-giveaways-heading" className="text-3xl font-bold tracking-tight">
              Free Software Giveaways
            </h2>
            <p className="mt-2 max-w-2xl text-muted-foreground">
              Software licenses that are genuinely free right now. Updated daily — expired
              giveaways are removed automatically.
            </p>
          </div>
          <p className="text-xs text-muted-foreground">
            Updated{" "}
            <time dateTime={data.generatedAt}>
              {formatGiveawayDate(data.generatedAt, { year: true })}
            </time>
          </p>
        </div>

        <ul className="grid gap-3 sm:grid-cols-2">
          {items.map((item) => (
            <li key={item.id} className="rounded-xl border bg-card transition hover:shadow-md">
              <TrackedOutboundLink
                href={item.url}
                rel="nofollow noopener noreferrer"
                className="group flex items-start justify-between gap-3 p-4"
              >
                <span className="min-w-0">
                  <span className="block break-words font-medium text-foreground underline-offset-4 group-hover:text-primary group-hover:underline">
                    {item.title}
                  </span>
                  <span className="mt-1 block text-xs text-muted-foreground">
                    Free license · via {item.sourceName}
                    {item.expiresAt
                      ? ` · ends ${formatGiveawayDate(item.expiresAt, {
                          year: needsYear(item.expiresAt, data.generatedAt),
                        })}`
                      : ""}
                  </span>
                </span>
                <ExternalLink
                  className="mt-1 h-4 w-4 shrink-0 text-muted-foreground transition group-hover:text-primary"
                  aria-hidden="true"
                />
              </TrackedOutboundLink>
            </li>
          ))}
        </ul>

        <p className="mt-4 text-xs text-muted-foreground">
          Each link opens the official giveaway page. Licenses are time-limited and may require
          account registration or activation before the stated end date; Craftisle does not host
          downloads.
        </p>
      </div>
    </section>
  );
}
