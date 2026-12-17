// Data: Awesome Free AI APIs by @RitOnchain — CC BY 4.0 (data) / MIT (code)
//
// Server component (NO "use client"): renders the full provider directory into
// the SSR HTML so `/api-finder` ships all 89 provider names on the first frame,
// while the interactive finder (FreeAiApiFinderTool) is a separate client island.

import providersJson from "@/public/data/free-ai-apis/providers.json";
import metaJson from "@/public/data/free-ai-apis/meta.json";
import { TIER_LABELS, type Provider, type Tier } from "@/lib/free-ai-apis";

const providers = providersJson as Provider[];
const meta = metaJson as import("@/lib/free-ai-apis").ApiMeta;
const TIER_ORDER: Tier[] = ["permanent", "renewable", "trial"];

/** Static, crawlable snapshot index. Visual partner of the CSR SnapshotBar. */
export default function FreeAiApiFinderStaticIndex() {
  const grouped = TIER_ORDER.map((tier) => ({
    tier,
    list: providers.filter((p) => p.tier === tier),
  })).filter((group) => group.list.length > 0);

  return (
    <section className="rounded-xl border bg-card p-5 sm:p-6" aria-label="Free AI API provider snapshot index">
      <p className="text-sm text-muted-foreground">
        Data snapshot: <time dateTime={meta.lastVerified}>{meta.lastVerified}</time> · {meta.counts.providers} providers ·{" "}
        {meta.counts.models} models
      </p>

      <details className="group mt-4">
        <summary className="cursor-pointer list-none text-sm font-semibold text-foreground transition hover:text-primary">
          All {providers.length} providers in this snapshot
          <span className="ml-2 text-xs font-normal text-muted-foreground">(by free type)</span>
        </summary>

        <div className="mt-4 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {grouped.map(({ tier, list }) => (
            <div key={tier}>
              <h3 className="mb-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                {TIER_LABELS[tier]} · {list.length}
              </h3>
              <ul className="space-y-1">
                {list.map((p) => (
                  <li key={p.id} className="text-sm leading-6">
                    <a
                      href={p.website}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-foreground underline-offset-4 transition hover:text-primary hover:underline"
                    >
                      {p.name}
                    </a>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>

        <div className="mt-4 space-y-1 text-xs text-muted-foreground">
          <p>Snapshot last checked {meta.fetchedAt}.</p>
          <p>
            {meta.license.attribution} · Data © RitOnchain · {meta.license.data}
          </p>
          <p>
            Free tiers change without notice; verify terms at the provider. This is a directory, not a service provider.
            Not affiliated with or endorsed by any provider.
          </p>
        </div>
      </details>
    </section>
  );
}
