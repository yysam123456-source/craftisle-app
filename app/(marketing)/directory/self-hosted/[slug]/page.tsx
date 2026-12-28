import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Breadcrumbs } from "@/components/nav/Breadcrumbs";
import { constructMetadata } from "@/lib/utils";
import { clipTitleSubject } from "@/lib/seo/title";
import { buildBreadcrumbJsonLd, directoryCrumbs } from "@/lib/breadcrumb-schema";
import {
  getCatalogBySlug,
  getCatalogItems,
  getPublishedSlugs,
  getSiblingEntries,
  type CatalogItem,
} from "@/lib/selfhosted-catalog";

export const dynamicParams = false;

interface Props {
  params: Promise<{ slug: string }>;
}

export function generateStaticParams() {
  return getPublishedSlugs().map((slug) => ({ slug }));
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const entry = getCatalogBySlug(slug);
  if (!entry) {
    return constructMetadata({ title: "Not Found | Craftisle", description: "This catalog page does not exist." });
  }
  const count = getCatalogItems(entry.sourceCategory).length;
  const short = entry.shortTitle.toLowerCase().replace(/&/g, "and");
  return constructMetadata({
    title: clipTitleSubject(`${entry.shortTitle} — ${count} Self-hosted Apps`),
    description: entry.description,
    canonical: `https://craftisle.com/directory/self-hosted/${entry.slug}`,
    keywords: [
      `self-hosted ${short}`,
      `best self-hosted ${short}`,
      `${short} open source`,
      "self-hosting",
      "docker",
      "homelab",
    ],
  });
}

function groupByLetter(items: CatalogItem[]): { letter: string; items: CatalogItem[] }[] {
  const map = new Map<string, CatalogItem[]>();
  for (const it of items) {
    const letter = /^[a-z]/i.test(it.name) ? it.name[0].toUpperCase() : "#";
    if (!map.has(letter)) map.set(letter, []);
    map.get(letter)!.push(it);
  }
  return Array.from(map.entries())
    .sort((a, b) => (a[0] === "#" ? 1 : b[0] === "#" ? -1 : a[0].localeCompare(b[0])))
    .map(([letter, items]) => ({ letter, items }));
}

