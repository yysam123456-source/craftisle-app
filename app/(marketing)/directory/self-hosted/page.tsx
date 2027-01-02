import type { Metadata } from "next";
import Link from "next/link";
import { Breadcrumbs } from "@/components/nav/Breadcrumbs";
import { constructMetadata } from "@/lib/utils";
import { clipTitleSubject } from "@/lib/seo/title";
import { buildBreadcrumbJsonLd, directoryCrumbs } from "@/lib/breadcrumb-schema";
import { getPublishedEntries } from "@/lib/selfhosted-catalog";

const PATH = "/directory/self-hosted";

export function generateMetadata(): Metadata {
  const entries = getPublishedEntries();
  const total = entries.reduce((sum, e) => sum + e.count, 0);
  return constructMetadata({
    title: clipTitleSubject(`Self-hosted Software Catalog — ${entries.length} Categories, ${total} Apps`),
    description: `A curated self-hosted catalog: feed readers, analytics, automation, photo galleries, wikis, Git forges and more. ${entries.length} categories, ${total} open-source projects with real descriptions and licences.`,
    canonical: `https://craftisle.com${PATH}`,
    keywords: [
      "self-hosted apps",
      "open source alternatives",
      "self-hosting",
      "homelab software",
      "docker self-hosted",
    ],
  });
}

export default function SelfhostedIndexPage() {
  const entries = getPublishedEntries().sort((a, b) => b.count - a.count);
  const total = entries.reduce((sum, e) => sum + e.count, 0);

  const breadcrumbJsonLd = buildBreadcrumbJsonLd([
    ...directoryCrumbs(),
    { name: "Self-hosted", path: PATH },
  ]);

  const itemListJsonLd = {
    "@context": "https://schema.org",
    "@type": "ItemList",
    name: "Self-hosted software catalog",
    numberOfItems: entries.length,
    itemListElement: entries.map((e, i) => ({
      "@type": "ListItem",
      position: i + 1,
      name: e.title,
      url: `https://craftisle.com${PATH}/${e.slug}`,
    })),
  };

  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(breadcrumbJsonLd) }} />
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(itemListJsonLd) }} />

      <section className="py-12 sm:py-16">
        <div className="container mx-auto max-w-4xl px-4 sm:px-6 lg:px-8">
          <Breadcrumbs
            items={[
              { label: "Home", href: "/" },
              { label: "Directory", href: "/directory" },
              { label: "Self-hosted" },
            ]}
          />

          <header className="mt-6">
            <h1 className="text-3xl font-bold tracking-tight sm:text-4xl">Self-hosted Software Catalog</h1>
            <p className="mt-3 text-lg text-muted-foreground">
              {entries.length} categories, {total} open-source projects you can run on your own hardware — grouped so you
              can actually find the one that fits.
            </p>
          </header>

          <div className="mt-8 space-y-4 text-[15px] leading-relaxed text-foreground/85">
            <p>
              Self-hosting is a trade: you stop paying a subscription and you start being the person who notices when
              the disk fills up. Whether that is a good trade depends almost entirely on the category. Photos and files
              pay off within a year because the alternative prices storage; chat and email pay off in control rather
              than money, and cost more attention than most people expect.
            </p>
            <p>
              This catalog is organised by what the software does, not by which list it came from. Each category page
              lists every project with its own description, its licence and primary language, so you can tell a
              single-binary Go service from a PHP suite that needs MySQL before you open a terminal.
            </p>
          </div>

          <section className="mt-10 rounded-xl border bg-muted/30 p-5">
            <h2 className="text-lg font-bold">How to read this catalog</h2>
            <ul className="mt-3 space-y-2 text-sm leading-relaxed text-muted-foreground">
              <li>
                <span className="font-medium text-foreground">Single binary vs suite.</span> A Go or Rust service is one
                container and a config file; a PHP or Java suite usually wants a database, a web server and more RAM.
              </li>
              <li>
                <span className="font-medium text-foreground">Who is it for.</span> Personal use tolerates rough edges and
                a single admin account. A team needs users, roles and a backup story before day one.
              </li>
              <li>
                <span className="font-medium text-foreground">Mobile matters more than you think.</span> If the phone app
                is missing or unofficial, the tool will lose to whatever has one — check that before migrating.
              </li>
              <li>
                <span className="font-medium text-foreground">Backups are part of the install.</span> Every project here
                becomes a dataset you own. Pick the ones you can back up on a schedule you will actually keep.
              </li>
            </ul>
          </section>

          <section className="mt-12">
            <h2 className="text-2xl font-bold">Categories</h2>
            <div className="mt-5 grid gap-3 sm:grid-cols-2">
              {entries.map((e) => (
                <Link
                  key={e.slug}
                  href={`${PATH}/${e.slug}`}
                  className="group rounded-xl border p-4 transition-colors hover:border-primary hover:shadow-sm"
                >
                  <div className="flex items-baseline justify-between gap-3">
                    <span className="font-semibold group-hover:text-primary">{e.title}</span>
                    <span className="shrink-0 text-xs text-muted-foreground">{e.count} apps</span>
                  </div>
                  <p className="mt-1.5 line-clamp-2 text-sm text-muted-foreground">{e.tagline}</p>
                </Link>
              ))}
            </div>
          </section>

          <footer className="mt-12 border-t pt-6 text-xs text-muted-foreground">
            <p>
              Built from the awesome-selfhosted project list, limited to categories with at least 16 active projects so
              that no page here is a stub. Smaller categories remain in the{" "}
              <Link href="/directory" className="text-primary hover:underline">
                full directory index
              </Link>
              .
            </p>
          </footer>
        </div>
      </section>
    </>
  );
}
