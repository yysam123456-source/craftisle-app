import type { Metadata } from "next";
import { Breadcrumbs } from "@/components/nav/Breadcrumbs";
import Link from "next/link";
import { ArrowUpRight, Sparkles } from "lucide-react";
import { constructMetadata } from "@/lib/utils";
import { PRESETS, presetUrl } from "@/lib/presets";
import { Badge } from "@/components/ui/badge";

export const metadata: Metadata = constructMetadata({
  title: "Ready-Made Tool Presets — One Click, Perfect Settings",
  description: "Curated presets for image resize, compression, passport photos and favicons. Click a preset to open the tool with settings pre-filled — all processed locally in your browser.",
  path: "/presets",
});

const CATEGORY_DESC: Record<string, string> = {
  Social: "Sized for social platforms — covers, posts and cards.",
  Design: "Compression and sizing presets for everyday design work.",
  Photo: "Standard ID and passport photo dimensions.",
  Web: "Favicons and share-preview images for the web.",
};

export default function PresetsPage() {
  const categories = [...new Set(PRESETS.map((p) => p.category))];

  // 2026-12-28：补 CollectionPage + ItemList，与可见列表一一对应（此前该页 0 个 ld+json）
  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "CollectionPage",
    name: "Ready-made tool presets",
    description:
      "Curated presets for image resize, compression, passport photos and favicons, each opening the tool with settings pre-filled.",
    url: "https://craftisle.com/presets",
    mainEntity: {
      "@type": "ItemList",
      numberOfItems: PRESETS.length,
      itemListElement: PRESETS.slice(0, 50).map((p, i) => ({
        "@type": "ListItem",
        position: i + 1,
        name: p.title,
        url: `https://craftisle.com${presetUrl(p)}`,
      })),
    },
  };

  return (
    <main className="container mx-auto max-w-6xl px-4 py-12 sm:px-6 lg:px-8">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />
      <Breadcrumbs
        items={[
          { label: "Home", href: "/" },
          { label: "Tools", href: "/tools" },
          { label: "Presets" },
        ]}
      />
      <div className="mb-10 text-center">
        <Badge className="mb-4 bg-emerald-600"><Sparkles className="mr-1 h-3 w-3" /> Curated</Badge>
        <h1 className="text-3xl font-bold tracking-tight sm:text-4xl">Ready-made presets</h1>
        <p className="mx-auto mt-3 max-w-2xl text-muted-foreground">
          Click a preset and the tool opens with the right size, format and quality already set.
          No sign-up, no settings to memorize — and everything runs locally in your browser.
        </p>
      </div>

      {categories.map((cat) => (
        <section key={cat} className="mb-12">
          <div className="mb-4 flex items-baseline gap-3">
            <h2 className="text-xl font-semibold">{cat}</h2>
            <span className="text-sm text-muted-foreground">{CATEGORY_DESC[cat]}</span>
          </div>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {PRESETS.filter((p) => p.category === cat).map((p) => (
              <Link
                key={p.id}
                href={presetUrl(p)}
                className="group rounded-xl border bg-card p-5 transition-all hover:-translate-y-0.5 hover:border-blue-300 hover:shadow-md"
              >
                <div className="flex items-start justify-between gap-2">
                  <h3 className="font-semibold group-hover:text-blue-700">{p.title}</h3>
                  <ArrowUpRight className="h-4 w-4 shrink-0 text-muted-foreground transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-blue-600" />
                </div>
                <p className="mt-2 text-sm text-muted-foreground">{p.description}</p>
                <div className="mt-4 flex flex-wrap gap-1.5">
                  {p.tags.slice(0, 3).map((tag) => (
                    <span key={tag} className="rounded-md bg-muted px-2 py-0.5 font-mono text-[11px] text-muted-foreground">
                      {tag}
                    </span>
                  ))}
                </div>
                <p className="mt-3 font-mono text-[11px] text-blue-600 dark:text-blue-400">
                  /tools/{p.tool}
                  {Object.keys(p.params).length > 0 && `?${new URLSearchParams(Object.entries(p.params).map(([k, v]) => [k, String(v)])).toString().slice(0, 40)}`}
                </p>
              </Link>
            ))}
          </div>
        </section>
      ))}

      <div className="rounded-xl border border-emerald-200 bg-emerald-50/60 p-5 text-sm dark:border-emerald-900 dark:bg-emerald-950/30">
        <p className="font-semibold text-emerald-900 dark:text-emerald-100">Make your own preset</p>
        <p className="mt-1 text-emerald-800 dark:text-emerald-300">
          Any tool settings can be shared as a URL. Open a tool, adjust the controls, then click
          &ldquo;Copy preset link&rdquo;. Share that link and the recipient gets your exact settings.
        </p>
      </div>
    </main>
  );
}