export default async function SelfhostedCatalogPage({ params }: Props) {
  const { slug } = await params;
  const entry = getCatalogBySlug(slug);
  if (!entry) notFound();

  const items = getCatalogItems(entry.sourceCategory);
  if (items.length === 0) notFound();

  const byName = new Map(items.map((i) => [i.name.toLowerCase(), i]));
  const pickItems = entry.picks.map((p) => ({
    ...p,
    item: byName.get(p.name.toLowerCase()) || null,
  }));
  const groups = groupByLetter(items);
  const siblings = getSiblingEntries(entry.slug, 6);
  const reviews = items.filter((i) => i.hasReview);
  const path = `/directory/self-hosted/${entry.slug}`;

  const breadcrumbJsonLd = buildBreadcrumbJsonLd([
    ...directoryCrumbs(),
    { name: "Self-hosted", path: "/directory/self-hosted" },
    { name: entry.title, path },
  ]);

  const collectionJsonLd = {
    "@context": "https://schema.org",
    "@type": "CollectionPage",
    name: entry.title,
    description: entry.description,
    url: `https://craftisle.com${path}`,
    isPartOf: { "@type": "WebSite", name: "Craftisle", url: "https://craftisle.com" },
    numberOfItems: items.length,
    about: { "@type": "Thing", name: entry.sourceCategory },
  };

  const itemListJsonLd = {
    "@context": "https://schema.org",
    "@type": "ItemList",
    name: entry.title,
    numberOfItems: items.length,
    itemListElement: items.slice(0, 50).map((it, i) => ({
      "@type": "ListItem",
      position: i + 1,
      name: it.name,
      url: `https://craftisle.com/directory/resource/${it.id}`,
    })),
  };

  const faqJsonLd = {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: entry.faq.map((f) => ({
      "@type": "Question",
      name: f.q,
      acceptedAnswer: { "@type": "Answer", text: f.a },
    })),
  };

  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(breadcrumbJsonLd) }} />
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(collectionJsonLd) }} />
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(itemListJsonLd) }} />
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(faqJsonLd) }} />

      <section className="py-12 sm:py-16">
        <div className="container mx-auto max-w-4xl px-4 sm:px-6 lg:px-8">
          <Breadcrumbs
            items={[
              { label: "Home", href: "/" },
              { label: "Directory", href: "/directory" },
              { label: "Self-hosted", href: "/directory/self-hosted" },
              { label: entry.title },
            ]}
          />

          <header className="mt-6">
            <div className="flex flex-wrap items-center gap-2 text-xs">
              <span className="rounded-full bg-primary/10 px-2.5 py-1 font-medium text-primary">Self-hosted</span>
              <span className="rounded-full border px-2.5 py-1 text-muted-foreground">Open source</span>
              <span className="rounded-full border px-2.5 py-1 text-muted-foreground">{items.length} apps</span>
              {reviews.length > 0 && (
                <span className="rounded-full border px-2.5 py-1 text-muted-foreground">{reviews.length} reviewed</span>
              )}
            </div>
            <h1 className="mt-4 text-3xl font-bold tracking-tight sm:text-4xl">{entry.title}</h1>
            <p className="mt-3 text-lg text-muted-foreground">{entry.tagline}</p>
          </header>

          <div className="mt-8 space-y-4 text-[15px] leading-relaxed text-foreground/85">
            {entry.intro.map((p, i) => (
              <p key={i}>{p}</p>
            ))}
          </div>

          {/* Top picks —— 手写选型说明，不是模板 */}
          <section className="mt-12">
            <h2 className="text-2xl font-bold">Where to start</h2>
            <p className="mt-1 text-sm text-muted-foreground">
              Three picks that cover most cases in this category, and why.
            </p>
            <div className="mt-5 grid gap-4 sm:grid-cols-3">
              {pickItems.map((p) => (
                <div key={p.name} className="rounded-xl border bg-card p-5">
                  <div className="font-semibold">
                    {p.item ? (
                      <a
                        href={p.item.url}
                        target="_blank"
                        rel="nofollow noopener noreferrer"
                        className="hover:text-primary hover:underline"
                      >
                        {p.name}
                      </a>
                    ) : (
                      p.name
                    )}
                  </div>
                  <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{p.note}</p>
                  {p.item?.hasReview && (
                    <Link
                      href={`/directory/resource/${p.item.id}`}
                      className="mt-3 inline-block text-xs font-medium text-primary hover:underline"
                    >
                      Read our full review →
                    </Link>
                  )}
                </div>
              ))}
            </div>
          </section>

          {/* 全量清单 */}
          <section className="mt-14">
            <div className="flex items-baseline justify-between gap-4">
              <h2 className="text-2xl font-bold">All {items.length} {entry.title.replace(/^Self-hosted\s+/i, "")} apps</h2>
              <span className="text-xs text-muted-foreground">A–Z</span>
            </div>
            <p className="mt-1 text-sm text-muted-foreground">
              Every entry below is open source and can be run on your own hardware. Descriptions are the projects'
              own, trimmed; tags are licence and primary language.
            </p>

            <div className="mt-6 space-y-8">
              {groups.map((g) => (
                <div key={g.letter}>
                  <div className="mb-2 flex items-center gap-3">
                    <span className="text-xs font-semibold text-muted-foreground">{g.letter}</span>
                    <span className="h-px flex-1 bg-border" />
                  </div>
                  <ul className="divide-y">
                    {g.items.map((it) => (
                      <li key={it.id} className="py-3.5">
                        <div className="flex flex-wrap items-baseline gap-x-2">
                          <a
                            href={it.url}
                            target="_blank"
                            rel="nofollow noopener noreferrer"
                            className="font-semibold hover:text-primary hover:underline"
                          >
                            {it.name}
                          </a>
                          {it.hasReview && (
                            <Link
                              href={`/directory/resource/${it.id}`}
                              className="rounded bg-primary/10 px-1.5 py-0.5 text-[11px] font-medium text-primary hover:bg-primary/20"
                            >
                              review
                            </Link>
                          )}
                          {it.license && (
                            <span className="text-[11px] text-muted-foreground">{it.license}</span>
                          )}
                          {it.language && (
                            <span className="text-[11px] text-muted-foreground">· {it.language}</span>
                          )}
                          {it.demoUrl && (
                            <a
                              href={it.demoUrl}
                              target="_blank"
                              rel="nofollow noopener noreferrer"
                              className="text-[11px] text-muted-foreground underline decoration-dotted hover:text-foreground"
                            >
                              demo
                            </a>
                          )}
                        </div>
                        {it.summary && (
                          <p className="mt-1 text-sm leading-relaxed text-muted-foreground">{it.summary}</p>
                        )}
                      </li>
                    ))}
                  </ul>
                </div>
              ))}
            </div>
          </section>

          {/* FAQ */}
          <section className="mt-14 border-t pt-10">
            <h2 className="text-2xl font-bold">Common questions</h2>
            <div className="mt-5 space-y-5">
              {entry.faq.map((f) => (
                <div key={f.q}>
                  <h3 className="font-semibold">{f.q}</h3>
                  <p className="mt-1 text-sm leading-relaxed text-muted-foreground">{f.a}</p>
                </div>
              ))}
            </div>
          </section>

          {/* 兄弟分类 */}
          <section className="mt-14 border-t pt-10">
            <h2 className="text-xl font-bold">Other self-hosted categories</h2>
            <div className="mt-4 grid gap-3 sm:grid-cols-2">
              {siblings.map((s) => (
                <Link
                  key={s.slug}
                  href={`/directory/self-hosted/${s.slug}`}
                  className="flex items-baseline justify-between rounded-lg border p-3 text-sm transition-colors hover:border-primary hover:shadow-sm"
                >
                  <span className="font-medium">{s.title}</span>
                  <span className="text-xs text-muted-foreground">{s.count}</span>
                </Link>
              ))}
            </div>
            <Link href="/directory/self-hosted" className="mt-4 inline-block text-sm text-primary hover:underline">
              All self-hosted categories →
            </Link>
          </section>

          <footer className="mt-12 border-t pt-6 text-xs text-muted-foreground">
            <p>
              Compiled from the <span className="font-medium">awesome-selfhosted</span> list, filtered to categories with
              at least 16 active projects. Categories below that bar stay in the{" "}
              <Link href="/directory" className="text-primary hover:underline">
                full directory index
              </Link>
              . Every project links to its own site or repository; Craftisle is not affiliated with them.
            </p>
          </footer>
        </div>
      </section>
    </>
  );
}
