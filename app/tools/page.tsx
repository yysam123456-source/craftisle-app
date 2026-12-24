import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import Link from "next/link";
import { Wrench } from "lucide-react";
import { ToolsClient } from "@/components/tools-client";
import { toolMeta, CATEGORIES } from "@/lib/tools";
import { imageToolIds } from "@/lib/image-tools";
import { constructMetadata } from "@/lib/utils";
import { AdSlot } from "@/components/ads/AdSlot";
import type { Metadata } from "next";
import { getResolvedMetaAsync } from "@/lib/seo/page-meta";
import { CATEGORY_LANDING_SLUGS, LANDING_PAGES } from "@/lib/seo/landing-pages";
import { CONVERT_PAIRS } from "@/lib/convert/pairs";
import { STANDALONE_TOOL_PATHS } from "@/lib/tool-seo";
import { UniversalDrop } from "@/components/tools/UniversalDrop";
import { buildInputTypeIndex } from "@/lib/tool-input-index";
import { INPUT_TYPES } from "@/lib/tool-input-types";
import { buildSlimTools, buildToolTitles } from "@/lib/tool-slim";

// 🔴 DEBT-25：原先是 `export const metadata = constructMetadata({ title: PAGE_META["/tools"].title })`。
// 那是**构建期常量** —— build 时就把值烤进静态 HTML，运行时 DB 覆盖层写了也不会变。
// 同时 PAGE_META 是同步 Proxy，冷缓存下 getOverride恒返回 undefined（静默回退静态值）。
// 两条叠加 ⇒ /tools 的覆盖层**从来就没生效过**。改成 generateMetadata + async 解析。
// revalidate = 7200：进入 ISR，写 DB 后最多 2 小时生效（与工具页覆盖层口径一致）。
export const revalidate = 86400;

export async function generateMetadata(): Promise<Metadata> {
  const m = await getResolvedMetaAsync("/tools");
  return constructMetadata({
    title: m?.title,
    description: m?.description,
    path: "/tools",
  });
}

