import { hasContentPage } from "@/lib/fmhy-data";
import { clipTitleSubject } from "@/lib/seo/title";
import { notFound } from "next/navigation";
import Link from "next/link";
import type { Metadata } from "next";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  GlassCard,
  GlassCardContent,
  GlassCardHeader,
  GlassCardTitle,
  GlassCardDescription
} from "@/components/ui/glass-card";
import { ExternalLink, ArrowLeft, CheckCircle2, XCircle, HelpCircle, Star, ArrowRight, Download, Users, DollarSign, Shield, Globe } from "lucide-react";
import {
  getAlternativeBySlug,
  getAllAlternativeSlugs,
  toSlug,
  AlternativeEntry,
  AlternativeTool,
} from "@/lib/alternatives";
import { constructMetadata } from "@/lib/utils";
import { buildBreadcrumbJsonLd, directoryCrumbs } from "@/lib/breadcrumb-schema";

const baseUrl = "https://craftisle.com";

/**
 * 取该付费工具的首要 SEO 关键词（用于前置进标题/描述/H1）。
 * 优先用数据里的 seoKeywords[0]（已含真实搜索词，如 "google workspace alternative"）；
 * 缺失时按 paidTool 派生 "x alternative"，保证任何条目都能拿到一个精确匹配短语。
 */
function getPrimaryKw(entry: AlternativeEntry): string {
  return entry.seoKeywords?.[0] || `${entry.paidTool.toLowerCase()} alternative`;
}

/**
 * 自然 H1 生成（2026-11-27，AdSense 过审）。
 *
 * 背景：原先 H1 默认是 `${paidTool} Alternatives — ${primaryKw}`，
 * 而 primaryKw 就是 seoKeywords[0]（如 "logseq alternative"），于是 140/148 页的
 * H1 形如 "Logseq Alternatives — logseq alternative" —— 同一个词在标题里出现两次，
 * 且后半段是全小写关键词，既像机器拼接，也像关键词堆砌。
 * AdSense 判「低价值内容」时，页面标题是最先被看的地方。
 *
 * 现在的优先级：
 *   1. entry.h1Override（手写/overlay 覆盖，最自然）；
 *   2. 按 category 归并出的语义组 + 该页替代方案实际的免费/开源构成，
 *      生成一句正常人会写的标题（例如 "Free Logseq Alternatives for Note-Taking and Productivity"）。
 *
 * 注意：**只改 H1**。SEO <title> 与 meta description 仍用 primaryKw ——
 * 关键词要出现在 title 里是必要的，那是搜索结果展示位，不是正文标题。
 */
const CATEGORY_HINTS: { match: RegExp; noun: string }[] = [
  { match: /music production|audio/i, noun: "Audio Production" },
  { match: /design|graphic|layout|page design/i, noun: "Design" },
  { match: /productivity|office|writing|note taking|knowledge base/i, noun: "Productivity" },
  { match: /security|privacy|password|vpn/i, noun: "Security" },
  { match: /entertainment|streaming|music/i, noun: "Entertainment" },
  { match: /project management|collaboration/i, noun: "Project Management" },
  { match: /3d|cad|modeling|animation/i, noun: "3D and Animation" },
  { match: /photo|image/i, noun: "Image Editing" },
  { match: /development|devops|git hosting|cloud/i, noun: "Development" },
  { match: /ai tools/i, noun: "AI" },
  { match: /communication|email/i, noun: "Communication" },
  { match: /data recovery/i, noun: "Data Recovery" },
  { match: /website builder|e-commerce|cms|publishing/i, noun: "Web and Publishing" },
  { match: /video/i, noun: "Video" },
  { match: /remote desktop|virtualization|system util/i, noun: "System Utilities" },
  { match: /crm|sales|marketing|seo|analytics/i, noun: "Business and Marketing" },
  { match: /language learning|education|health/i, noun: "Learning" },
  { match: /database|data|scientific|erp|accounting|hr/i, noun: "Business Software" },
  { match: /social|networking/i, noun: "Social" },
  { match: /file compression|download/i, noun: "File Tools" },
  { match: /diagramming|automation/i, noun: "Planning" },
  { match: /screen recording|pdf/i, noun: "Documents" },
  { match: /genealogy|cloud storage/i, noun: "Storage and Records" },
];

