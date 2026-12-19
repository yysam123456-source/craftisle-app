import Link from "next/link";
import { getCombinedMap, toSlug } from "@/lib/alternatives";

/**
 * SEO 2026-12-19 (A-02 internal-link hub): an A–Z index of every alternative
 * page, derived from the existing alternatives data (no new URLs, no sitemap
 * change). Placed on /directory so crawlers can reach deep alternative pages
 * from a single crawlable hub. Rendered inside a collapsed <details> so it does
 * not inflate the first screen (protecting LCP/CLS), but the links remain in
 * the HTML for crawlers.
 */
export function AlternativesAzIndex() {
  const entries = Object.values(getCombinedMap());
  const byLetter = new Map<string, { name: string; slug: string }[]>();

  for (const entry of entries) {
    const name = entry.paidTool?.trim();
    if (!name) continue;
    const letter = name[0].toUpperCase();
    const key = /[A-Z]/.test(letter) ? letter : "#";
    const list = byLetter.get(key) ?? [];
    list.push({ name, slug: toSlug(name) });
    byLetter.set(key, list);
  }

  const letters = Array.from(byLetter.keys()).sort((a, b) => {
    if (a === "#") return 1;
    if (b === "#") return -1;
    return a.localeCompare(b);
  });

  return (
    <section className="py-12 px-4 sm:px-6 lg:px-8 border-t">
      <div className="container mx-auto max-w-6xl">
        <details className="group">
          <summary className="cursor-pointer list-none text-center">
            <h2 className="text-2xl font-bold tracking-tight mb-2">
              Browse Free Alternatives A–Z
            </h2>
            <p className="text-muted-foreground text-sm">
              {entries.length} popular paid tools and their free alternatives — click to expand
            </p>
          </summary>
          <div className="mt-8 space-y-5">
            {letters.map((letter) => (
              <div key={letter} className="flex gap-4">
                <span className="flex-shrink-0 w-8 text-lg font-bold text-primary">{letter}</span>
                <div className="flex flex-wrap gap-x-5 gap-y-2">
                  {byLetter
                    .get(letter)!
                    .sort((a, b) => a.name.localeCompare(b.name))
                    .map((item) => (
                      <Link
                        key={item.slug}
                        href={`/directory/alternatives/${encodeURIComponent(item.slug)}`}
                        className="text-sm text-muted-foreground hover:text-primary hover:underline underline-offset-2"
                      >
                        {item.name}
                      </Link>
                    ))}
                </div>
              </div>
            ))}
            <div className="pt-6 border-t mt-6">
              <h3 className="text-lg font-semibold mb-3">Browse Comparisons A–Z</h3>
              <div className="space-y-3">
                {letters.map((letter) => {
                  const list = byLetter.get(letter);
                  if (!list?.length) return null;
                  return (
                    <div key={`cmp-${letter}`} className="flex gap-4">
                      <span className="flex-shrink-0 w-8 text-lg font-bold text-primary">{letter}</span>
                      <ul className="flex flex-wrap gap-x-5 gap-y-2">
                        {list.map((item) => {
                          const firstAlt = getCombinedMap()[item.name]?.alternatives?.[0]?.name
                            ?? Object.values(getCombinedMap()).find((e) => toSlug(e.paidTool) === item.slug)?.alternatives?.[0]?.name;
                          if (!firstAlt) return null;
                          return (
                            <li key={`cmp-${item.slug}`}>
                              <Link
                                href={`/directory/compare/${encodeURIComponent(item.slug)}/${encodeURIComponent(toSlug(firstAlt))}`}
                                className="text-sm text-muted-foreground hover:text-primary hover:underline underline-offset-2"
                              >
                                {item.name} vs {firstAlt}
                              </Link>
                            </li>
                          );
                        })}
                      </ul>
                    </div>
                  );
                })}
              </div>
            </div>
            <div className="pt-3 text-center">
              <Link href="/directory/compare" className="text-sm font-medium text-primary hover:underline">
                Or browse all side-by-side comparisons →
              </Link>
            </div>
          </div>
        </details>
      </div>
    </section>
  );
}
