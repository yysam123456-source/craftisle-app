import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight } from "lucide-react";

import { Breadcrumbs } from "@/components/nav/Breadcrumbs";
import { CATEGORIES, CATEGORY_LIST, toolMeta } from "@/lib/tools";
import { STANDALONE_TOOL_PATHS } from "@/lib/tool-seo";
import { constructMetadata } from "@/lib/utils";
import { buildBreadcrumbJsonLd } from "@/lib/breadcrumb-schema";

/**
 * /categories 索引（2027-01-02 补）：此前只有 /categories/<key>，索引 URL 直接 404。
 * 12 个分类有工具（other 为空，不列），按工具数排序，每个分类给前 4 个工具直链。
 */
export const metadata: Metadata = constructMetadata({
  title: "All Categories — Browse Free Tools by Type",
  description:
    "Browse the 12 Craftisle categories — converters, formatters, image, developer, text, time and more. Every tool runs in your browser, free, no signup, no upload.",
  path: "/categories",
});

export default function CategoriesIndexPage() {
  const standalone = new Set(Object.keys(STANDALONE_TOOL_PATHS));
  const groups = CATEGORY_LIST.map(({ key, label }) => {
    const ids = Object.keys(toolMeta)
      .filter((id) => !standalone.has(id))
      .filter((id) => {
        const c = toolMeta[id].category;
        return c === label || c === key;
      })
      .sort((a, b) => (toolMeta[b].stars || 0) - (toolMeta[a].stars || 0) || a.localeCompare(b));
    return { key, label, ids };
  })
    .filter((g) => g.ids.length > 0)
    .sort((a, b) => b.ids.length - a.ids.length);

  const total = groups.reduce((n, g) => n + g.ids.length, 0);
  const breadcrumbLd = buildBreadcrumbJsonLd([
    { name: "Home", path: "/" },
    { name: "Tools", path: "/tools" },
    { name: "Categories", path: "/categories" },
  ]);

  return (
    <div className="mx-auto max-w-5xl px-4 py-12 sm:px-6 lg:px-8">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(breadcrumbLd) }} />
      <Breadcrumbs
        items={[
          { label: "Home", href: "/" },
          { label: "Tools", href: "/tools" },
          { label: "Categories" },
        ]}
      />
      <h1 className="text-3xl font-bold tracking-tight sm:text-4xl">All categories</h1>
      <p className="mt-3 text-lg text-muted-foreground">
        {total} browser tools across {groups.length} categories. Pick a type to see the full list with
        how-to notes — or jump straight to a tool below.
      </p>

      <div className="mt-8 grid gap-4 sm:grid-cols-2">
        {groups.map((g) => (
          <section key={g.key} className="flex flex-col rounded-2xl border bg-card p-5">
            <div className="flex items-baseline justify-between gap-2">
              <h2 className="text-lg font-semibold">
                <Link href={`/categories/${g.key}`} className="hover:underline">
                  {g.label}
                </Link>
              </h2>
              <span className="shrink-0 text-xs text-muted-foreground">{g.ids.length} tools</span>
            </div>
            <p className="mt-2 flex-1 text-sm text-muted-foreground">
              {g.ids
                .slice(0, 4)
                .map((id) => toolMeta[id].title)
                .join(" · ")}
            </p>
            <Link
              href={`/categories/${g.key}`}
              className="mt-3 inline-flex items-center gap-1 text-sm font-medium text-primary hover:underline"
            >
              Browse {CATEGORIES[g.key as keyof typeof CATEGORIES]}
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </section>
        ))}
      </div>

      <p className="mt-10 text-sm text-muted-foreground">
        Can&apos;t find a category? <Link href="/tools" className="text-primary hover:underline">Search all tools</Link>{" "}
        or tell us on the <Link href="/contact" className="text-primary hover:underline">contact page</Link> what kind of
        tool you need.
      </p>
    </div>
  );
}
