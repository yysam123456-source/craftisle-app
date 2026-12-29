/**
 * /api-finder — Free AI API Finder 的顶层独立路由（2026-12-17，v2）。
 *
 * 为什么独立成页而不是继续挂在 /tools/free-ai-api-finder：
 *   1. 产品要求「上方导航栏单独一项」，不挂在 tool 路由下；
 *   2. ToolDetailLayout 会给所有走模板的工具硬拼一句
 *      「Free online tool, no registration required, 100% client-side processing —
 *       your files never leave your device.」+「Drop / choose file or paste Ctrl+V」
 *      信任条 —— 对「目录页」是**事实错误**（本工具不处理文件、也不托管服务）；
 *   3. 放在 (marketing) 路由组下 ⇒ 自动获得 NavBar + NavMobile + SiteFooter，
 *      且**不会**继承 app/tools/layout.tsx 的 ToolsSidebar 与工具面包屑。
 *
 * 旧 URL 由 next.config.js 的 redirects() 308 收口（`permanent: true` ⇒ 308，
 * Next.js 的 redirects() 不支持输出 301，308 与 301 在搜索语义上等价）。
 *
 * ⚠️ 本文件是 server component，**不要**加 "use client" —— 交互区由
 *    <FreeAiApiFinderTool/>（client）与 <FreeAiApiFinderStaticIndex/>（server，
 *    把 89 个 provider 名写进 HTML）分别负责。
 * ⚠️ app/sitemap.ts 的 STANDALONE_TOOL_PATHS 与本页 PATH 必须同源（都读 lib/tool-seo.ts）。
 */
import type { Metadata } from "next";
import Link from "next/link";
import { ToolIcon } from "@/components/tools/ToolIcon";
import { Breadcrumbs } from "@/components/nav/Breadcrumbs";
import { visibleCrumbs, type Crumb } from "@/lib/breadcrumb-schema";

import { toolMeta } from "@/lib/tools";
import { constructMetadata } from "@/lib/utils";
import { CONTENT_ROUTES } from "@/lib/content-seo/config";
import {
  STANDALONE_TOOL_PATHS,
  buildAppJsonLd,
  standaloneToolUrl,
} from "@/lib/tool-seo";
import { Badge } from "@/components/ui/badge";
import FreeAiApiFinderTool from "@/components/tools/FreeAiApiFinderTool";
import FreeAiApiFinderRecentChanges from "@/components/tools/FreeAiApiFinderRecentChanges";
import FreeAiApiFinderStaticIndex from "@/components/tools/FreeAiApiFinderStaticIndex";
import { getAllCategories, getResourcesByCategory } from "@/lib/fmhy-data";
import ToolDetailSections from "@/components/tools/ToolDetailSections";
import { relatedToolCards } from "@/lib/tool-slim";

const TOOL_ID = "free-ai-api-finder";
/** 站内路径，来自 lib/tool-seo.ts 的单一事实源（= "/api-finder"）。 */
const PATH = STANDALONE_TOOL_PATHS[TOOL_ID];
const meta = toolMeta[TOOL_ID];
/** zh-CN 试点页的绝对 URL；en 自指由 canonical 承担，不放进 languages。 */
const ZH_CN_URL = `https://craftisle.com${CONTENT_ROUTES.translated("zh-CN")}`;

export const metadata: Metadata = constructMetadata({
  title: meta.seoTitle || meta.title,
  description: meta.seoDesc || meta.desc,
  keywords: meta.seoKeywords,
  // canonical 必须显式传：constructMetadata 里 alternates 只在传入 canonical 时才有值，
  // 不传既没有 canonical 标签，openGraph.url 还会回退到站点根。
  // 也不能用 toolUrl() —— 那可是被 308 走的旧 URL。
  canonical: standaloneToolUrl(TOOL_ID),
  // T5：英文页回指 zh-CN 试点；除 alternates.languages 外其余 metadata 字段保持不变。
  languages: { en: standaloneToolUrl(TOOL_ID), "zh-CN": ZH_CN_URL },
});

