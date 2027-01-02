import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ExternalLink } from "lucide-react";
import { Breadcrumbs } from "@/components/nav/Breadcrumbs";
import { buildBreadcrumbJsonLd, visibleCrumbs, type Crumb } from "@/lib/breadcrumb-schema";

import { getAllCategories, getResourcesByCategory, type Resource } from "@/lib/fmhy-data";
import { constructMetadata } from "@/lib/utils";
import { getApiCategoryIndexInfo } from "@/lib/api-finder-index";

/**
 * /api-finder/category/[slug] —— Public APIs 的 51 个分类表格页（2026-12-27 新建）
 *
 * 为什么做分类页而不是给 1,544 条各做一个详情页：
 *   这批数据的 description 中位长度只有 42 个字符（"Resource to help get pets adopted"
 *   这种），auth / https / cors 只是三个布尔或短枚举。单条撑不起一个页面 ——
 *   硬拆就是刚刚砍掉的 1,416 个资源页那种「上游一句话 + 模板」的形态，
 *   属于 Google 规模化内容政策里的「爬取 feed 生成大量网页」。
 *
 *   但**把同一分类的全部 API 排进一张表**是另一回事：一张表能横向回答
 *   「哪些天气 API 免认证还支持 CORS」，这是真实的使用场景，也是上游原始
 *   README 做不到的（它按分类罗列，但没做成可筛选的对比表）。
 *   所以：51 个高密度表格页，不生成 1,544 个薄页。
 */

const BASE_URL = "https://craftisle.com";

interface PageProps {
  params: Promise<{ slug: string }>;
}

function getAllApiCategories(): Array<{ slug: string; name: string }> {
  return (getAllCategories("public-apis") ?? [])
    .filter((c) => typeof c.slug === "string" && c.slug.startsWith("pa-"))
    .map((c) => ({ slug: c.slug as string, name: c.name }));
}

function getCategoryMeta(slug: string) {
  return getAllApiCategories().find((c) => c.slug === slug) ?? null;
}

/** 把一个分类下的 API 按「认证方式」分组，用于表格前的概览统计 */
function summarize(items: Resource[]) {
  const noAuth = items.filter((r) => !r.auth || /^\s*(no|none)\s*$/i.test(String(r.auth))).length;
  const https = items.filter((r) => r.https).length;
  const cors = items.filter((r) => r.cors).length;
  return { noAuth, https, cors, total: items.length };
}

export function generateStaticParams(): { slug: string }[] {
  return getAllApiCategories().map((c) => ({ slug: c.slug }));
}

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { slug } = await params;
  const cat = getCategoryMeta(slug);
  if (!cat) return {};

  const items = getResourcesByCategory(slug);
  const { noAuth } = summarize(items);
  const title = `Free ${cat.name} APIs — ${items.length} Public APIs`;
  const description = `${items.length} free ${cat.name.toLowerCase()} APIs with auth type, HTTPS and CORS support listed side by side. ${noAuth} need no API key. Sorted in one table, no sign-up.`;

  const meta = constructMetadata({
    title,
    description,
    canonical: `${BASE_URL}/api-finder/category/${slug}`,
  });
  // B7：G2（provider < 5 或描述合计 < 120 词）标 noindex,follow —— 页面仍可访问、仍传递内链权重，
  // 但不进索引也不进 sitemap；判定逻辑单一事实源在 lib/api-finder-index.ts。
  const info = getApiCategoryIndexInfo(slug);
  if (info && !info.indexable) {
    return { ...meta, robots: { index: false, follow: true } };
  }
  return meta;
}

