import { clipTitleSubject } from "@/lib/seo/title";
import { ResourcesClient } from "@/components/resources/resources-client";
import { Badge } from "@/components/ui/badge";
import Link from "next/link";
import type { Metadata } from "next";
import { constructMetadata } from "@/lib/utils";
import { CATEGORY_H2_CONTENT } from "@/lib/category-h2";
import { getAllCategories, getResourcesByCategory } from "@/lib/fmhy-data";
import { getAllAlternativeSlugs, getAlternativeReverseIndex, toSlug } from "@/lib/alternatives";
import { getDomainForCategory } from "@/lib/category-domains";
import { formatCategoryName } from "@/lib/unified-categories";
import { buildBreadcrumbJsonLd, directoryCrumbs } from "@/lib/breadcrumb-schema";
import { ChevronRight, Home } from "lucide-react";

interface Category {
  id: string;
  name: string;
  description?: string;
  icon?: string;
  count?: number;
  source?: string;
}

interface Resource {
  id: string;
  category: string;
  categoryName?: string;
  categoryIcon?: string;
  name: string;
  url: string;
  description: string;
  source?: string;
}

interface CategoryPageProps {
  params: Promise<{ category: string }>;
}

const DATE_MODIFIED = "2026-06-09";

export async function generateStaticParams() {
  const categories = getAllCategories();
  return categories.map((cat) => ({ category: cat.id }));
}

export async function generateMetadata({
  params,
}: CategoryPageProps): Promise<Metadata> {
  const { category } = await params;
  const categories = getAllCategories();
  const cat = categories.find((c) => c.id === category);

  if (!cat) {
    return constructMetadata({
      title: "Category Not Found | Resources",
      description: "This resource category does not exist.",
    });
  }

  const displayName = cat.name || formatCategoryName(cat.id);
  const count = cat.count || 0;

  const year = new Date().getFullYear();
  const longTailKeywords: Record<string, string[]> = {
    "Artificial-Intelligence": [
      `best free AI tools ${year}`,
      "free ChatGPT alternative no signup",
      "free AI image generator online",
      "best free machine learning tools",
      "Hugging Face alternative free",
    ],
    "Educational": [
      `best free learning platforms ${year}`,
      "free coding courses no signup",
      "Codecademy alternative free",
      "best free certification courses",
      "free programming tutorials",
    ],
    "Adblock": [
      `best free ad blockers ${year}`,
      "uBlock Origin alternative free",
      "free privacy extensions no tracking",
      "best free anti-tracking tools",
      "AdBlock alternative free",
    ],
    "Linux": [
      `best free Linux distros ${year}`,
      "Ubuntu alternative free",
      "best free Linux tools no signup",
      "free open source operating systems",
      "best free terminal tools",
    ],
    "Development": [
      `best free developer tools ${year}`,
      "free code formatter online",
      "regex tester free no signup",
      "free API testing tools",
      "open source dev utilities",
    ],
    "Privacy": [
      `best free privacy tools ${year}`,
      "free VPN alternative no logs",
      "free password manager open source",
      "private browser alternative",
      "anti-tracking tools free",
    ],
    "Design": [
      `best free design tools ${year}`,
      "free logo maker online",
      "free UI kit resources",
      "open source graphic design",
      "free color palette generator",
    ],
    "Video": [
      `best free video tools ${year}`,
      "free video editor no watermark",
      "free video downloader online",
      "open source video converter",
      "free screen recorder",
    ],
    "Music": [
      `best free music tools ${year}`,
      "free music downloader no signup",
      "free audio editor online",
      "open source music production",
      "free royalty free music",
    ],
    "Storage": [
      `best free cloud storage ${year}`,
      "free file hosting no signup",
      "open source self-hosted storage",
      "free backup tools",
      "free file sync",
    ],
    "Downloading": [
      `best free download managers ${year}`,
      "free torrent client open source",
      "free youtube downloader",
      "free file downloader no ads",
      "open source download tools",
    ],
    "VPN": [
      `best free VPN ${year}`,
      "free VPN no logs no signup",
      "open source VPN alternative",
      "free privacy VPN",
      "free proxy alternative",
    ],
    "Streaming": [
      `best free streaming tools ${year}`,
      "free media streaming no signup",
      "open source streaming software",
      "free IPTV player",
      "free cast to TV tools",
    ],
  };

  const primaryLongTail = longTailKeywords[category]?.[0];
  const description = primaryLongTail
    ? `Looking for ${primaryLongTail}? We've curated ${count}+ free & open-source ${displayName.toLowerCase()} tools — no signup, no ads. Find the best paid alternative that costs you nothing.`
    : `Looking for the best free ${displayName.toLowerCase()} tools? Browse ${count}+ hand-picked free & open-source ${displayName.toLowerCase()} tools and resources — no signup, no ads. The best paid alternative, for free.`;

  return constructMetadata({
    title: clipTitleSubject(
      count > 0
        ? `Best Free ${displayName} Resources ${year} — ${count}+ Listed (No Signup)`
        : `Best Free ${displayName} Resources ${year} (No Signup)`,
    ),
    description,
    canonical: `https://craftisle.com/directory/${encodeURIComponent(category)}`,
    keywords: longTailKeywords[category] || [
      `best free ${displayName.toLowerCase()} tools ${year}`,
      `free ${displayName.toLowerCase()} resources no signup`,
      `${displayName.toLowerCase()} tools free alternative`,
      `best free ${displayName.toLowerCase()} software`,
      "free resources",
      "free tools",
      "open source",
    ],
  });
}