export default async function ToolsPage() {
  // 🔴 2026-12-21（Vercel 回源降耗）：本页原先签名里带 `searchParams`，
  //    Next 因此把整条 `/tools` 路由判定为动态渲染，响应头退化为
  //    `Cache-Control: private, no-cache, no-store` —— 每次访问都从源站
  //    完整重算并下发 75 KB，把 Vercel 的 Fast Origin Transfer 打满。
  //    现改为：服务端不读 searchParams（页面回到 ISR/静态可缓存），
  //    `?category=` 的初始筛选交给 ToolsClient 在挂载后从 location 读取。

  // All tool keys from toolMeta + image tools
  //
  // 🔴 2026-12-17（v2 收口）：列表里**不展示**已升为顶层独立页的工具
  //    （lib/tool-seo.ts 的 STANDALONE_TOOL_PATHS，即 free-ai-api-finder →
  //    /api-finder）。用户口径是「不要挂在 tool 里」：卡片还出现在 /tools 列表
  //    就等于它仍然是工具库的一员，只是点进去被 308 送到别处。
  //
  //    只过滤「列表型入口」，**不动 toolMeta**：
  //      · /tools/free-ai-api-finder 的 308 由 next.config.js 处理；
  //      · 其它工具页的 relatedTools 内链仍指 /tools/<id>（会被 308 带走）；
  //      · audit:related 的 190 基线与 audit:pages 的 loader/meta 对齐都依赖该条目。
  //    列表口径（卡片、`All (N)`、`N+ free online tools`、ItemList.numberOfItems）
  //    全部从 toolDirs 派生 ⇒ 这里过滤一次即可全部对齐。
  const hiddenFromToolList = new Set(Object.keys(STANDALONE_TOOL_PATHS));
  const toolDirs = [
    ...Object.keys(toolMeta).filter((id) => !hiddenFromToolList.has(id)),
    ...imageToolIds.filter(
      (id) => !hiddenFromToolList.has(id) && !Object.keys(toolMeta).includes(id),
    ),
  ];

  const baseUrl = "https://craftisle.com";

  // JSON-LD: CollectionPage + ItemList (top 20 tools)
  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "CollectionPage",
    name: "Free Online Tools — Craftisle",
    description: "60+ free online tools for developers and creators",
    url: `${baseUrl}/tools`,
    isPartOf: {
      "@type": "WebSite",
      name: "Craftisle",
      url: baseUrl,
    },
  };

  const itemListJsonLd = {
    "@context": "https://schema.org",
    "@type": "ItemList",
    numberOfItems: toolDirs.length,
    itemListElement: toolDirs.slice(0, 20).map((toolId, index) => {
      const meta = toolMeta[toolId];
      return {
        "@type": "ListItem",
        position: index + 1,
        name: meta?.title || toolId,
        description: meta?.desc || "Free online tool",
        url: `${baseUrl}/tools/${toolId}`,
      };
    }),
  };

  return (
    <>
      {/* 分类浏览页入口（Featured/Popular/All 三层组织，对齐 JellyKit 分类页） */}
      <section className="border-b bg-muted/20 py-6">
        <div className="container mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex flex-wrap items-center gap-2">
            <span className="mr-1 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
              Categories:
            </span>
            {Object.entries(CATEGORIES).map(([key, label]) => (
              <Link
                key={key}
                href={`/categories/${key}`}
                className="rounded-full border px-3 py-1 text-xs font-medium text-muted-foreground transition hover:border-primary hover:text-primary"
              >
                {label}
              </Link>
            ))}
          </div>
        </div>
      </section>

      {/* 🔒 Universal Drop —— 从目录页也能用「拖文件找工具」任务流 */}
      <section className="border-b bg-gradient-to-b from-blue-50/40 to-white py-8 dark:from-blue-950/20 dark:to-background">
        <div className="container mx-auto px-4 sm:px-6 lg:px-8">
          <div className="mx-auto mb-4 text-center">
            <h2 className="text-lg font-semibold">Have a file? Drop it — we&apos;ll find the right tool</h2>
            <p className="mt-1 text-sm text-muted-foreground">
              Files stay in your browser. You&apos;ll land in a tool with the file already loaded.
            </p>
          </div>
          <UniversalDrop toolTitles={buildToolTitles(toolDirs)} inputTypeIndex={buildInputTypeIndex(toolDirs)} />
        </div>
      </section>

      {/* JSON-LD Structured Data */}
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(itemListJsonLd) }}
      />
      <ToolsClient
        toolDirs={toolDirs}
        slimTools={buildSlimTools(toolDirs)}
      />

      {/* 分类聚合页入口：/l/ 落地页此前在站内零入链（孤儿页），
          此处从高权重的工具索引页给出上下文相关的分类入口，传递权重并加速发现 */}
      <section className="py-10">
        <div className="container mx-auto px-4 sm:px-6 lg:px-8">
          <h2 className="text-xl font-semibold">Browse tools by category</h2>
          <ul className="mt-4 flex flex-wrap gap-x-5 gap-y-2">
            {CATEGORY_LANDING_SLUGS.map((slug) => (
              <li key={slug}>
                <Link
                  href={`/l/${slug}`}
                  className="text-primary underline underline-offset-2 hover:no-underline"
                >
                  {LANDING_PAGES[slug].h1}
                </Link>
              </li>
            ))}
          </ul>
        </div>
      </section>

      {/* 格式对转页入口：/c/<from>-to-<to>
          这批页面向「png to jpg」这类低竞争长尾，不挂在 /tools 索引下会成孤儿页。
          从高权重的工具索引页给出入口，传递权重并加速收录。 */}
      <section className="py-8">
        <div className="container mx-auto px-4 sm:px-6 lg:px-8">
          <h2 className="text-xl font-semibold">Convert between image formats</h2>
          <p className="text-sm text-muted-foreground mt-1">
            Every converter runs in your browser — files are never uploaded.
          </p>
          <ul className="mt-4 flex flex-wrap gap-x-5 gap-y-2">
            {CONVERT_PAIRS.map((p) => (
              <li key={p.slug}>
                <Link
                  href={`/c/${p.slug}`}
                  className="text-primary underline underline-offset-2 hover:no-underline"
                >
                  {p.phrase} Converter
                </Link>
              </li>
            ))}
          </ul>
        </div>
      </section>

      {/* 输入类型入口：/tools/input/<type>
          「我有这种文件，能拿它做什么」是拖拽推荐和 ⌘K 面板之后的下一步，
          此前站内没有可点的落点（/tools 不读 searchParams 以保 ISR）。 */}
      <section className="py-8">
        <div className="container mx-auto px-4 sm:px-6 lg:px-8">
          <h2 className="text-xl font-semibold">Have a particular kind of file?</h2>
          <p className="mt-1 text-sm text-muted-foreground">
            Every tool that takes that input, grouped by category.
          </p>
          <ul className="mt-4 flex flex-wrap gap-x-5 gap-y-2">
            {INPUT_TYPES.map((type) => (
              <li key={type}>
                <Link
                  href={`/tools/input/${type.toLowerCase()}`}
                  className="text-primary underline underline-offset-2 hover:no-underline"
                >
                  {type} tools
                </Link>
              </li>
            ))}
          </ul>
        </div>
      </section>

      {/* AdSense inline ad — controlled by centralized config via AdSlot component */}
      <section className="py-8">
        <div className="container mx-auto px-4 sm:px-6 lg:px-8 flex justify-center">
          <AdSlot slotId="tools-bottom" size="leaderboard" label="Tools Page Bottom" />
        </div>
      </section>
    </>
  );
}
