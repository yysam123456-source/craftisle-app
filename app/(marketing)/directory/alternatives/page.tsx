import type { Metadata } from "next";
import Link from "next/link";
import { getCombinedMap, toSlug, type AlternativeEntry } from "@/lib/alternatives";

const BASE_URL = "https://craftisle.com";

/**
 * /directory/alternatives —— 付费软件开源替代品的枢纽页（2026-12-27 新建）
 *
 * 为什么要有这一页：
 *   compare 的 718 个「付费工具 × 单个替代品」组合页已全部 308 收敛到
 *   /directory/alternatives/{paidTool}（每个付费工具 1 页 + 一张横向对比表，
 *   OpenAlternative 模型）。收敛后 alternatives 这一簇有 148 个页面，
 *   但此前没有入口页 —— 只能靠 sitemap 被发现，站内 0 入链。
 *   这一页就是那 148 个页面的父节点，同时给 /directory 与 /tools 提供回链。
 */
export const metadata: Metadata = {
  title: "Free & Open Source Alternatives to Paid Software",
  description:
    "Browse free and open-source alternatives to 148 paid tools — Photoshop, Figma, Notion, Slack, Airtable and more. Each page compares every alternative side by side on license, GitHub stars, self-hosting and free tier.",
  alternates: { canonical: "/directory/alternatives" },
  openGraph: {
    title: "Free & Open Source Alternatives to Paid Software",
    description:
      "Side-by-side comparisons of free and open-source alternatives to 148 popular paid tools.",
    url: `${BASE_URL}/directory/alternatives`,
    type: "website",
    images: ["https://craftisle.com/og-image.png"],
  },
};

export default function AlternativesHubPage() {
  const map = getCombinedMap();
  const entries = (Object.entries(map) as [string, AlternativeEntry][]).sort((a, b) =>
    a[0].localeCompare(b[0], "en", { sensitivity: "base" })
  );

  // 按首字母分组（A–Z）。数字开头的归到 "#"。
  const groups = new Map<string, [string, AlternativeEntry][]>();
  for (const item of entries) {
    const first = item[0][0]?.toUpperCase() ?? "#";
    const key = /[A-Z]/.test(first) ? first : "#";
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key)!.push(item);
  }
  const letters = Array.from(groups.keys()).sort((a, b) => {
    if (a === "#") return 1;
    if (b === "#") return -1;
    return a.localeCompare(b);
  });

  const totalAlternatives = entries.reduce((sum, [, e]) => sum + (e.alternatives?.length ?? 0), 0);

  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "CollectionPage",
    name: "Free & Open Source Alternatives to Paid Software",
    description: `Comparisons of free and open-source alternatives to ${entries.length} paid tools.`,
    url: `${BASE_URL}/directory/alternatives`,
    mainEntity: {
      "@type": "ItemList",
      numberOfItems: entries.length,
      itemListElement: entries.slice(0, 100).map(([name], i) => ({
        "@type": "ListItem",
        position: i + 1,
        name: `Free ${name} Alternatives`,
        url: `${BASE_URL}/directory/alternatives/${toSlug(name)}`,
      })),
    },
  };

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />

      <main className="container mx-auto px-4 sm:px-6 lg:px-8 py-12">
        <nav className="text-sm text-muted-foreground mb-6">
          <Link href="/directory" className="hover:text-foreground">
            Directory
          </Link>
          <span className="mx-2">/</span>
          <span>Alternatives</span>
        </nav>

        <h1 className="text-3xl font-bold tracking-tight sm:text-4xl lg:text-5xl mb-4">
          Free &amp; Open Source Alternatives to Paid Software
        </h1>
        <p className="text-lg text-muted-foreground max-w-3xl mb-3">
          {entries.length} paid tools, {totalAlternatives} free and open-source alternatives
          compared side by side — license, GitHub stars, self-hosting support and free tier.
          No sign-up, no affiliate links.
        </p>
        <p className="text-sm text-muted-foreground max-w-3xl mb-10">
          每个页面用一张表横向对比该付费工具的全部替代品，价格与授权方式逐项列出。
          想按功能而不是按品牌找工具？
          <Link href="/tools" className="text-primary hover:underline ml-1">
            浏览 {""}
            600+ 个在线工具 →
          </Link>
        </p>

        {/* 字母跳转 */}
        <div className="flex flex-wrap gap-1.5 mb-10">
          {letters.map((l) => (
            <a
              key={l}
              href={`#letter-${l}`}
              className="rounded border bg-card px-2.5 py-1 text-xs font-medium hover:border-primary hover:text-primary transition-colors"
            >
              {l}
            </a>
          ))}
        </div>

        <div className="space-y-10">
          {letters.map((letter) => {
            const items = groups.get(letter)!;
            return (
              <section key={letter} id={`letter-${letter}`} className="scroll-mt-24">
                <h2 className="text-xl font-bold mb-4 flex items-center gap-3">
                  <span className="inline-flex h-8 w-8 items-center justify-center rounded-lg bg-primary/10 text-primary text-sm font-bold">
                    {letter}
                  </span>
                  <span className="text-sm font-normal text-muted-foreground">
                    {items.length} tools
                  </span>
                </h2>
                <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                  {items.map(([name, entry]) => (
                    <Link
                      key={name}
                      href={`/directory/alternatives/${toSlug(name)}`}
                      className="rounded-lg border bg-card p-4 hover:shadow-md transition-all hover:border-primary/30"
                    >
                      <p className="font-medium text-sm">Free {name} Alternatives</p>
                      <p className="text-xs text-muted-foreground mt-1">
                        {entry.alternatives?.length ?? 0} options
                        {entry.category ? ` · ${entry.category}` : ""}
                      </p>
                    </Link>
                  ))}
                </div>
              </section>
            );
          })}
        </div>

        <div className="mt-14 border-t pt-8 text-sm text-muted-foreground">
          <p>
            数据来源：本站人工整理的开源替代品清单，GitHub Stars 每日同步。
            发现错误或有想补充的替代品？
            <Link href="/contact" className="text-primary hover:underline ml-1">
              告诉我们
            </Link>
            。
          </p>
        </div>
      </main>
    </>
  );
}