export default async function CategoryPage({ params }: CategoryPageProps) {
  const { category } = await params;
  const categories = getAllCategories();
  const cat = categories.find((c) => c.id === category);

  if (!cat) {
    return (
      <section className="py-24 text-center">
        <h1 className="text-3xl font-bold">Category Not Found</h1>
        <p className="mt-4 text-muted-foreground">
          This resource category does not exist.
        </p>
        <Link href="/directory">
          <span className="mt-8 inline-block px-6 py-2 rounded-md bg-primary text-primary-foreground">
            Back to Directory
          </span>
        </Link>
      </section>
    );
  }

  const resources = getResourcesByCategory(category) as Resource[];
  // 2026-12-21 GSC 内链修复：审计实测 /directory/alternatives/*（148 条）与
  // /directory/compare/*（718 条）几乎没有站内入链（分类页 0 条、资源页 0 条），
  // 只能靠 sitemap 被发现 —— 这是 GSC「已抓取-尚未编入索引」的典型成因。
  // 这里在分类页补一组指向本分类资源 alternatives 页的入口（只链真实存在的 slug）。
  const altSlugSet = new Set(getAllAlternativeSlugs());
  const reverseIndex = getAlternativeReverseIndex();
  const seenAlt = new Set<string>();
  const comparisonLinks: { name: string; slug: string }[] = [];
  // 先取「本分类资源自己有 Alternatives 表」的（正向），
  // 再补「本分类资源被别的付费工具列为免费替代品」的（反向）——
  // 只做正向时 Mobile 分类只出 3 条、Video/Photography 出 0 条。
  for (const r of resources) {
    const slug = toSlug(r.name);
    if (altSlugSet.has(slug) && !seenAlt.has(slug)) {
      seenAlt.add(slug);
      comparisonLinks.push({ name: r.name, slug });
    }
  }
  for (const r of resources) {
    const slug = toSlug(r.name);
    if (comparisonLinks.length >= 12) break;
    if (seenAlt.has(slug)) continue;
    const asAltFor = reverseIndex.get(slug);
    if (asAltFor && asAltFor.length > 0) {
      seenAlt.add(slug);
      comparisonLinks.push({ name: asAltFor[0].paidName, slug: asAltFor[0].paidSlug });
    }
  }
  const finalComparisonLinks = comparisonLinks.slice(0, 12);
  const h2Content = CATEGORY_H2_CONTENT[category] || null;
  const domainName = getDomainForCategory(category);
  const displayName = cat.name || formatCategoryName(cat.id);

  // JSON-LD
  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "CollectionPage",
    name: `${displayName} — Free ${displayName} Resources`,
    description: cat.description || `${resources.length} free ${displayName.toLowerCase()} resources.`,
    url: `https://craftisle.com/directory/${category}`,
    dateModified: DATE_MODIFIED,
    publisher: {
      "@type": "Organization",
      name: "Craftisle",
      url: "https://craftisle.com",
    },
    numberOfItems: resources.length,
  };

  // BreadcrumbList 与下方可见面包屑一致：Home / Directory / Category
  const breadcrumbJsonLd = buildBreadcrumbJsonLd([
    ...directoryCrumbs(),
    { name: displayName, path: `/directory/${category}` },
  ]);

  // ItemList 与 ResourcesClient 实际渲染的资源清单一一对应（此前只有 CollectionPage.numberOfItems 计数）
  const itemListJsonLd = {
    "@context": "https://schema.org",
    "@type": "ItemList",
    name: `${displayName} Resources`,
    numberOfItems: resources.length,
    itemListElement: resources.map((r, i) => ({
      "@type": "ListItem",
      position: i + 1,
      name: r.name,
      url: r.url,
    })),
  };

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(breadcrumbJsonLd) }}
      />
      {resources.length > 0 && (
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(itemListJsonLd) }}
        />
      )}

      <section className="py-16">
        <div className="container mx-auto px-4 sm:px-6 lg:px-8">
          {/* Breadcrumb */}
          <nav aria-label="breadcrumb" className="flex items-center gap-1 text-sm text-muted-foreground mb-6">
            <Link href="/" className="hover:text-foreground flex items-center gap-1">
              <Home className="h-4 w-4" /> Home
            </Link>
            <ChevronRight className="h-3 w-3" />
            <Link href="/directory" className="hover:text-foreground">
              Directory
            </Link>
            <ChevronRight className="h-3 w-3" />
            <span className="text-foreground font-medium">{displayName}</span>
          </nav>

          {/* Category Header */}
          <div className="mb-8">
            <Badge variant="secondary" className="mb-4">
              {cat.source || "fmhy"}
            </Badge>
            <h1 className="text-3xl font-bold tracking-tight sm:text-4xl">
              {cat.icon || "📦"} {displayName}
            </h1>
            {cat.description ? (
              <p className="mt-2 text-muted-foreground">{cat.description}</p>
            ) : null}
            <p className="mt-1 text-sm text-muted-foreground">
              {resources.length} free resources in this category
            </p>
          </div>

          {/* SEO H2 */}
          {h2Content?.about ? (
            <div className="mb-10">
              <h2 className="text-2xl font-bold mb-4">
                About {displayName} Resources
              </h2>
              <p className="text-muted-foreground leading-relaxed">
                {h2Content.about}
              </p>
            </div>
          ) : null}

          {/* Resource List */}
          {resources.length > 0 ? (
            <ResourcesClient
              resources={resources}
              category={{
                id: cat.id,
                name: displayName,
                description: cat.description || "",
                icon: cat.icon || "📦",
                count: resources.length,
              }}
            />
          ) : (
            <div className="py-12 text-center text-muted-foreground">
              <p>No resources found in this category.</p>
              <Link href="/directory" className="text-primary hover:underline mt-2 inline-block">
                Browse all categories
              </Link>
            </div>
          )}

          {/* 2026-12-21：alternatives / compare 入口（内链修复，见上方注释） */}
          {finalComparisonLinks.length > 0 ? (
            <div className="mt-16 pt-8 border-t">
              <h2 className="text-2xl font-bold mb-2">
                {displayName} Alternatives &amp; Comparisons
              </h2>
              <p className="text-sm text-muted-foreground mb-6">
                Free alternatives for the most popular {displayName.toLowerCase()} tools,
                with side-by-side comparisons.
              </p>
              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3">
                {finalComparisonLinks.map((r) => (
                  <Link
                    key={r.slug}
                    href={`/directory/alternatives/${r.slug}`}
                    className="block rounded-lg border p-3 hover:border-primary hover:shadow-sm transition-colors"
                  >
                    <div className="font-medium text-sm">{r.name} Alternatives</div>
                    <div className="text-xs text-muted-foreground mt-0.5">
                      Compare free options
                    </div>
                  </Link>
                ))}
              </div>
              <Link
                href="/directory/alternatives"
                className="inline-block mt-4 text-sm text-primary hover:underline"
              >
                Browse all alternatives →
              </Link>
            </div>
          ) : null}

          {/* FAQ */}
          {h2Content?.faq && h2Content.faq.length > 0 ? (
            <div className="mt-16 pt-8 border-t">
              <h2 className="text-2xl font-bold mb-6">
                FAQ: {displayName} Resources
              </h2>
              <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
                {h2Content.faq.map((item: { question: string; answer: string }, i: number) => (
                  <div key={i}>
                    <h3 className="font-semibold mb-2">{item.question}</h3>
                    <p className="text-sm text-muted-foreground">{item.answer}</p>
                  </div>
                ))}
              </div>
            </div>
          ) : null}

          {/* Related Categories */}
          {h2Content?.related && h2Content.related.length > 0 ? (
            <div className="mt-16 pt-8 border-t">
              <h2 className="text-2xl font-bold mb-6">Related Categories</h2>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-4">
                {h2Content.related.map((relId: string) => {
                  const relCat = categories.find((c) => c.id === relId);
                  return relCat ? (
                    <Link
                      key={relId}
                      href={`/directory/${relId}`}
                      className="block rounded-lg border p-4 hover:border-primary hover:shadow-sm transition-colors"
                    >
                      <div className="font-semibold">
                        {relCat.icon || "📦"} {relCat.name || formatCategoryName(relCat.id)}
                      </div>
                      <div className="text-sm text-muted-foreground mt-1">
                        {relCat.count || 0} resources
                      </div>
                    </Link>
                  ) : null;
                })}
              </div>
            </div>
          ) : null}
        </div>
      </section>
    </>
  );
}
