// Server component (NO "use client"): A-02 internal-link hub for /tools/* pages.
// Renders free-alternative and comparison anchors derived from the existing
// alternatives dataset — no new URLs, no manual curation, max 6 links.
// Kept out of ToolDetailSections (a client component) because lib/alternatives
// reads the filesystem.

import Link from "next/link";

import { getCombinedMap, toSlug } from "@/lib/alternatives";
import { CATEGORIES } from "@/lib/tool-categories";
import type { ToolMeta } from "@/lib/tools";

const MAX_LINKS = 3;

/** Category → keyword hints; matched against actual paidTool names in the dataset. */
const CATEGORY_HINTS: Record<string, string[]> = {
  image: ["photo", "illustrator", "canva", "figma", "sketch", "affinity", "lightroom", "capture", "corel", "midjourney"],
  formatter: ["notion", "evernote", "roam", "obsidian", "logseq"],
  converter: ["acrobat", "pdf", "premiere", "after effects", "descript", "camtasia"],
  dev: ["copilot", "github", "bitbucket", "gitlab", "jetbrains", "figma", "axure"],
  generator: ["chatgpt", "jasper", "midjourney", "perplexity", "copy.ai"],
  text: ["grammarly", "notion", "evernote", "jasper", "copy.ai"],
  json: ["tableau", "power bi", "looker", "github"],
  time: ["todoist", "any.do", "microsoft project", "asana", "monday"],
  network: ["slack", "discord", "dropbox", "teamviewer", "anydesk"],
  utility: ["dropbox", "ccleaner", "cleanmymac", "disk drill", "bitdefender"],
  encryption: ["lastpass", "1password", "bitwarden", "vpn"],
  other: ["notion", "evernote", "asana"],
};

export function ToolAlternativeLinks({ toolId, meta }: { toolId: string; meta: ToolMeta }) {
  if (!meta) return null;

  const haystack = `${meta.title} ${meta.desc} ${(meta.seoKeywords ?? []).join(" ")}`.toLowerCase();
  const categoryKey = (Object.entries(CATEGORIES).find(([, label]) => label === meta.category)?.[0]
    ?? String(meta.category).toLowerCase());
  const hints = CATEGORY_HINTS[categoryKey] ?? [];
  const links: Array<{ name: string; altHref: string; cmpHref: string | null }> = [];
  const seen = new Set<string>();

  for (const entry of Object.values(getCombinedMap())) {
    const paid = String(entry.paidTool ?? "").trim();
    if (paid.length < 3) continue;
    const lower = paid.toLowerCase();
    const hintHit = hints.some((hint) => lower.includes(hint));
    const directHit = haystack.includes(lower);
    if (!hintHit && !directHit) continue;
    // Direct keyword hits rank above category hints; skip weak hint-only matches
    // when the tool has no meaningful overlap with the paid product.
    if (!directHit && !hints.some((hint) => lower.includes(hint))) continue;
    const slug = toSlug(paid);
    if (seen.has(slug)) continue;
    seen.add(slug);
    const firstAlt = entry.alternatives?.[0]?.name;
    links.push({
      name: paid,
      altHref: `/directory/alternatives/${encodeURIComponent(slug)}`,
      cmpHref: firstAlt
        ? `/directory/compare/${encodeURIComponent(slug)}/${encodeURIComponent(toSlug(firstAlt))}`
        : null,
    });
    if (links.length >= MAX_LINKS) break;
  }

  if (links.length === 0) return null;

  return (
    <section className="mx-auto mt-10 max-w-5xl space-y-3 px-4 sm:px-6 lg:px-8">
      <h2 className="text-xl font-semibold">Free Alternatives &amp; Comparisons</h2>
      <ul className="grid gap-3 sm:grid-cols-2">
        {links.map((link) => (
          <li key={link.altHref} className="rounded-xl border bg-card p-4 text-sm">
            <Link href={link.altHref} className="font-semibold text-primary hover:underline">
              {link.name} alternatives
            </Link>
            {link.cmpHref ? (
              <>
                <span className="mx-2 text-muted-foreground">·</span>
                <Link href={link.cmpHref} className="text-muted-foreground hover:text-primary hover:underline">
                  compare
                </Link>
              </>
            ) : null}
          </li>
        ))}
      </ul>
    </section>
  );
}