function getCategoryNoun(entry: AlternativeEntry): string {
  for (const h of CATEGORY_HINTS) {
    if (h.match.test(entry.category || "")) return h.noun;
  }
  return "Everyday Work";
}

function buildNaturalH1(entry: AlternativeEntry): string {
  const noun = getCategoryNoun(entry);
  const alts = entry.alternatives || [];
  const freeCount = alts.filter(
    (a) => a.isFree || a.isOpenSource || /free/i.test(a.pricing || "")
  ).length;
  const openSource = alts.some((a) => a.isOpenSource);

  // 全部免费且有开源项 ⇒ 最强的卖点，说清楚
  if (openSource && freeCount === alts.length && alts.length > 0) {
    return `Free and Open-Source ${entry.paidTool} Alternatives for ${noun}`;
  }
  if (freeCount === alts.length && alts.length > 0) {
    return `Free ${entry.paidTool} Alternatives for ${noun}`;
  }
  if (openSource) {
    return `${entry.paidTool} Alternatives — Free and Open-Source Options for ${noun}`;
  }
  return `${entry.paidTool} Alternatives — Free Options for ${noun}`;
}

export const revalidate = 86400; // ISR: 24小时重新生成

export async function generateStaticParams() {
  // 静态导出必须与 sitemap 完全一致：sitemap 收录 getAllAlternativeSlugs() 全量（约 147 个），
  // 此前这里只预生成前 10 个，导致其余 137 个在 Cloudflare Pages 上返回 404
  // （sitemap 里挂着 404 是 AdSense 审核的硬伤）。页面产物 5 个文件/页，增量完全在 2 万上限内。
  return getAllAlternativeSlugs().map((slug) => ({ tool: slug }));
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ tool: string }>;
}): Promise<Metadata> {
  const { tool } = await params;
  const entry = getAlternativeBySlug(tool);
  if (!entry) return { title: "Not Found" };

  // 把用户真实在搜的精确词前置进标题/描述，提升近失词（P17–28）排名与 CTR
  // 注意：根 layout 已有 title.template "%s | Craftisle"，此处不再重复后缀，避免双 Craftisle
  const primaryKw = getPrimaryKw(entry);
  // B6（2027-01-03）：CTR 台账 data/ctr-ledger.json 里 kubernetes-managed 的 0 点击 = 意图错配，不是排名差：
  // GSC 实测该页曝光集中在 "cheap kubernetes hosting"（492 曝光 / P6.5）与
  // "cheap kubernetes hosting service"（204 曝光 / P5.8），而原标题是 "kubernetes alternative"，
  // 搜索词要的是「便宜的托管 K8s」，标题写的是「替代品」——词面对不上。改写为搜索词的真实说法。
  const TITLE_OVERRIDES: Record<string, { title: string; description: string }> = {
    "kubernetes-managed": {
      title: "Cheap Kubernetes Hosting: Free & Low-Cost Managed Options",
      description:
        "Looking for cheap Kubernetes hosting? Compare free and low-cost managed Kubernetes alternatives — pricing, limits and what you give up at each tier.",
    },
  };
  const titleOverride = TITLE_OVERRIDES[tool];
  const title = clipTitleSubject(
    titleOverride?.title || entry.seoTitleOverride || `${primaryKw} — Best Free ${entry.paidTool} Alternatives in 2026`,
  );
  const description =
    titleOverride?.description ||
    entry.seoDescriptionOverride ||
    `Looking for ${primaryKw}? We've curated ${entry.alternatives.length} free options that can replace ${entry.paidTool} — no subscription required. Compare features, pricing & migration difficulty.`;

  return constructMetadata({
    title,
    description,
    keywords: entry.seoKeywords,
    canonical: `${baseUrl}/directory/alternatives/${tool}`,
  });
}

function RatingStars({ rating }: { rating?: number }) {
  if (!rating) return null;
  return (
    <span className="inline-flex items-center gap-0.5">
      {Array.from({ length: 5 }, (_, i) => (
        <Star
          key={i}
          className={`h-4 w-4 ${i < Math.round(rating) ? "fill-amber-400 text-amber-400" : "text-muted-foreground/30"}`}
        />
      ))}
      <span className="ml-1 text-sm text-muted-foreground">({rating})</span>
    </span>
  );
}