export default function ApiFinderPage() {
  // 面包屑单一事实源：可见面包屑与 BreadcrumbList 都从 CRUMBS 生成，
  // 结构永远是 Home / Tools / API Finder（与全站工具族同一链路，
  // 见 components/nav/Breadcrumbs.tsx 的层级约定）。2026-12-29 整改
  // —— 此前本页手写 nav（ChevronRight 分隔、只有 2 级），与统一组件不同源。
  const CRUMBS: Crumb[] = [
    { name: "Home", path: "/" },
    { name: "Tools", path: "/tools" },
    { name: "API Finder", path: PATH },
  ];

  const jsonLd = buildAppJsonLd({
    url: standaloneToolUrl(TOOL_ID),
    meta,
    breadcrumb: CRUMBS,
  });

  return (
    <div className="mx-auto max-w-5xl space-y-10 px-4 py-8">
      {/* JSON-LD 只输出这一处（本页不走 ToolDetailLayout，故不会出现双份 FAQPage） */}
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />

      <Breadcrumbs items={visibleCrumbs(CRUMBS)} />

      <header className="space-y-3">
        <div className="flex flex-wrap items-center gap-2">
          <ToolIcon toolId="free-ai-api-finder" category={meta.category} size="md" />
          <h1 className="text-2xl font-bold">{meta.title}</h1>
          {meta.badge ? (
            <Badge variant="secondary" className="text-xs">
              {meta.badge}
            </Badge>
          ) : null}
        </div>

        {/* Quick Answer（GEO 区块）—— 取代 ToolDetailLayout 的同位区块：
            它给所有工具硬拼「your files never leave your device」，对目录页是错的。 */}
        <div className="rounded-r-lg border-l-4 border-primary/40 bg-muted/40 p-4">
          <h2 className="mb-1 text-base font-semibold">
            What is {meta.title}? (Quick Answer)
          </h2>
          <p className="text-sm leading-relaxed text-muted-foreground">
            A filterable directory of free-tier AI API providers and their published
            models. Filter by card / phone / account requirements, OpenAI or Anthropic
            compatibility, model type, vision support and context window, then copy a
            starter snippet. Free, no sign-up, runs entirely in your browser — this is an
            index, not a service provider.
          </p>
        </div>

        <p className="max-w-2xl text-muted-foreground">{meta.desc}</p>
        <p className="text-sm text-muted-foreground">By Craftisle Team</p>
      </header>

      {/* 交互区：直接 import（client 组件，SSR 出壳 + 首帧 Skeleton）。
          Recent changes 是 server 组件，通过 children 插到 SnapshotBar 与筛选条之间：
          折叠条内容直接进 SSR HTML，同时不把 intel 数据带进客户端组件体。 */}
      <FreeAiApiFinderTool>
        <FreeAiApiFinderRecentChanges />
      </FreeAiApiFinderTool>

      {/* SSR 名录块：89 个 provider 名进 HTML（server 组件，勿加 "use client"） */}
      <FreeAiApiFinderStaticIndex />

      {/* ★ 2026-12-27：Public APIs 的 51 个分类入口。
          这批数据（1,544 条）此前只能通过 /directory 的搜索面板看到，
          没有任何稳定 URL，搜索引擎完全看不到 —— 等于把一整块内容锁在 JSON 里。
          现在每个分类一页表格（认证方式 / HTTPS / CORS 三项横向对比），
          本区块是那 51 页的唯一站内入口，缺了它那些页面就是孤儿页。
          server 组件，直接读数据；分类与条数在构建期算好。 */}
      <section className="space-y-3">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h2 className="text-lg font-bold">Public APIs by category</h2>
          <p className="text-xs text-muted-foreground">
            1,544 free APIs across 51 categories · auth, HTTPS and CORS in one table
          </p>
        </div>
        <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
          {(getAllCategories("public-apis") ?? [])
            .filter((c) => typeof c.slug === "string" && c.slug.startsWith("pa-"))
            .map((c) => ({
              slug: c.slug as string,
              name: c.name,
              count: getResourcesByCategory(c.slug as string).length,
            }))
            .sort((a, b) => b.count - a.count)
            .map((c) => (
              <Link
                key={c.slug}
                href={`/api-finder/category/${c.slug}`}
                className="flex items-center justify-between rounded-lg border bg-card px-3 py-2 text-sm hover:border-primary/30 hover:shadow-sm transition-all"
              >
                <span className="font-medium">{c.name}</span>
                <span className="text-xs text-muted-foreground">{c.count}</span>
              </Link>
            ))}
        </div>
      </section>

      {/* 正文：description / howToUse / useCases / FAQ / relatedTools —— 复用，勿复制文案 */}
      <ToolDetailSections toolId={TOOL_ID} meta={meta} related={relatedToolCards(TOOL_ID)} />

      {/*
        内容层 Deep-dive 区块（T3）：只新增可见内链。
        🔴 这里的 metadata / canonical / JSON-LD 一个字都不动 —— 上方 export const metadata
        与 const jsonLd 必须与改动前逐字节相同（audit:schema 与 T3 验收点）。
      */}
      <section className="rounded-xl border bg-muted/30 p-6">
        {/* 用段落而不是 h2：/api-finder 的 H1/H2/H3 结构属于已上线基线，不得增减标题。 */}
        <p className="mb-2 text-lg font-semibold">Deep-dive guides</p>
        <p className="mb-4 text-sm text-muted-foreground">
          Long-form selection guides built from the same published provider and model data as this directory.
        </p>
        <ul className="space-y-2 text-sm">
          <li>
            <Link href={CONTENT_ROUTES.guide("gemini-vs-chatgpt-free-api")} className="text-primary hover:underline">
              Gemini vs ChatGPT for Free API Projects: A Practical Selection Guide
            </Link>
          </li>
          <li>
            <Link href={CONTENT_ROUTES.guide("openai-vs-anthropic-compatible-apis")} className="text-primary hover:underline">
              OpenAI-Compatible vs Anthropic-Compatible Free APIs: A Selection Guide
            </Link>
          </li>
          <li>
            <Link href={CONTENT_ROUTES.providerHub} className="text-primary hover:underline">
              Provider deep dives (editorial-reviewed entries only)
            </Link>
          </li>
        </ul>
      </section>
    </div>
  );
}