export default async function ApiCategoryPage({ params }: PageProps) {
  const { slug } = await params;
  const cat = getCategoryMeta(slug);
  if (!cat) notFound();

  const items = getResourcesByCategory(slug).sort((a, b) => a.name.localeCompare(b.name, "en"));
  if (items.length === 0) notFound();

  const stats = summarize(items);
  const siblings = getAllApiCategories()
    .filter((c) => c.slug !== slug)
    .map((c) => ({ ...c, count: getResourcesByCategory(c.slug).length }))
    .sort((a, b) => b.count - a.count)
    .slice(0, 12);

  // 面包屑单一事实源（2026-12-29 整改）：此前只写 API Finder > 分类 两级、
  // 且没有 aria-label 与 BreadcrumbList。
  const CRUMBS: Crumb[] = [
    { name: "Home", path: "/" },
    { name: "Tools", path: "/tools" },
    { name: "API Finder", path: "/api-finder" },
    { name: cat.name, path: `/api-finder/category/${slug}` },
  ];
  const breadcrumbJsonLd = buildBreadcrumbJsonLd(CRUMBS);

  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "CollectionPage",
    name: `Free ${cat.name} APIs`,
    description: `${items.length} free public APIs in the ${cat.name} category.`,
    url: `${BASE_URL}/api-finder/category/${slug}`,
    mainEntity: {
      "@type": "ItemList",
      numberOfItems: items.length,
      itemListElement: items.map((r, i) => ({
        "@type": "ListItem",
        position: i + 1,
        name: r.name,
        url: r.url,
      })),
    },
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

      <main className="container mx-auto max-w-6xl px-4 py-10 sm:px-6 lg:px-8">
        <Breadcrumbs items={visibleCrumbs(CRUMBS)} />

        <h1 className="text-3xl font-bold tracking-tight sm:text-4xl mb-3">
          Free {cat.name} APIs
        </h1>
        <p className="max-w-3xl text-muted-foreground mb-6">
          {items.length} free public APIs for {cat.name.toLowerCase()}, listed with the three
          things that actually decide whether you can use one today: does it need an API key,
          does it serve over HTTPS, and will it work from a browser.
        </p>

        <div className="mb-8 grid grid-cols-2 gap-3 sm:grid-cols-4">
          {[
            { label: "Total APIs", value: stats.total },
            { label: "No API key", value: stats.noAuth },
            { label: "HTTPS", value: stats.https },
            { label: "CORS enabled", value: stats.cors },
          ].map((s) => (
            <div key={s.label} className="rounded-lg border bg-card p-3">
              <div className="text-2xl font-bold">{s.value}</div>
              <div className="text-xs text-muted-foreground">{s.label}</div>
            </div>
          ))}
        </div>

        <div className="overflow-x-auto rounded-xl border">
          <table className="w-full border-collapse text-sm">
            <thead className="bg-muted/50">
              <tr>
                <th className="px-3 py-2.5 text-left font-semibold">API</th>
                <th className="px-3 py-2.5 text-left font-semibold">What it does</th>
                <th className="px-3 py-2.5 text-center font-semibold whitespace-nowrap">Auth</th>
                <th className="px-3 py-2.5 text-center font-semibold">HTTPS</th>
                <th className="px-3 py-2.5 text-center font-semibold">CORS</th>
              </tr>
            </thead>
            <tbody>
              {items.map((r) => {
                const authText = String(r.auth ?? "No");
                const noAuth = /^\s*(no|none)\s*$/i.test(authText);
                return (
                  <tr key={r.id} className="border-t hover:bg-muted/30 transition-colors">
                    <td className="px-3 py-2.5 align-top">
                      <a
                        href={r.url}
                        target="_blank"
                        rel="noopener noreferrer nofollow"
                        className="inline-flex items-center gap-1 font-medium text-primary hover:underline"
                      >
                        {r.name}
                        <ExternalLink className="h-3 w-3 shrink-0 opacity-60" />
                      </a>
                    </td>
                    <td className="px-3 py-2.5 align-top text-muted-foreground">
                      {r.description || "—"}
                    </td>
                    <td className="px-3 py-2.5 text-center align-top whitespace-nowrap">
                      {noAuth ? (
                        <span className="rounded bg-green-100 px-1.5 py-0.5 text-xs text-green-800 dark:bg-green-900/30 dark:text-green-300">
                          None
                        </span>
                      ) : (
                        <span className="text-xs text-muted-foreground">
                          {authText.replace(/`/g, "")}
                        </span>
                      )}
                    </td>
                    <td className="px-3 py-2.5 text-center align-top">
                      {r.https ? "✓" : <span className="text-muted-foreground">—</span>}
                    </td>
                    <td className="px-3 py-2.5 text-center align-top">
                      {r.cors ? "✓" : <span className="text-muted-foreground">—</span>}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        {(() => {
          const info = getApiCategoryIndexInfo(slug);
          if (info && info.indexable) return null;
          return (
            <p className="mt-6 text-sm">
              <Link href="/api-finder" className="font-medium text-primary underline underline-offset-2">
                Browse all API categories →
              </Link>
            </p>
          );
        })()}

        <p className="mt-3 text-xs text-muted-foreground">
          数据与{" "}
          <a
            href="https://github.com/public-apis/public-apis"
            target="_blank"
            rel="noopener noreferrer nofollow"
            className="text-primary hover:underline"
          >
            public-apis
          </a>{" "}
          同步，每日更新。链接直连各 API 官方站点，本站不代理请求。
        </p>

        {siblings.length > 0 && (
          <section className="mt-12 border-t pt-8">
            <h2 className="text-xl font-bold mb-4">Other API categories</h2>
            <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
              {siblings.map((c) => (
                <Link
                  key={c.slug}
                  href={`/api-finder/category/${c.slug}`}
                  className="rounded-lg border bg-card p-3 text-sm hover:border-primary/30 hover:shadow-md transition-all"
                >
                  <span className="font-medium">{c.name}</span>
                  <span className="ml-2 text-xs text-muted-foreground">{c.count} APIs</span>
                </Link>
              ))}
            </div>
            <div className="mt-5">
              <Link href="/api-finder" className="text-sm text-primary hover:underline">
                ← All {getAllApiCategories().length} API categories
              </Link>
            </div>
          </section>
        )}
      </main>
    </>
  );
}