function MigrationDifficultyBadge({ difficulty }: { difficulty?: string }) {
  if (!difficulty) return null;
  const color =
    difficulty === "Easy"
      ? "bg-green-100 text-green-700 border-green-200"
      : difficulty === "Medium"
      ? "bg-amber-100 text-amber-700 border-amber-200"
      : "bg-red-100 text-red-700 border-red-200";
  return (
    <span className={`text-xs px-2 py-0.5 rounded-full border ${color}`}>
      {difficulty} to migrate
    </span>
  );
}

export default async function AlternativesPage({
  params,
}: {
  params: Promise<{ tool: string }>;
}) {
  const { tool } = await params;
  const entry = getAlternativeBySlug(tool);
  if (!entry) notFound();

  const primaryKw = getPrimaryKw(entry);
  const featured = entry.alternatives.filter((a) => a.featured);
  const others = entry.alternatives.filter((a) => !a.featured);

  // Structured Data
  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "ItemList",
    name: `Best Free ${entry.paidTool} Alternatives`,
    description: `Curated list of free alternatives to ${entry.paidTool}`,
    url: `${baseUrl}/directory/alternatives/${tool}`,
    numberOfItems: entry.alternatives.length,
    itemListElement: entry.alternatives.map((alt, i) => ({
      "@type": "ListItem",
      position: i + 1,
      name: alt.name,
      url:
        alt.resourceId && hasContentPage(alt.resourceId)
          ? `${baseUrl}/directory/resource/${alt.resourceId}`
          : (alt.url || `/directory/search?q=${encodeURIComponent(alt.name)}`),
      description: alt.reason,
    })),
  };

  // BreadcrumbList 与下方可见面包屑（Home / Directory / X Alternatives）一一对应。
  const breadcrumbJsonLd = buildBreadcrumbJsonLd([
    ...directoryCrumbs(),
    { name: `${entry.paidTool} Alternatives`, path: `/directory/alternatives/${tool}` },
  ]);

  const faqJsonLd = entry.faqs?.length
    ? {
        "@context": "https://schema.org",
        "@type": "FAQPage",
        mainEntity: entry.faqs.map((faq) => ({
          "@type": "Question",
          name: faq.question,
          acceptedAnswer: {
            "@type": "Answer",
            text: faq.answer,
          },
        })),
      }
    : null;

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
      {faqJsonLd && (
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(faqJsonLd) }}
        />
      )}

      <div className="min-h-screen">
        {/* ===== Breadcrumb ===== */}
        <div className="border-b bg-muted/30 py-3">
          <div className="container mx-auto px-4 sm:px-6 lg:px-8">
            <nav className="flex items-center gap-2 text-sm text-muted-foreground flex-wrap">
              <Link href="/" className="hover:text-foreground transition-colors">Home</Link>
              <span>/</span>
              <Link href="/directory" className="hover:text-foreground transition-colors">Directory</Link>
              <span>/</span>
              <span className="text-foreground font-medium">{entry.paidTool} Alternatives</span>
            </nav>
          </div>
        </div>

        {/* ===== Hero Section ===== */}
        <section className="border-b py-12 md:py-16 bg-gradient-to-b from-background to-muted/20">
          <div className="container mx-auto px-4 sm:px-6 lg:px-8">
            <div className="max-w-4xl mx-auto">
              <Link
                href="/directory"
                className="inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground mb-6 transition-colors"
              >
                <ArrowLeft className="h-4 w-4" />
                Back to Directory
              </Link>

              <div className="flex items-start gap-3 mb-4">
                <Badge variant="secondary" className="mt-1">{entry.category}</Badge>
                <a
                  href={entry.paidToolUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-muted-foreground hover:text-foreground transition-colors"
                >
                  <ExternalLink className="h-4 w-4" />
                </a>
              </div>

              <h1 className="text-3xl font-bold tracking-tight sm:text-4xl lg:text-5xl mb-4">
                {entry.h1Override || buildNaturalH1(entry)}
              </h1>

              <p className="text-lg text-muted-foreground leading-relaxed mb-6">
                {entry.tagline}
              </p>

              {/* Pricing callout */}
              <div className="bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800 rounded-lg p-4 mb-8">
                <div className="flex items-start gap-3">
                  <DollarSign className="h-5 w-5 text-amber-600 mt-0.5 flex-shrink-0" />
                  <div>
                    <p className="font-semibold text-amber-900 dark:text-amber-200">
                      {entry.paidTool} Pricing
                    </p>
                    <p className="text-sm text-amber-700 dark:text-amber-300 mt-1">
                      {entry.pricing}
                    </p>
                  </div>
                </div>
              </div>

              {/* Description */}
              <div className="prose prose-sm max-w-none text-muted-foreground mb-8">
                {entry.description ? entry.description.split("\n\n").map((para, i) => (
                  <p key={i} className="mb-3 leading-relaxed">{para}</p>
                )) : (
                  <p className="mb-3 leading-relaxed">Looking for {primaryKw}? We&apos;ve curated {entry.alternatives.length} free options that can replace {entry.paidTool} — no subscription required.</p>
                )}
              </div>

              {/* Quick stats */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 mb-8">
                <div className="bg-card border rounded-lg p-4 text-center">
                  <p className="text-2xl font-bold text-green-600">{entry.alternatives.filter(a => a.isFree).length}</p>
                  <p className="text-xs text-muted-foreground mt-1">Free Alternatives</p>
                </div>
                <div className="bg-card border rounded-lg p-4 text-center">
                  <p className="text-2xl font-bold text-blue-600">{entry.alternatives.filter(a => a.isOpenSource).length}</p>
                  <p className="text-xs text-muted-foreground mt-1">Open Source</p>
                </div>
                <div className="bg-card border rounded-lg p-4 text-center">
                  <p className="text-2xl font-bold text-purple-600">{entry.alternatives.filter(a => a.isSelfHosted).length}</p>
                  <p className="text-xs text-muted-foreground mt-1">Self-Hostable</p>
                </div>
                <div className="bg-card border rounded-lg p-4 text-center">
                  <p className="text-2xl font-bold text-amber-600">
                    ${entry.pricing?.match(/\$(\d+)/)?.[1] ? parseInt(entry.pricing.match(/\$(\d+)/)![1]) * 12 : "?"}
                  </p>
                  <p className="text-xs text-muted-foreground mt-1">Est. Yearly Cost</p>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* ===== Why Switch Section ===== */}
        {entry.whySwitch && entry.whySwitch.length > 0 && (
          <section className="py-12 border-b bg-muted/10">
            <div className="container mx-auto px-4 sm:px-6 lg:px-8">
              <div className="max-w-4xl mx-auto">
                <h2 className="text-2xl font-bold mb-6">
                  Why Consider {entry.paidTool} Alternatives?
                </h2>
                <div className="grid gap-3 sm:grid-cols-2">
                  {entry.whySwitch.map((reason, i) => (
                    <div key={i} className="flex items-start gap-3 bg-card border rounded-lg p-4">
                      <div className="h-6 w-6 rounded-full bg-green-100 dark:bg-green-950/50 flex items-center justify-center flex-shrink-0 mt-0.5">
                        <CheckCircle2 className="h-3.5 w-3.5 text-green-600" />
                      </div>
                      <p className="text-sm leading-relaxed">{reason}</p>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </section>
        )}

        {/* ===== Pain Points Section ===== */}
        {entry.painPoints && entry.painPoints.length > 0 && (
          <section className="py-12 border-b">
            <div className="container mx-auto px-4 sm:px-6 lg:px-8">
              <div className="max-w-4xl mx-auto">
                <h2 className="text-2xl font-bold mb-2">
                  Common {entry.paidTool} Pain Points
                </h2>
                <p className="text-muted-foreground mb-8">
                  These are the top reasons users look for alternatives
                </p>
                <div className="space-y-4">
                  {entry.painPoints.map((pain, i) => (
                    <div key={i} className="bg-card border rounded-lg p-5">
                      <div className="flex items-start gap-3">
                        <span className="flex-shrink-0 h-7 w-7 rounded-full bg-red-100 dark:bg-red-950/50 flex items-center justify-center text-sm font-bold text-red-600">
                          {i + 1}
                        </span>
                        <div>
                          <p className="font-semibold text-foreground">{pain.problem}</p>
                          {/* impact 可能为空（早期模板版 painPoints 是纯字符串），
                              空时整块不渲染，避免出现「Impact:」后面什么都没有的残缺行 */}
                          {pain.impact ? (
                            <p className="text-sm text-muted-foreground mt-1">
                              <span className="text-red-600 font-medium">Impact: </span>
                              {pain.impact}
                            </p>
                          ) : null}
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </section>
        )}

        {/* ===== Featured Alternatives ===== */}
        {featured.length > 0 && (
          <section className="py-12 border-b">
            <div className="container mx-auto px-4 sm:px-6 lg:px-8">
              <div className="max-w-4xl mx-auto">
                <div className="flex items-center gap-2 mb-2">
                  <Star className="h-5 w-5 text-amber-500 fill-amber-500" />
                  <h2 className="text-2xl font-bold">Top-Rated Alternatives</h2>
                </div>
                <p className="text-muted-foreground mb-8">
                  Our highest-recommended free alternatives to {entry.paidTool}
                </p>
                <div className="space-y-8">
                  {featured.map((alt, index) => (
                    <AlternativeCard key={alt.name} alt={alt} index={index} paidTool={entry.paidTool} />
                  ))}
                </div>
              </div>
            </div>
          </section>
        )}

        {/* ===== All Alternatives ===== */}
        <section className="py-12 border-b">
          <div className="container mx-auto px-4 sm:px-6 lg:px-8">
            <div className="max-w-4xl mx-auto">
              <h2 className="text-2xl font-bold mb-2">
                All {entry.paidTool} Alternatives (
                {featured.length > 0 ? others.length : entry.alternatives.length})
              </h2>
              <p className="text-muted-foreground mb-8">
                Compare features, pricing, and migration difficulty
              </p>
              <div className="space-y-6">
                {(featured.length > 0 ? others : entry.alternatives).map((alt, index) => (
                  <AlternativeCard
                    key={alt.name}
                    alt={alt}
                    index={featured.length > 0 ? index + featured.length : index}
                    paidTool={entry.paidTool}
                  />
                ))}
              </div>
            </div>
          </div>
        </section>

        {/* ===== Detailed Comparison Table ===== */}
        <section className="py-12 border-b">
          <div className="container mx-auto px-4 sm:px-6 lg:px-8">
            <div className="max-w-4xl mx-auto">
              <h2 className="text-2xl font-bold mb-6">
                {entry.paidTool} vs Free Alternatives — Detailed Comparison
              </h2>
              <div className="overflow-x-auto">
                <table className="w-full border-collapse text-sm">
                  <thead>
                    <tr className="border-b bg-muted/50">
                      <th className="text-left py-3 px-4 font-semibold">Tool</th>
                      <th className="text-center py-3 px-4 font-semibold">Price</th>
                      <th className="text-center py-3 px-4 font-semibold">Open Source</th>
                      <th className="text-center py-3 px-4 font-semibold">Self-Hosted</th>
                      <th className="text-center py-3 px-4 font-semibold">Rating</th>
                      <th className="text-center py-3 px-4 font-semibold">Migrate</th>
                    </tr>
                  </thead>
                  <tbody>
                    <tr className="border-b bg-muted/20">
                      <td className="py-3 px-4 font-medium">{entry.paidTool}</td>
                      <td className="py-3 px-4 text-center">
                        <Badge variant="secondary" className="text-xs">Paid</Badge>
                      </td>
                      <td className="py-3 px-4 text-center">
                        <XCircle className="h-4 w-4 text-red-500 mx-auto" />
                      </td>
                      <td className="py-3 px-4 text-center">
                        <XCircle className="h-4 w-4 text-red-500 mx-auto" />
                      </td>
                      <td className="py-3 px-4 text-center">—</td>
                      <td className="py-3 px-4 text-center">—</td>
                    </tr>
                    {entry.alternatives.map((alt) => (
                      <tr key={alt.name} className="border-b hover:bg-muted/10 transition-colors">
                        <td className="py-3 px-4 font-medium">
                          <a
                            href={alt.url || "#"}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="hover:text-primary transition-colors"
                          >
                            {alt.name}
                          </a>
                        </td>
                        <td className="py-3 px-4 text-center">
                          <Badge variant={alt.isFree ? "default" : "secondary"} className={alt.isFree ? "bg-green-600 text-xs" : "text-xs"}>
                            {alt.isFree ? "Free" : "Paid"}
                          </Badge>
                        </td>
                        <td className="py-3 px-4 text-center">
                          {alt.isOpenSource ? (
                            <CheckCircle2 className="h-4 w-4 text-green-500 mx-auto" />
                          ) : (
                            <XCircle className="h-4 w-4 text-red-500 mx-auto" />
                          )}
                        </td>
                        <td className="py-3 px-4 text-center">
                          {alt.isSelfHosted ? (
                            <CheckCircle2 className="h-4 w-4 text-green-500 mx-auto" />
                          ) : (
                            <span className="text-muted-foreground text-xs">—</span>
                          )}
                        </td>
                        <td className="py-3 px-4 text-center">
                          <RatingStars rating={alt.rating} />
                        </td>
                        <td className="py-3 px-4 text-center">
                          <MigrationDifficultyBadge difficulty={alt.migrationDifficulty} />
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        </section>

        {/* ===== Verdict / Bottom Line =====
         * 数据里写了 verdict（每个条目都有，39 个 batch 共约 190 条），但此前组件从不渲染，
         * 属于「数据存在但页面看不见」的死数据。这段是页面的结论落点，
         * 放在迁移指南之前、FAQ 之后作为收束，同时承载 verdict 里的关键实体词。
         */}
        {entry.verdict && (
          <section className="py-12 border-b bg-muted/10">
            <div className="container mx-auto px-4 sm:px-6 lg:px-8">
              <div className="max-w-4xl mx-auto">
                <h2 className="text-2xl font-bold mb-4">
                  Which {entry.paidTool} Alternative Should You Pick?
                </h2>
                <div className="bg-card border rounded-lg p-6">
                  <p className="leading-relaxed">{entry.verdict}</p>
                </div>
              </div>
            </div>
          </section>
        )}

        {/* ===== Migration Guide ===== */}
        {entry.migrationGuide && (
          <section className="py-12 border-b bg-muted/10">
            <div className="container mx-auto px-4 sm:px-6 lg:px-8">
              <div className="max-w-4xl mx-auto">
                <div className="flex items-center gap-2 mb-6">
                  <ArrowRight className="h-5 w-5 text-primary" />
                  <h2 className="text-2xl font-bold">
                    How to Migrate from {entry.paidTool} — Step by Step
                  </h2>
                </div>
                <div className="bg-card border rounded-xl p-6 md:p-8">
                  <ol className="space-y-4">
                    {(entry.migrationGuide?.steps || []).map((step, i) => (
                      <li key={i} className="flex items-start gap-3">
                        <span className="flex-shrink-0 h-7 w-7 rounded-full bg-primary/10 text-primary flex items-center justify-center text-sm font-bold">
                          {i + 1}
                        </span>
                        <p className="text-sm leading-relaxed pt-0.5">{step}</p>
                      </li>
                    ))}
                  </ol>
                  {(entry.migrationGuide?.tips || []).length > 0 && (
                    <div className="mt-6 bg-blue-50 dark:bg-blue-950/30 border border-blue-200 dark:border-blue-800 rounded-lg p-4">
                      <p className="font-semibold text-blue-900 dark:text-blue-200 mb-2">Pro Tips</p>
                      <ul className="space-y-1.5">
                        {(entry.migrationGuide?.tips || []).map((tip, i) => (
                          <li key={i} className="text-sm text-blue-700 dark:text-blue-300 flex items-start gap-2">
                            <span className="text-blue-400 mt-0.5">💡</span>
                            {tip}
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}
                </div>
              </div>
            </div>
          </section>
        )}

        {/* ===== FAQ Section ===== */}
        {entry.faqs && entry.faqs.length > 0 && (
          <section className="py-12 border-b">
            <div className="container mx-auto px-4 sm:px-6 lg:px-8">
              <div className="max-w-4xl mx-auto">
                <div className="flex items-center gap-2 mb-8">
                  <HelpCircle className="h-5 w-5 text-primary" />
                  <h2 className="text-2xl font-bold">Frequently Asked Questions</h2>
                </div>
                <div className="space-y-4">
                  {entry.faqs.map((faq, i) => (
                    <GlassCard key={i} className="hover:shadow-sm transition-shadow">
                      <GlassCardHeader className="pb-2">
                        <GlassCardTitle className="text-base font-semibold">
                          {faq.question}
                        </GlassCardTitle>
                      </GlassCardHeader>
                      <GlassCardContent>
                        <p className="text-muted-foreground text-sm leading-relaxed">
                          {faq.answer}
                        </p>
                      </GlassCardContent>
                    </GlassCard>
                  ))}
                </div>
              </div>
            </div>
          </section>
        )}

        {/* ===== More Alternatives ===== */}
        <section className="border-t bg-muted/20 py-12">
          <div className="container mx-auto px-4 sm:px-6 lg:px-8">
            <div className="max-w-4xl mx-auto">
              <h2 className="text-xl font-bold mb-6">More Alternative Comparisons</h2>
              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                {pickRelatedAlternatives(await getAlternativesMap(), tool)
                  .map(([key, val]) => (
                    <Link
                      key={key}
                      href={`/directory/alternatives/${toSlug(key)}`}
                      className="rounded-lg border bg-card p-4 hover:shadow-md transition-all hover:border-primary/30"
                    >
                      <p className="font-medium text-sm">Free {key} Alternatives</p>
                      <p className="text-xs text-muted-foreground mt-1">
                        {val.alternatives.length} options · {val.category}
                      </p>
                    </Link>
                  ))}
              </div>
              {/* 2026-12-27：原「{paidTool} vs Each Alternative」chips 已移除。
                  它把每个替代品链到 /directory/compare/{tool}/{alt}，而那批组合页
                  已全部 308 回本页 —— 等于一屏自链。对比信息本页上方的 Detailed
                  Comparison Table 已经用一张表覆盖全部替代品，这里不再重复。 */}

              <div className="mt-6 text-center">
                <Link href="/directory">
                  <Button variant="outline">Browse All Resources →</Button>
                </Link>
              </div>
            </div>
          </div>
        </section>
      </div>
    </>
  );
}

/** Helper: render a full alternative card */
function AlternativeCard({
  alt,
  index,
  paidTool,
}: {
  alt: AlternativeTool;
  index: number;
  paidTool: string;
}) {
  return (
    <GlassCard className="hover:shadow-lg transition-all border-2 hover:border-primary/20 overflow-hidden">
      <GlassCardHeader className="pb-3">
        <div className="flex items-start justify-between gap-4">
          <div className="flex-1">
            <div className="flex items-center gap-2 mb-1 flex-wrap">
              <span className="text-2xl font-bold text-muted-foreground/40">#{index + 1}</span>
              <GlassCardTitle className="text-xl">
                <a
                  href={alt.url || "#"}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="hover:text-primary transition-colors"
                >
                  {alt.name}
                </a>
              </GlassCardTitle>
              {alt.featured && (
                <Badge className="bg-amber-100 text-amber-700 border-amber-200 text-xs">
                  <Star className="h-3 w-3 mr-1 fill-amber-500 text-amber-500" />
                  Editor's Choice
                </Badge>
              )}
            </div>
            <div className="flex items-center gap-2 flex-wrap mt-1">
              <RatingStars rating={alt.rating} />
              <MigrationDifficultyBadge difficulty={alt.migrationDifficulty} />
              <Badge variant={alt.isFree ? "default" : "secondary"} className={alt.isFree ? "bg-green-600 text-xs" : "text-xs"}>
                {alt.isFree ? "Free" : "Paid"}
              </Badge>
              {alt.isOpenSource && (
                <Badge variant="outline" className="text-xs text-green-600 border-green-300">
                  Open Source
                </Badge>
              )}
              {alt.isSelfHosted && (
                <Badge variant="outline" className="text-xs text-purple-600 border-purple-300">
                  Self-Hosted
                </Badge>
              )}
            </div>
          </div>
          <div className="flex gap-2 flex-shrink-0">
            {alt.resourceId && (
              <Link href={hasContentPage(alt.resourceId) ? `/directory/resource/${alt.resourceId}` : (alt.url || "#")}>
                <Button variant="outline" size="sm">Details</Button>
              </Link>
            )}
            <a
              href={alt.url || "#"}
              target="_blank"
              rel="noopener noreferrer"
            >
              <Button size="sm" className="gap-1">
                Visit <ExternalLink className="h-3 w-3" />
              </Button>
            </a>
          </div>
        </div>
      </GlassCardHeader>
      <GlassCardContent className="space-y-4">
        {/* Description */}
        <p className="text-muted-foreground leading-relaxed text-sm">{alt.description}</p>

        {/* Reason */}
        <div className="bg-muted/30 rounded-lg p-3">
          <p className="text-sm">
            <span className="font-semibold">Why it's a good alternative: </span>
            {alt.reason}
          </p>
        </div>

        {/* Best For */}
        <div>
          <p className="text-xs font-semibold text-muted-foreground mb-1">BEST FOR</p>
          <p className="text-sm">{alt.bestFor}</p>
        </div>

        {/* Features */}
        {alt.features && alt.features.length > 0 && (
          <div>
            <p className="text-xs font-semibold text-muted-foreground mb-2">KEY FEATURES</p>
            <div className="flex flex-wrap gap-1.5">
              {alt.features.map((f) => (
                <Badge key={f} variant="secondary" className="text-xs">{f}</Badge>
              ))}
            </div>
          </div>
        )}

        {/* Pros & Cons */}
        <div className="grid sm:grid-cols-2 gap-4">
          {alt.pros && alt.pros.length > 0 && (
            <div>
              <p className="text-xs font-semibold text-green-700 dark:text-green-400 mb-2">PROS</p>
              <ul className="space-y-1">
                {alt.pros.map((pro) => (
                  <li key={pro} className="flex items-start gap-1.5 text-xs">
                    <CheckCircle2 className="h-3 w-3 text-green-500 mt-0.5 flex-shrink-0" />
                    <span>{pro}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}
          {alt.cons && alt.cons.length > 0 && (
            <div>
              <p className="text-xs font-semibold text-red-700 dark:text-red-400 mb-2">CONS</p>
              <ul className="space-y-1">
                {alt.cons.map((con) => (
                  <li key={con} className="flex items-start gap-1.5 text-xs">
                    <XCircle className="h-3 w-3 text-red-500 mt-0.5 flex-shrink-0" />
                    <span>{con}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
      </GlassCardContent>
    </GlassCard>
  );
}

/** Helper to get alternatives map for the "More" section */
async function getAlternativesMap() {
  // Import dynamically to avoid circular deps
  const { getCombinedMap } = await import("@/lib/alternatives");
  return getCombinedMap();
}

/**
 * 挑选「同类替代页」——同分类优先，不足再跨分类补齐。
 *
 * 修复的真实缺陷：此前是`Object.entries(...).filter(自己).slice(0, 6)`，
 * 即「取前 6 条」。由于 getCombinedMap() 的键序对所有页面一致，
 * 每页底部链接到的永远是同样 6 个页面 ⇒ 顺序决定成员，
 * 绝大多数替代页在该区块里零入站（孤儿页）。
 *
 * 铁律：内链集合必须完备 —— 顺序可裁，成员不可裁。
 */
function pickRelatedAlternatives(
  map: Record<string, { alternatives: unknown[]; category: string }>,
  currentSlug: string,
  limit = 6
): [string, { alternatives: unknown[]; category: string }][] {
  const entries = Object.entries(map).filter(([key]) => toSlug(key) !== currentSlug);

  // 用当前 slug 派生的稳定偏移做轮转起点，避免所有页面都取同一批。
  // 偏移只改变顺序，不改变成员集合，因此不会制造新的孤儿。
  const offset = [...currentSlug].reduce((acc, ch) => acc + ch.charCodeAt(0), 0);
  const rotated = [...entries.slice(offset % entries.length), ...entries.slice(0, offset % entries.length)];

  const selfCategory = map[Object.keys(map).find((k) => toSlug(k) === currentSlug) ?? ""]?.category;

  const sameCategory = rotated.filter(([, val]) => val.category === selfCategory);
  const other = rotated.filter(([, val]) => val.category !== selfCategory);

  // 同分类不足时用跨分类补足，保证仍是 6 条而不是变少
  return [...sameCategory, ...other].slice(0, limit);
}
