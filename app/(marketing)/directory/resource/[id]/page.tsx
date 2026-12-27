import { clipTitleSubject } from "@/lib/seo/title";
import { notFound, redirect } from "next/navigation";
import Link from "next/link";
import { readFileSync } from "fs";
import { join } from "path";
import { generatedContentMap } from "@/lib/generated-content-map";
import { getGeneratedContentByName, getGeneratedContentById, namesMatch } from "@/lib/generated-content-index";
import { getToolMatches } from "@/lib/software-tool-map";
import { getAlternativeBySlug, getAlternativeReverseIndex, toSlug } from "@/lib/alternatives";
import type { Metadata } from "next";
import { Badge } from "@/components/ui/badge";

// ── JSON-LD Structured Data (Google Rich Results) ──
function generateSoftwareApplicationJsonLd(resource: Resource, baseUrl: string) {
  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "SoftwareApplication",
    "name": resource.name,
    "description": resource.description || `${resource.name} — free ${resource.categoryName || "online"} tool`,
    "url": resource.url || `${baseUrl}/directory/resource/${resource.id}`,
    "applicationCategory": "WebApplication",
    "operatingSystem": "Any",
    "offers": {
      "@type": "Offer",
      "price": "0",
      "priceCurrency": "USD"
    },
    ...(resource.url && {
      "sameAs": [resource.url]
    })
  };
  return JSON.stringify(jsonLd);
}

function generateBreadcrumbJsonLd(resource: Resource, baseUrl: string) {
  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    "itemListElement": [
      {
        "@type": "ListItem",
        "position": 1,
        "name": "Home",
        "item": baseUrl
      },
      {
        "@type": "ListItem",
        "position": 2,
        "name": "Directory",
        "item": `${baseUrl}/directory`
      },
      {
        "@type": "ListItem",
        "position": 3,
        "name": resource.categoryName || "Tools",
        "item": `${baseUrl}/directory/${resource.category || ""}`
      },
      {
        "@type": "ListItem",
        "position": 4,
        "name": resource.name,
        "item": `${baseUrl}/directory/resource/${resource.id}`
      }
    ]
  };
  return JSON.stringify(jsonLd);
}
import { Button } from "@/components/ui/button";
import {
  GlassCard,
  GlassCardContent,
  GlassCardHeader,
  GlassCardTitle,
  GlassCardDescription,
} from "@/components/ui/glass-card";
import { ExternalLink, ArrowLeft, ArrowRight, Globe, Tag, BookOpen, ThumbsUp, ThumbsDown, Lightbulb, Sparkles, Star, HelpCircle, BarChart2 } from "lucide-react";
import { ResourceCard } from "@/components/resources/resource-card";
import { GiscusComments } from "@/components/giscus-comments";
import { StarButtonWrapper } from "@/components/resources/star-button-wrapper";
import StarRating from "@/components/resources/star-rating";
import AdSlot from "@/components/ads/ad-slot";
import { ScoreBreakdown } from "@/components/resources/score-breakdown";
import {
  getAllResources,
  getResourceById,
  getRelatedResources,
  getRichInfoResourceIds,
  isRichInfoResource,
  isHandwrittenResource,
  getHotResourcesByScore,
  type Resource,
  calculateResourceScore,
  getResourceScoreBreakdown,
  cleanDescription,
  generateAdvantages,
  findSimilarResources,
  generateUsageTips,
  hasContentPage,
} from "@/lib/fmhy-data";
import { Share2, Twitter, MessageSquare } from "lucide-react";

// Helper: get contextual icon for advantage text
function getAdvantageIcon(advantage: string): string {
  const lower = advantage.toLowerCase();
  if (lower.includes("fast") || lower.includes("performance") || lower.includes("speed")) return "🚀";
  if (lower.includes("secure") || lower.includes("privacy") || lower.includes("safe")) return "🔒";
  if (lower.includes("free") || lower.includes("cost") || lower.includes("price")) return "💰";
  if (lower.includes("easy") || lower.includes("simple") || lower.includes("user-friendly")) return "✨";
  if (lower.includes("open source") || lower.includes("community")) return "🌟";
  if (lower.includes("api") || lower.includes("integration")) return "🔌";
  if (lower.includes("cloud") || lower.includes("scalable")) return "☁️";
  if (lower.includes("offline") || lower.includes("local")) return "💾";
  return "✅";
}

const baseUrl = "https://craftisle.com";
// 注：原先这里的 LANGUAGES 常量只服务于已删除的 alternates.languages（DEBT-19），
// 指向的 13 个译文 URL 全部 404，故连同常量一并移除。

// ── 静态生成：仅预构建前10个「有丰富信息」的资源页（ISR：其余按需生成） ────
export const revalidate = 21600; // 6小时 ISR
export const dynamicParams = true;
export async function generateStaticParams() {
  // 2026-12-27：转 Cloudflare Pages 静态托管，免费层 20,000 文件/站点是硬上限。
  //
  // 关键事实（实测）：19,591 个资源里有 18,709 个是「纯跳板页」——本文件第 333 行的
  // `if (!richInfoIds.has(id) && !handwritten) redirect(resource.url)` 会直接把构建
  // 结果变成跳转壳，既不承载正文、也不承载 SEO 价值（GSC 中资源页仅 7 个有曝光、0 点击）。
  // 因此静态站只预渲染「真正有内容」的 882 个（richInfoInfo ∪ 手写），
  // 跳板页不预渲染，避免用空壳白占数千个文件配额。
  //
  // STATIC_RESOURCE_LIMIT>0 时在内容页集合上再做上限截断（用于压构建时长/文件数）。
  const richIds = getRichInfoResourceIds();
  const withContent = getAllResources().filter(
    (r) => richIds.has(r.id) || isHandwrittenResource(r.id),
  );
  const limit = Number(process.env.STATIC_RESOURCE_LIMIT || 0);
  const picked = limit > 0 ? withContent.slice(0, limit) : withContent;
  if (picked.length > 0) return picked.map((r) => ({ id: r.id }));
  // 兜底：内容页集合为空时保持原行为（TOP 50）
  return getHotResourcesByScore(50).map((r) => ({ id: r.id }));
}

// ── Metadata ────────────────────────────────────────────
export async function generateMetadata({
  params,
}: {
  params: Promise<{ id: string }>;
}): Promise<Metadata> {
  const { id } = await params;
  const resource = getResourceById(id);
  if (!resource) return { title: "Resource Not Found" };

  const title = `${resource.name} Review — Free ${resource.categoryName || "Online"} Tool`;
    const cleanDesc = cleanDescription(resource.description);
  const generatedContent = loadGeneratedContent(id);
  const description = generatedContent?.introduction
    ? generatedContent.introduction.slice(0, 155) + "..."
    : resource.description?.length > 155
      ? resource.description.slice(0, 152) + "..."
      : resource.description || `${resource.name} is a free ${resource.categoryName || "online"} resource listed in the Craftisle directory.`;

  const canonicalUrl = `${baseUrl}/directory/resource/${resource.id}`;

  const keywords = generatedContent
    ? [
        resource.name,
        `${resource.name} review`,
        `${resource.name} free`,
        ...(generatedContent.useCases || []),
        ...(generatedContent.alternatives?.map(a => a.name) || []),
        resource.categoryName || "",
      ].filter(Boolean)
    : undefined;

  // Indexation gate: ONLY hand-written, original pages are indexable.
  // Everything else (thin templates, un-written rich pages) is noindexed so
  // AdSense / search engines only ever see substantive, human-written content.
  const isLowQuality = !isHandwrittenResource(resource.id);

  const seoTitle = clipTitleSubject(title);

  return {
    title: seoTitle,
    description,
    keywords,
    ...(isLowQuality ? { robots: { index: false, follow: true } } : {}),
    alternates: {
      canonical: canonicalUrl,
      // 🔴 DEBT-19 修复：此前这里为每个资源页声明 14 种语言的 alternates.languages，
      // 但 public/data/generated-content/ 下没有任何 <lang>/ 子目录 ⇒ 13 个 alternate
      // URL 全部 404（实测 /directory/resource/<id>/ja = 404）。逐页向 Google 递交
      // 13 条死alternate 是 hreflang 滥用，Google 会降低对整站语言信号的信任。
      // 译文真正落地后再按磁盘实际存在的语言补回。
    },
    openGraph: {
      type: "article",
      url: canonicalUrl,
      title: clipTitleSubject(generatedContent ? `${resource.name} — In-Depth Review` : title),
      description,
      siteName: "Craftisle",
    },
    twitter: {
      card: "summary",
      title: clipTitleSubject(generatedContent ? `${resource.name} Review` : title),
      description,
    },
  };
}

function getHostname(url: string): string {
  try {
    return new URL(url).hostname.replace(/^www\./, "");
  } catch {
    return url;
  }
}

function getFaviconUrl(url: string): string {
  try {
    const hostname = new URL(url).hostname;
    return `https://favicone.com/${hostname}`;
  } catch {
    return "";
  }
}

function slugify(text: string): string {
  return text.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, ""  );
}

// ── Tutorials Section ────────────────────────────────
function TutorialsSection({ tutorials }: { tutorials: Tutorial[] }) {
  if (!tutorials || tutorials.length === 0) return null;

  return (
    <div className="mt-10 border-t pt-8 animate-fade-in">
      <div className="flex items-center gap-2 mb-6">
        <BookOpen className="h-5 w-5 text-blue-500" />
        <h2 className="text-xl font-bold">Tutorials & Resources</h2>
        <Badge variant="outline" className="text-xs text-blue-600 border-blue-300">
          Community
        </Badge>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {tutorials.map((tut, i) => (
          <GlassCard key={i} gradientFrom="#3b82f6" gradientTo="#8b5cf6" className="hover:shadow-md transition-all duration-500 ease-out">
            <GlassCardHeader className="pb-2">
              <GlassCardTitle className="text-base">
                <a
                  href={tut.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="hover:underline flex items-start gap-2"
                >
                  {tut.type === "github-readme" ? (
                    <Globe className="h-4 w-4 mt-0.5 flex-shrink-0 text-muted-foreground" />
                  ) : (
                    <ExternalLink className="h-4 w-4 mt-0.5 flex-shrink-0 text-muted-foreground" />
                  )}
                  <span>{tut.title || tut.url}</span>
                </a>
              </GlassCardTitle>
              {tut.description && (
                <GlassCardDescription className="text-sm line-clamp-3 mt-1">
                  {tut.description.replace(/<[^>]+>/g, "").slice(0, 200)}
                </GlassCardDescription>
              )}
            </GlassCardHeader>
          </GlassCard>
        ))}
      </div>
    </div>
  );
}

// ── Page component continues ────────────────────────// ── 加载脚本生成的真实内容（来自 public/data/generated-content/{id}.json）───
interface GeneratedContent {
  id?: string;
  description?: string;
  introduction?: string;
  features?: string[];
  useCases?: string[];
  pricing?: string | { type: string; description: string };
  pros?: string[];
  cons?: string[];
  alternatives?: { name: string; reason: string }[];
  quickStart?: string;
  contentHtml?: string;
  source?: string;
  generatedAt?: string;
}

function loadGeneratedContent(resourceId: string, resourceName?: string): GeneratedContent | null {
  // 查找顺序（2026-12-27 修正）：
  //   1) 按产品名 —— fmhy 数据同步会让 id 漂移，实测有 9 条内容因此渲染到了
  //      错误的产品页（Google AI Studio 页显示 DeepSeek 的介绍）。名称不漂移。
  //   2) 按 {source}--{name-slug} —— 其他数据源的键本来就是按名生成的，稳定。
  //   3) 按 id 兜底 —— 仅在名称对不上时使用（如产品改名）。
  const byName = getGeneratedContentByName(resourceName);
  if (byName) return byName;

  if (resourceName) {
    const slug = resourceName.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
    const ash = generatedContentMap[`awesome-selfhosted--${slug}`];
    if (ash) return ash;
    const ffd = generatedContentMap[`free-for-dev--${slug}`];
    if (ffd) return ffd;
  }

  const byId = getGeneratedContentById(resourceId);
  if (byId && namesMatch(byId.name, resourceName)) return byId;
  return null;
}

interface Tutorial {
  type: string;
  url: string;
  title: string;
  description?: string;
  thumbnail?: string;
}

function loadTutorials(resourceId: string): Tutorial[] {
  try {
    const filePath = join(process.cwd(), "public", "data", "tutorials.json");
    const all = JSON.parse(readFileSync(filePath, "utf-8"));
    return all[resourceId] || [];
  } catch {
    return [];
  }
}

// ── Page ─────────────────────────────────────────────────
export default async function ResourceDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const resource = getResourceById(id);
  if (!resource) notFound();

  // 质量优先：无实质内容且非手写的资源直接跳转外链（薄页不渲染）
  const richInfoIds = getRichInfoResourceIds();
  const handwritten = isHandwrittenResource(id);
  if (!richInfoIds.has(id) && !handwritten) redirect(resource.url);

  const related = getRelatedResources(resource, 6);
  // 2026-12-21 GSC 内链修复：资源详情页（86 条）此前 0 条 alternatives / 0 条 compare 入链，
  // 是 /directory/alternatives（148）与 /directory/compare（718）成孤儿的主要成因。
  const altEntry = getAlternativeBySlug(toSlug(resource.name || ""));
  // 反向索引：很多资源本身是别人的「免费替代品」（Alternatives 页里列的正是它们），
  // 但工具名未必自己有一张 Alternatives 表 —— 只做正向匹配会让 86 个资源页里
  // 只有 5 页拿到入链。这里再扫一遍组合表，找出「本资源出现在哪些付费工具的替代列表里」。
  const selfSlug = toSlug(resource.name || "");
  const listedAsAlternativeFor: { paidName: string; paidSlug: string }[] =
    (selfSlug && getAlternativeReverseIndex().get(selfSlug)) || [];
  const faviconUrl = getFaviconUrl(resource.url);
  const hostname = getHostname(resource.url);
  const tutorials = loadTutorials(id);
  const resourceScore = calculateResourceScore(resource);
  const cleanDesc = cleanDescription(resource.description);
  const scoreBreakdown = getResourceScoreBreakdown(resource);

  // Generate FAQ for this resource
  const resourceFaq = [
    {
      question: `Is ${resource.name} free to use?`,
      answer: resource.isFree !== false ? `The listing for ${resource.name} is marked free to use.` : `${resource.name} offers a free tier with premium options available.`,
    },
    {
      question: `What are the best alternatives to ${resource.name}?`,
      answer: `Top alternatives to ${resource.name} include similar tools in the ${resource.categoryName || 'free tools'} category. Visit our compare page to see detailed comparisons.`,
    },
    ...(resource.isOpenSource !== false ? [{
      question: `Is ${resource.name} open source?`,
      answer: `Yes, ${resource.name} is open source software. You can view the source code on GitHub.`,
    }] : []),
    {
      question: `How do I get started with ${resource.name}?`,
      answer: resource.description && resource.description !== '**' ? resource.description.slice(0, 200) : `Visit the official website to get started with ${resource.name}.`,
    },
  ];

  // Structured Data: SoftwareApplication + BreadcrumbList + FAQPage
  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "SoftwareApplication",
    name: resource.name,
    description: cleanDescription(resource.description),
    url: resource.url,
    applicationCategory: resource.categoryName || "SoftwareApplication",
    operatingSystem: "Web Browser",
    offers: {
      "@type": "Offer",
      price: "0",
      priceCurrency: "USD",
      availability: "https://schema.org/InStock",
      description: "Free to use",
    },
    isFree: true,
    license: "Free",
    softwareVersion: "Latest",
    screenshot: resource.url ? `https://screenshot.craftisle.com/${resource.url}` : undefined,
  };

  const breadcrumbJsonLd = {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: [
      { "@type": "ListItem", position: 1, name: "Home", item: baseUrl },
      { "@type": "ListItem", position: 2, name: "Directory", item: `${baseUrl}/directory` },
      {
        "@type": "ListItem",
        position: 3,
        name: resource.categoryName || "Category",
        item: `${baseUrl}/directory/${resource.category}`,
      },
      {
        "@type": "ListItem",
        position: 4,
        name: resource.name,
        item: `${baseUrl}/directory/resource/${resource.id}`,
      },
    ],
  };

  const faqJsonLd = {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: resourceFaq.map(f => ({
      "@type": "Question",
      name: f.question,
      acceptedAnswer: {
        "@type": "Answer",
        text: f.answer,
      },
    })),
  };

  return (
    <>
      {/* Structured Data */}
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(breadcrumbJsonLd) }}
      />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(faqJsonLd) }}
      />

      <div className="min-h-screen bg-background">
        {/* Breadcrumb */}
        <div className="border-b bg-muted/30 py-3">
          <div className="container mx-auto px-4 sm:px-6 lg:px-8">
            <nav className="flex items-center gap-2 text-sm text-muted-foreground">
              <Link href="/" className="hover:text-foreground transition-colors">
                Home
              </Link>
              <span>/</span>
              <Link href="/directory" className="hover:text-foreground transition-colors">
                Directory
              </Link>
              <span>/</span>
              <Link
                href={`/directory/${resource.category}`}
                className="hover:text-foreground transition-colors"
              >
                {resource.categoryIcon} {resource.categoryName}
              </Link>
              <span>/</span>
              <span className="text-foreground font-medium truncate max-w-[200px]">
                {resource.name}
              </span>
            </nav>
          </div>
        </div>

        {/* Hero Section */}
        <section className="border-b py-12 md:py-16 animate-fade-in bg-gradient-to-r from-primary/5 to-secondary/5">
          <div className="container mx-auto px-4 sm:px-6 lg:px-8">
            <div className="max-w-4xl mx-auto">
              {/* Back link */}
              <Link
                href={`/directory/${resource.category}`}
                className="inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground mb-6 transition-colors"
              >
                <ArrowLeft className="h-4 w-4" />
                Back to {resource.categoryName}
              </Link>

              {/* Resource header */}
              <div className="flex items-start gap-5">
                {/* Favicon */}
                <div className="flex-shrink-0 w-16 h-16 rounded-xl bg-muted flex items-center justify-center overflow-hidden border">
                  {faviconUrl ? (
                    <img
                      src={faviconUrl}
                      alt=""
                      loading="lazy"
                      className="w-10 h-10 object-contain"
                    />
                  ) : (
                    <Globe className="h-8 w-8 text-muted-foreground" />
                  )}
                </div>

                {/* Title & Meta */}
                <div className="flex-1 min-w-0">
                  <div className="flex items-start justify-between gap-4">
                    <div>
                      <h1 className="text-3xl font-bold tracking-tight sm:text-4xl flex items-center gap-3 flex-wrap">
                        {resource.name}
                      </h1>
                      {/* 2026-12-27：移除 H1 里的「Score: N/100」徽章与细分评分条。
                          那是启发式算法给的内部质量分，实测大量资源只有 10 分上下，
                          把低分直接摆在标题上既不自证也无助于用户决策，还会给搜索引擎
                          一个「这页自己都说内容不行」的信号。评分改为只做内部治理门槛
                          （见 getRichInfoResourceIds 的充实度判定），不再对外展示。 */}
                      <p className="mt-1 text-muted-foreground text-sm">{hostname}</p>
                      {/* User Rating */}
                      <StarRating resourceId={resource.id} size="sm" />
                    </div>
                    {/* Star button (client component) */}
                    <StarButtonWrapper resourceId={resource.id} />
                  </div>

                  <div className="mt-3 flex flex-wrap items-center gap-2">
                    <Badge variant="secondary">
                      {resource.categoryIcon} {resource.categoryName}
                    </Badge>
                    <Badge variant="outline" className="text-green-600 border-green-300">
                      ✓ Free
                    </Badge>
                    {resource.tags?.map((tag) => (
                      <Badge key={tag} variant="outline" className="text-xs">
                        <Tag className="h-2.5 w-2.5 mr-1" />
                        {tag}
                      </Badge>
                    ))}
                  </div>
                </div>
              </div>

                {/* Description */}
                <div className="mt-8 max-w-2xl animate-fade-up">
                <h2 className="text-lg font-semibold mb-3">About {resource.name}</h2>
                {cleanDesc && cleanDesc.trim().length > 5 ? (
                  <p className="text-muted-foreground leading-relaxed">{cleanDesc}</p>
                ) : (
                  <p className="text-muted-foreground leading-relaxed text-sm italic">
                    No description available. Visit the website to learn more.
                  </p>
                )}

                {/* free-for-dev: Free Tier Details */}
                {resource.source === "free-for-dev" && resource.freeTier && resource.freeTier.trim().length > 10 && (
                  <div className="mt-6 p-4 bg-muted/30 rounded-l border">
                    <h3 className="text-sm font-semibold text-foreground mb-2">🎁 Free Tier Details</h3>
                    <div className="text-sm text-muted-foreground whitespace-pre-line leading-relaxed">
                      {resource.freeTier.trim()}
                    </div>
                  </div>
                )}

                {/* public-apis: API Specs */}
                {resource.source === "public-apis" && (
                  <div className="mt-6 p-4 bg-muted/30 rounded-l border">
                    <h3 className="text-sm font-semibold text-foreground mb-2">🔌 API Specifications</h3>
                    <div className="flex flex-wrap gap-2 text-sm">
                      {resource.auth !== undefined && (
                        <span className={`px-2 py-0.5 rounded ${resource.auth === "No" ? "bg-green-100 text-green-700" : "bg-amber-100 text-amber-700"}`}>
                          {resource.auth === "No" ? "No Auth" : `Auth: ${resource.auth}`}
                        </span>
                      )}
                      {resource.https !== undefined && (
                        <span className={`px-2 py-0.5 rounded ${resource.https ? "bg-green-100 text-green-700" : "bg-red-100 text-red-700"}`}>
                          {resource.https ? "HTTPS" : "HTTP only"}
                        </span>
                      )}
                      {resource.cors !== undefined && (
                        <span className={`px-2 py-0.5 rounded ${resource.cors ? "bg-green-100 text-green-700" : "bg-gray-100 text-gray-600"}`}>
                          {resource.cors ? "CORS enabled" : "No CORS"}
                        </span>
                      )}
                      {resource.category && (
                        <span className="px-2 py-0.5 rounded bg-blue-100 text-blue-700">
                          {resource.category}
                        </span>
                      )}
                    </div>
                  </div>
                )}

                {/* awesome-selfhosted: Self-Hosting Details */}
                {resource.source === "awesome-selfhosted" && (
                  <div className="mt-6 p-4 bg-muted/30 rounded-l border">
                    <h3 className="text-sm font-semibold text-foreground mb-2">🏠 Self-Hosting Details</h3>
                    <div className="flex flex-wrap gap-2 text-sm">
                      {resource.isOpenSource && (
                        <span className="px-2 py-0.5 rounded bg-green-100 text-green-700">Open Source</span>
                      )}
                      {resource.license && (
                        <span className="px-2 py-0.5 rounded bg-blue-100 text-blue-700">License: {resource.license}</span>
                      )}
                      {resource.language && (
                        <span className="px-2 py-0.5 rounded bg-purple-100 text-purple-700">Built with: {resource.language}</span>
                      )}
                    </div>
                  </div>
                )}
              </div>

                {/* "Why Choose This?" section */}
              {(() => {
                const advantages = generateAdvantages(resource);
                return advantages.length > 0 ? (
                  <div className="mt-8 p-5 bg-green-50/50 dark:bg-green-900/20 rounded-xl border border-green-200 dark:border-green-800 animate-fade-up">
                    <h3 className="text-lg font-semibold mb-4 flex items-center gap-2">
                      <ThumbsUp className="h-5 w-5 text-green-600" />
                      Why Choose {resource.name}?
                    </h3>
                    <ul className="space-y-3">
                      {advantages.map((adv, i) => (
                        <li key={i} className="flex items-start gap-3 text-sm p-2 rounded-lg hover:bg-green-50/50 dark:hover:bg-green-900/10 transition-colors">
                          <span className="text-lg flex-shrink-0">{getAdvantageIcon(adv)}</span>
                          <span className="text-muted-foreground">{adv}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                ) : null;
              })()}

              {/* "Usage Tips" section */}
              {(() => {
                const tips = generateUsageTips(resource);
                return tips.length > 0 ? (
                  <div className="mt-6 p-5 bg-amber-50/50 dark:bg-amber-900/20 rounded-xl border border-amber-200 dark:border-amber-800 animate-fade-up">
                    <h3 className="text-lg font-semibold mb-4 flex items-center gap-2">
                      <Lightbulb className="h-5 w-5 text-amber-600" />
                      Usage Tips
                    </h3>
                    <ul className="space-y-3">
                      {tips.map((tip, i) => (
                        <li key={i} className="flex items-start gap-3 text-sm">
                          <span className="text-amber-600 mt-0.5 flex-shrink-0">💡</span>
                          <span className="text-muted-foreground">{tip}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                ) : null;
              })()}

              {/* 2026-12-21：alternatives / compare 入口（内链修复） */}
              {altEntry ? (
                <div className="mt-6 p-5 bg-emerald-50/50 dark:bg-emerald-900/20 rounded-xl border border-emerald-200 dark:border-emerald-800">
                  <h3 className="text-lg font-semibold mb-3 flex items-center gap-2">
                    <Sparkles className="h-5 w-5 text-emerald-600" />
                    Free Alternatives to {resource.name}
                  </h3>
                  <p className="text-sm text-muted-foreground mb-4">
                    {altEntry.alternatives.length} free options that can replace {resource.name},
                    with features, pricing and migration difficulty compared.
                  </p>
                  <Link
                    href={`/directory/alternatives/${toSlug(resource.name)}`}
                    className="inline-block text-sm font-medium text-primary hover:underline mb-4"
                  >
                    See all {altEntry.alternatives.length} alternatives →
                  </Link>
                  {altEntry.alternatives.length > 0 ? (
                    <div className="flex flex-wrap gap-2">
                      {altEntry.alternatives.slice(0, 10).map((alt) => (
                        <Link
                          key={`cmp-${toSlug(alt.name)}`}
                          href={`/directory/compare/${toSlug(resource.name)}/${toSlug(alt.name)}`}
                          className="rounded-full border bg-card px-3 py-1.5 text-xs hover:border-primary hover:shadow-sm transition-colors"
                        >
                          {resource.name} vs {alt.name}
                        </Link>
                      ))}
                    </div>
                  ) : null}
                </div>
              ) : null}

              {/* 2026-12-21：反向入口 —— 本资源是哪些付费工具的免费替代品 */}
              {!altEntry && listedAsAlternativeFor.length > 0 ? (
                <div className="mt-6 p-5 bg-emerald-50/50 dark:bg-emerald-900/20 rounded-xl border border-emerald-200 dark:border-emerald-800">
                  <h3 className="text-lg font-semibold mb-3 flex items-center gap-2">
                    <Sparkles className="h-5 w-5 text-emerald-600" />
                    {resource.name} as a Free Alternative
                  </h3>
                  <p className="text-sm text-muted-foreground mb-4">
                    {resource.name} is listed as a free replacement for{" "}
                    {listedAsAlternativeFor.length} paid tool
                    {listedAsAlternativeFor.length > 1 ? "s" : ""}. Compare them side by side:
                  </p>
                  <div className="flex flex-wrap gap-2">
                    {listedAsAlternativeFor.slice(0, 12).map((p) => (
                      <Link
                        key={`rev-${p.paidSlug}`}
                        href={`/directory/alternatives/${p.paidSlug}`}
                        className="rounded-full border bg-card px-3 py-1.5 text-xs hover:border-primary hover:shadow-sm transition-colors"
                      >
                        Free {p.paidName} alternatives
                      </Link>
                    ))}
                  </div>
                  <div className="flex flex-wrap gap-2 mt-2">
                    {listedAsAlternativeFor.slice(0, 12).map((p) => (
                      <Link
                        key={`revcmp-${p.paidSlug}`}
                        href={`/directory/compare/${p.paidSlug}/${selfSlug}`}
                        className="rounded-full border bg-card px-3 py-1.5 text-xs hover:border-primary hover:shadow-sm transition-colors"
                      >
                        {p.paidName} vs {resource.name}
                      </Link>
                    ))}
                  </div>
                </div>
              ) : null}

              {/* "Related Resources" section */}
              {(() => {
                interface RelatedLink {
                  title: string;
                  url: string;
                  icon: string;
                  description: string;
                }
                
                const relatedLinks: RelatedLink[] = [];

                // Official website
                relatedLinks.push({
                  title: "Official Website",
                  url: resource.url,
                  icon: "🌐",
                  description: `Visit the official ${resource.name} website`
                });

                // GitHub repo
                if (resource.githubUrl) {
                  relatedLinks.push({
                    title: "GitHub Repository",
                    url: resource.githubUrl,
                    icon: "⭐",
                    description: `Source code and community discussions`
                  });
                }

                // Documentation (if different from main website)
                if (resource.githubUrl && resource.isOpenSource) {
                  const docsUrl = resource.githubUrl.includes("github.com") 
                    ? `${resource.githubUrl}/wiki`
                    : resource.url;
                  relatedLinks.push({
                    title: "Documentation",
                    url: docsUrl,
                    icon: "📚",
                    description: "Installation guides and API reference"
                  });
                }

                // Self-hosted tools: Docker Hub
                if (resource.isSelfHosted && resource.name) {
                  relatedLinks.push({
                    title: "Docker Hub",
                    url: `https://hub.docker.com/search?q=${encodeURIComponent(resource.name)}`,
                    icon: "🐳",
                    description: "Official Docker images for easy deployment"
                  });
                }

                return relatedLinks.length > 0 ? (
                  <div className="mt-6 p-5 bg-blue-50/50 dark:bg-blue-900/20 rounded-xl border border-blue-200 dark:border-blue-800 animate-fade-up">
                    <h3 className="text-lg font-semibold mb-4 flex items-center gap-2">
                      <BookOpen className="h-5 w-5 text-blue-600" />
                      Related Resources
                    </h3>
                    <div className="space-y-3">
                      {relatedLinks.map((link, i) => (
                        <a
                          key={i}
                          href={link.url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="flex items-start gap-3 p-3 rounded-lg border bg-muted/30 hover:border-primary/40 hover:shadow-sm transition-all group"
                        >
                          <span className="text-2xl">{link.icon}</span>
                          <div className="flex-1 min-w-0">
                            <h4 className="text-sm font-medium group-hover:text-primary transition-colors">
                              {link.title}
                            </h4>
                            <p className="text-xs text-muted-foreground mt-0.5">
                              {link.description}
                            </p>
                          </div>
                          <ExternalLink className="h-3.5 w-3.5 text-muted-foreground flex-shrink-0 mt-0.5" />
                        </a>
                      ))}
                    </div>
                    <TutorialsSection tutorials={tutorials} />
                  </div>
                ) : null;
              })()}

              {/* "Update History" section */}
              {(() => {
                interface UpdateItem {
                  date: string;
                  title: string;
                  description: string;
                  link?: string;
                  isRecent: boolean;
                }
                
                const updates: UpdateItem[] = [];

                // Last updated from GitHub
                if (resource.githubLastUpdated) {
                  const lastUpdated = new Date(resource.githubLastUpdated);
                  const daysSince = Math.floor((Date.now() - lastUpdated.getTime()) / (1000 * 60 * 60 * 24));
                  
                  updates.push({
                    date: lastUpdated.toLocaleDateString("en-US", { year: "numeric", month: "short", day: "numeric" }),
                    title: "Last Commit",
                    description: daysSince === 0 
                      ? "Updated today"
                      : daysSince === 1
                      ? "Updated yesterday"
                      : daysSince < 30
                      ? `Updated ${daysSince} days ago`
                      : daysSince < 365
                      ? `Updated ${Math.floor(daysSince / 30)} months ago`
                      : `Updated ${Math.floor(daysSince / 365)} years ago`,
                    isRecent: daysSince < 30
                  });
                }

                // GitHub releases link
                if (resource.githubUrl) {
                  updates.push({
                    date: "Ongoing",
                    title: "Releases",
                    description: "Check GitHub releases for version history",
                    link: `${resource.githubUrl}/releases`,
                    isRecent: false
                  });
                }

                // Resource added date
                if (resource.dateAdded) {
                  const addedDate = new Date(resource.dateAdded);
                  updates.push({
                    date: addedDate.toLocaleDateString("en-US", { year: "numeric", month: "short", day: "numeric" }),
                    title: "Added to Craftisle",
                    description: "This resource was added to our directory",
                    isRecent: false
                  });
                }

                return updates.length > 0 ? (
                  <div className="mt-6 p-5 bg-purple-50/50 dark:bg-purple-900/20 rounded-xl border border-purple-200 dark:border-purple-800 animate-fade-up">
                    <h3 className="text-lg font-semibold mb-4 flex items-center gap-2">
                      <Sparkles className="h-5 w-5 text-purple-600" />
                      Update History
                    </h3>
                    <div className="relative pl-8">
                      {updates.map((update, i) => (
                        <div key={i} className="relative pb-8 last:pb-0">
                          {/* Vertical timeline line */}
                          {i < updates.length - 1 && (
                            <div className="absolute left-2 top-2 bottom-0 w-0.5 bg-gradient-to-b from-green-400 via-blue-400 to-gray-300 rounded-full" />
                          )}
                          
                          {/* Dot */}
                          <div className={`absolute -left-0.5 top-2 w-3 h-3 rounded-full border-2 border-background ${
                            update.isRecent ? "bg-green-500" : update.title === "Releases" ? "bg-blue-500" : "bg-gray-400"
                          }`} />
                          
                          {/* Content */}
                          <div className="flex items-start gap-3 p-3 rounded-lg border bg-muted/30 hover:shadow-sm transition-all">
                            <div className="flex-shrink-0 w-20 text-xs text-muted-foreground font-mono">
                              {update.date}
                            </div>
                            <div className="flex-1 min-w-0">
                              <h4 className="text-sm font-medium flex items-center gap-2">
                                {update.title}
                                {update.isRecent && (
                                  <Badge variant="outline" className="text-xs text-green-600 border-green-300">
                                    Active
                                  </Badge>
                                )}
                              </h4>
                              <p className="text-xs text-muted-foreground mt-0.5">
                                {update.description}
                              </p>
                            </div>
                            {update.link && (
                              <a
                                href={update.link}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="flex-shrink-0"
                              >
                                <Button variant="ghost" size="sm" className="gap-1">
                                  View <ExternalLink className="h-3 w-3" />
                                </Button>
                              </a>
                            )}
                          </div>
                        </div>
                      ))}
                    </div>
                    <p className="text-xs text-muted-foreground mt-4">
                      💡 Stay updated by watching the GitHub repo or starring it for notifications.
                    </p>
                  </div>
                ) : null;
              })()}

              {/* "How Does It Compare?" section */}
              {(() => {
                // Find related compare pages
                const compareUrl = `/directory/compare/${resource.id.split("-")[0]}`;
                return (
                  <div className="mt-6 p-5 bg-blue-50/50 dark:bg-blue-900/20 rounded-xl border border-blue-200 dark:border-blue-800 animate-fade-up">
                    <h3 className="text-lg font-semibold mb-4 flex items-center gap-2">
                      <ArrowRight className="h-5 w-5 text-blue-600" />
                      How Does It Compare?
                    </h3>
                    <p className="text-sm text-muted-foreground mb-4">
                      View detailed comparison of {resource.name} vs other popular tools
                    </p>
                    <Link href={`/directory/compare/${resource.category.toLowerCase()}/${resource.id.split("-")[0]}`}>
                      <Button variant="outline" size="sm" className="gap-2">
                        View Comparison <ArrowRight className="h-3.5 w-3.5" />
                      </Button>
                    </Link>
                  </div>
                );
              })()}

              {/* "Similar Tools" section */}
              {(() => {
                const similar = findSimilarResources(resource, 5);
                return similar.length > 0 ? (
                  <div className="mt-6 animate-fade-up">
                    <h3 className="text-lg font-semibold mb-4 flex items-center gap-2">
                      <Sparkles className="h-5 w-5 text-purple-600" />
                      Similar Tools
                    </h3>
                    <div className="grid gap-3 sm:grid-cols-2">
                      {similar.map((r) => (
                        <Link
                          key={r.id}
                          href={hasContentPage(r.id) ? `/directory/resource/${r.id}` : (r.url || "/directory")}
                          {...(hasContentPage(r.id) ? {} : { target: "_blank", rel: "noopener noreferrer nofollow" })}
                          className="group"
                        >
                          <div className="p-4 rounded-lg border bg-muted/30 hover:border-primary/40 hover:shadow-sm transition-all">
                            <div className="flex items-center justify-between mb-2">
                              <h4 className="font-medium text-sm group-hover:text-primary transition-colors">
                                {r.name}
                              </h4>
                              {r.githubStars && r.githubStars > 0 && (
                                <div className="flex items-center gap-1 text-xs text-muted-foreground">
                                  <Star className="h-3 w-3 fill-yellow-400 text-yellow-500" />
                                  <span>{(r.githubStars / 1000).toFixed(1)}K</span>
                                </div>
                              )}
                            </div>
                            <StarRating resourceId={r.id} size="sm" />
                            <p className="text-xs text-muted-foreground line-clamp-2 mt-1">
                              {r.description?.slice(0, 80) || "No description"}
                            </p>
                          </div>
                        </Link>
                      ))}
                    </div>
                  </div>
                ) : null;
              })()}

              {/* Ad slot in content */}
              <div className="my-8 flex justify-center">
                <AdSlot slot="in-content-resource" format="rectangle" />
              </div>

              {/* Craftisle 在线替代工具 —— 软件目录 ↔ 自有工具打通（P0-7） */}
              {(() => {
                const matches = getToolMatches(resource.name || "");
                if (matches.length === 0) return null;
                return (
                  <div className="mt-8 rounded-xl border border-blue-200 bg-blue-50/40 p-5 dark:bg-blue-950/20">
                    <h3 className="text-lg font-semibold mb-1 flex items-center gap-2">
                      <Sparkles className="h-4 w-4 text-blue-500" />
                      Online alternatives on Craftisle
                    </h3>
                    <p className="text-xs text-muted-foreground mb-3">
                      Use these browser-based tools right now — no download, no signup.
                    </p>
                    <div className="grid gap-2 sm:grid-cols-2">
                      {matches.map((m) => (
                        <Link
                          key={m.slug}
                          href={`/tools/${m.slug}`}
                          className="flex items-center gap-3 rounded-lg border bg-card p-3 text-sm hover:shadow-sm"
                        >
                          <span className="text-xl">{m.icon}</span>
                          <span className="min-w-0">
                            <span className="block font-medium hover:underline">{m.title}</span>
                            <span className="block truncate text-xs text-muted-foreground">{m.desc}</span>
                          </span>
                          <ArrowRight className="ml-auto h-4 w-4 shrink-0 text-muted-foreground" />
                        </Link>
                      ))}
                    </div>
                  </div>
                );
              })()}

              {/* Auto-Generated Content Section (scripts + APIs, no AI) */}
              {(() => {
                const generatedContent = loadGeneratedContent(resource.id, resource.name);
                const tutorials = loadTutorials(resource.id);
                return (
                  <>
                    {generatedContent ? <GeneratedContentSection content={generatedContent} /> : null}
                    <FAQSection faq={resourceFaq} />
                    <TutorialsSection tutorials={tutorials} />
                  </>
                );
              })()}

              {/* Disclaimer (Task 2.2.8) */}
              <div className="mt-4 pt-4 border-t text-xs text-muted-foreground space-y-1">
                <p>
                  Resource data sourced from FMHY, last updated: {resource.githubLastUpdated
                    ? new Date(resource.githubLastUpdated).toLocaleDateString("en-US", { year: "numeric", month: "short", day: "numeric" })
                    : resource.dateAdded
                      ? new Date(resource.dateAdded).toLocaleDateString("en-US", { year: "numeric", month: "short", day: "numeric" })
                      : "Unknown"}
                </p>
                <p>
                  We are not responsible for the content of external websites. Please verify all information independently.
                </p>
              </div>

              {/* CTA */}
              <div className="mt-8 flex flex-wrap gap-3 animate-fade-up">
                <a
                  href={resource.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex"
                >
                  <Button size="lg" className="gap-2">
                    Visit {resource.name}
                    <ExternalLink className="h-4 w-4" />
                  </Button>
                </a>
                <Link href={`/directory/compare/${resource.category.toLowerCase()}/${resource.id.split("-")[0]}`}>
                  <Button variant="outline" size="lg" className="gap-2">
                    <ArrowRight className="h-4 w-4" />
                    Compare
                  </Button>
                </Link>
                <Link href={`/directory/${resource.category}`}>
                  <Button variant="outline" size="lg" className="gap-2">
                    <BookOpen className="h-4 w-4" />
                    More {resource.categoryName} Tools
                  </Button>
                </Link>
              </div>

              {/* Share buttons */}
              <div className="mt-4 flex items-center gap-3 animate-fade-up">
                <span className="text-sm text-muted-foreground">Share:</span>
                <a
                  href={`https://twitter.com/intent/tweet?url=${encodeURIComponent(`${baseUrl}/directory/resource/${resource.id}`)}&text=${encodeURIComponent(`Check out ${resource.name} — a free ${resource.categoryName} tool via @Craftisle`)}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 text-muted-foreground hover:text-primary transition-colors text-sm"
                  title="Share on Twitter / X"
                >
                  <Twitter className="h-4 w-4" />
                </a>
                <a
                  href={`https://reddit.com/submit?url=${encodeURIComponent(`${baseUrl}/directory/resource/${resource.id}`)}&title=${encodeURIComponent(`${resource.name} — free ${resource.categoryName} tool`)}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 text-muted-foreground hover:text-orange-500 transition-colors text-sm"
                  title="Share on Reddit"
                >
                  <MessageSquare className="h-4 w-4" />
                </a>
                <a
                  href={`https://news.ycombinator.com/submitlink?u=${encodeURIComponent(`${baseUrl}/directory/resource/${resource.id}`)}&t=${encodeURIComponent(resource.name)}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 text-muted-foreground hover:text-orange-600 transition-colors text-sm"
                  title="Share on Hacker News"
                >
                  <Share2 className="h-4 w-4" />
                </a>
              </div>
            </div>
          </div>
        </section>

        {/* Info Cards */}
        <section className="py-10 border-b animate-fade-in">
          <div className="container mx-auto px-4 sm:px-6 lg:px-8">
            <div className="max-w-4xl mx-auto">
              <div className="grid gap-4 sm:grid-cols-3">
                <GlassCard>
                  <GlassCardHeader className="pb-2">
                    <GlassCardTitle className="text-sm font-medium text-muted-foreground">
                      Category
                    </GlassCardTitle>
                  </GlassCardHeader>
                  <GlassCardContent>
                    <Link
                      href={`/directory/${resource.category}`}
                      className="font-medium hover:text-primary transition-colors"
                    >
                      {resource.categoryIcon} {resource.categoryName}
                    </Link>
                  </GlassCardContent>
                </GlassCard>
                <GlassCard>
                  <GlassCardHeader className="pb-2">
                    <GlassCardTitle className="text-sm font-medium text-muted-foreground">
                      Cost
                    </GlassCardTitle>
                  </GlassCardHeader>
                  <GlassCardContent>
                    <span className="font-medium text-green-600">100% Free</span>
                  </GlassCardContent>
                </GlassCard>
                <GlassCard>
                  <GlassCardHeader className="pb-2">
                    <GlassCardTitle className="text-sm font-medium text-muted-foreground">
                      Website
                    </GlassCardTitle>
                  </GlassCardHeader>
                  <GlassCardContent>
                    <a
                      href={resource.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="font-medium text-primary hover:underline truncate flex items-center gap-1"
                    >
                      {hostname}
                      <ExternalLink className="h-3 w-3 flex-shrink-0" />
                    </a>
                  </GlassCardContent>
                </GlassCard>
              </div>

              {/* GitHub / Tech Stack Info Cards (only shown when data exists) */}
              {(resource.githubStars !== undefined || resource.githubLicense || resource.isSelfHosted || resource.techStack?.length) && (
                <div className="grid gap-4 sm:grid-cols-3 mt-4 animate-fade-up">
                  {resource.githubStars !== undefined && resource.githubStars !== null && (
                    <GlassCard>
                      <GlassCardHeader className="pb-2">
                        <GlassCardTitle className="text-sm font-medium text-muted-foreground">
                          GitHub Stars
                        </GlassCardTitle>
                      </GlassCardHeader>
                      <GlassCardContent>
                        <span className="font-medium">
                          ⭐ {resource.githubStars >= 1000
                            ? (resource.githubStars / 1000).toFixed(1) + "k"
                            : resource.githubStars}
                        </span>
                      </GlassCardContent>
                    </GlassCard>
                  )}
                  {resource.githubLicense && (
                    <GlassCard>
                      <GlassCardHeader className="pb-2">
                        <GlassCardTitle className="text-sm font-medium text-muted-foreground">
                          License
                        </GlassCardTitle>
                      </GlassCardHeader>
                      <GlassCardContent>
                        <Badge variant="outline" className="text-xs font-mono">
                          {resource.githubLicense}
                        </Badge>
                      </GlassCardContent>
                    </GlassCard>
                  )}
                  {resource.isSelfHosted && (
                    <GlassCard>
                      <GlassCardHeader className="pb-2">
                        <GlassCardTitle className="text-sm font-medium text-muted-foreground">
                          Self-Hosted
                        </GlassCardTitle>
                      </GlassCardHeader>
                      <GlassCardContent>
                        <span className="font-medium text-green-600">✓ Available</span>
                      </GlassCardContent>
                    </GlassCard>
                  )}
                  {resource.githubLastUpdated && (
                    <GlassCard>
                      <GlassCardHeader className="pb-2">
                        <GlassCardTitle className="text-sm font-medium text-muted-foreground">
                          Last Updated
                        </GlassCardTitle>
                      </GlassCardHeader>
                      <GlassCardContent>
                        <span className="font-medium">
                          {new Date(resource.githubLastUpdated).toLocaleDateString("en-US", {
                            year: "numeric", month: "short", day: "numeric"
                          })}
                        </span>
                      </GlassCardContent>
                    </GlassCard>
                  )}
                  {resource.techStack && resource.techStack.length > 0 && (
                    <GlassCard gradientFrom="#10b981" gradientTo="#3b82f6" className="sm:col-span-3">
                      <GlassCardHeader className="pb-2">
                        <GlassCardTitle className="text-sm font-medium text-muted-foreground">
                          Tech Stack
                        </GlassCardTitle>
                      </GlassCardHeader>
                      <GlassCardContent>
                        <div className="flex flex-wrap gap-2">
                          {resource.techStack.map((tech) => (
                            <Badge key={tech} variant="secondary" className="text-xs">
                              {tech}
                            </Badge>
                          ))}
                        </div>
                      </GlassCardContent>
                    </GlassCard>
                  )}
                </div>
              )}
            </div>
          </div>
        </section>
        {related.length > 0 && (
          <section className="py-12 animate-fade-in">
            <div className="container mx-auto px-4 sm:px-6 lg:px-8">
              <div className="max-w-4xl mx-auto">
                <h2 className="text-2xl font-bold tracking-tight mb-6">
                  More {resource.categoryName} Tools
                </h2>
                <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
                  {related.map((r) => (
                    <ResourceCard
                      key={r.id}
                      resource={r}
                      showCategory={false}
                      variant="default"
                    />
                  ))}
                </div>
                <div className="mt-8 text-center">
                  <Link href={`/directory/${resource.category}`}>
                    <Button variant="outline">
                      View All {resource.categoryName} Tools →
                    </Button>
                  </Link>
                </div>
              </div>
            </div>
          </section>
        )}

        {/* Source Attribution (Google合规) */}
        <section className="border-t py-8 bg-muted/20 animate-fade-in">
          <div className="container mx-auto px-4 sm:px-6 lg:px-8">
            <div className="max-w-4xl mx-auto">
              <p className="text-xs text-muted-foreground">
                Resource data sourced from{" "}
                <a
                  href="https://fmhy.net"
                  target="_blank"
                  rel="noopener noreferrer nofollow"
                  className="underline hover:text-foreground"
                >
                  FMHY
                </a>{" "}
                and curated by the Craftisle team. Listings are regularly reviewed for accuracy and compliance.
                If you find an outdated link,{" "}
                <Link href="/contact" className="underline hover:text-foreground">
                  let us know
                </Link>
                .
              </p>
            </div>
          </div>
        </section>

        {/* Comments (Giscus - GitHub Discussions) */}
        <section className="py-12 border-t animate-fade-in">
          <div className="container mx-auto px-4 sm:px-6 lg:px-8">
            <div className="max-w-4xl mx-auto">
              <GiscusComments term={resource.name} />
            </div>
          </div>
        </section>
      </div>
    </>
  );
}

// ── Review Section Component ────────────────────────────
function GeneratedContentSection({ content }: { content: GeneratedContent }) {
  const { introduction, features, useCases, pros, cons, pricing, quickStart, contentHtml, source, generatedAt, alternatives } = content;

  return (
    <div className="mt-10 border-t pt-8 animate-fade-in">
      <div className="flex items-center gap-2 mb-6">
        <Sparkles className="h-5 w-5 text-green-500" />
        <h2 className="text-xl font-bold">Resource Overview</h2>
        <Badge variant="outline" className="text-xs text-green-600 border-green-300">
          AI-assisted overview
        </Badge>
      </div>

      {/* AI Content Disclosure — Google Spam Update 合规 */}
      <div className="mb-6 rounded-lg border border-amber-200 bg-amber-50 p-4 text-sm text-amber-800 dark:border-amber-800 dark:bg-amber-950/30 dark:text-amber-400">
        <p className="font-medium">📝 Content Notice</p>
        <p className="mt-1">
          The overview, features, pros/cons, and use cases on this page are generated with AI assistance based on publicly available information. 
          We review and edit AI-generated content for accuracy, but if you spot an error, please{" "}
          <a href="/contact" className="underline hover:text-amber-900 dark:hover:text-amber-300">
            let us know
          </a>.
        </p>
      </div>

      <div className="max-w-3xl space-y-6">
        {/* Introduction */}
        {introduction && (
          <div>
            <h3 className="text-lg font-semibold mb-2">About this tool</h3>
            <p className="text-muted-foreground leading-relaxed">{introduction}</p>
          </div>
        )}

        {/* Long-form original content — authored in generated-content/*.json,
            bundled at build time via generated-content-map.ts. Trusted static HTML. */}
        {contentHtml && (
          <div
            className="handwritten-content space-y-4 text-sm leading-relaxed text-muted-foreground
              [&>h2]:text-lg [&>h2]:font-semibold [&>h2]:text-foreground [&>h2]:pt-2
              [&>h3]:text-base [&>h3]:font-semibold [&>h3]:text-foreground
              [&>p]:leading-relaxed [&>ul]:list-disc [&>ul]:pl-5 [&>ul]:space-y-1
              [&>ol]:list-decimal [&>ol]:pl-5 [&>ol]:space-y-1
              [&_code]:rounded [&_code]:bg-muted [&_code]:px-1 [&_code]:py-0.5 [&_code]:text-xs
              [&_a]:text-primary [&_a]:underline"
            dangerouslySetInnerHTML={{ __html: contentHtml }}
          />
        )}

        {/* Features */}
        {features && features.length > 0 && (
          <div>
            <h3 className="text-lg font-semibold mb-2 flex items-center gap-2">
              <Lightbulb className="h-4 w-4 text-amber-500" />
              Key Features
            </h3>
            <ul className="space-y-1.5">
              {features.map((f, i) => (
                <li key={i} className="flex items-start gap-2 text-sm text-muted-foreground">
                  <span className="text-green-500 mt-1 flex-shrink-0">✓</span>
                  <span>{f}</span>
                </li>
              ))}
            </ul>
          </div>
        )}

        {/* Use Cases */}
        {useCases && useCases.length > 0 && (
          <div>
            <h3 className="text-lg font-semibold mb-2 flex items-center gap-2">
              <BookOpen className="h-4 w-4 text-blue-500" />
              Best Use Cases
            </h3>
            <ul className="space-y-1.5">
              {useCases.map((u, i) => (
                <li key={i} className="flex items-start gap-2 text-sm text-muted-foreground">
                  <span className="text-blue-500 mt-1 flex-shrink-0">•</span>
                  <span>{u}</span>
                </li>
              ))}
            </ul>
          </div>
        )}

        {/* Pros & Cons */}
        {(pros && pros.length > 0) || (cons && cons.length > 0) ? (
          <div className="grid md:grid-cols-2 gap-4">
            {pros && pros.length > 0 && (
              <GlassCard gradientFrom="#10b981" gradientTo="#059669" className="border-green-200 bg-green-50/40 dark:bg-green-950/20">
                <GlassCardHeader className="pb-2">
                  <GlassCardTitle className="text-base flex items-center gap-2 text-green-700 dark:text-green-400">
                    <ThumbsUp className="h-4 w-4" />
                    Pros
                  </GlassCardTitle>
                </GlassCardHeader>
                <GlassCardContent>
                  <ul className="space-y-1">
                    {pros.map((p, i) => (
                      <li key={i} className="flex items-start gap-2 text-sm">
                        <span className="text-green-500 mt-1">+</span>
                        <span>{p}</span>
                      </li>
                    ))}
                  </ul>
                </GlassCardContent>
              </GlassCard>
            )}
            {cons && cons.length > 0 && (
              <GlassCard gradientFrom="#ef4444" gradientTo="#dc2626" className="border-red-200 bg-red-50/40 dark:bg-red-950/20">
                <GlassCardHeader className="pb-2">
                  <GlassCardTitle className="text-base flex items-center gap-2 text-red-700 dark:text-red-400">
                    <ThumbsDown className="h-4 w-4" />
                    Cons
                  </GlassCardTitle>
                </GlassCardHeader>
                <GlassCardContent>
                  <ul className="space-y-1">
                    {cons.map((c, i) => (
                      <li key={i} className="flex items-start gap-2 text-sm">
                        <span className="text-red-500 mt-1">−</span>
                        <span>{c}</span>
                      </li>
                    ))}
                  </ul>
                </GlassCardContent>
              </GlassCard>
            )}
          </div>
        ) : null}

        {/* Pricing */}
        {pricing && (
          <div>
            <h3 className="text-lg font-semibold mb-2">Pricing</h3>
            <Badge className="text-sm px-3 py-1">
              {typeof pricing === 'string' ? pricing : pricing.type || 'Free'}
            </Badge>
            {typeof pricing === 'object' && pricing.description && (
              <p className="text-sm text-muted-foreground mt-2">{pricing.description}</p>
            )}
          </div>
        )}

        {/* Quick Start */}
        {quickStart && (
          <div>
            <h3 className="text-lg font-semibold mb-2">Quick Start</h3>
            <pre className="bg-muted/50 rounded-lg p-4 overflow-x-auto text-sm">
              <code>{quickStart}</code>
            </pre>
          </div>
        )}

        {/* Alternatives (from generated content) */}
        {alternatives && alternatives.length > 0 && (
          <div>
            <h3 className="text-lg font-semibold mb-2 flex items-center gap-2">
              <ArrowRight className="h-4 w-4 text-purple-500" />
              Popular Alternatives
            </h3>
            <div className="grid gap-3 sm:grid-cols-2">
              {alternatives.map((alt, i) => (
                <GlassCard key={i} gradientFrom="#8b5cf6" gradientTo="#a855f7" className="border-purple-200">
                  <GlassCardContent className="p-4">
                    <h4 className="font-medium text-sm">{alt.name}</h4>
                    <p className="text-xs text-muted-foreground mt-1">{alt.reason}</p>
                  </GlassCardContent>
                </GlassCard>
              ))}
            </div>
          </div>
        )}

        {/* Attribution */}
        {source && (
          <div className="text-xs text-muted-foreground border-t pt-4 mt-6">
            <p>
              Data source: {source === 'fmhy+github' ? 'FMHY Directory + GitHub API' : source}
              {generatedAt && (
                <> · Generated: {new Date(generatedAt).toLocaleDateString()}</>
              )}
            </p>
          </div>
        )}
      </div>
    </div>
  );
}

// ── FAQ Section ────────────────────────────────────
function FAQSection({ faq }: { faq: { question: string; answer: string }[] }) {
  if (!faq || faq.length === 0) return null;
  return (
    <div className="mt-10 border-t pt-8 animate-fade-in">
      <div className="flex items-center gap-2 mb-6">
        <HelpCircle className="h-5 w-5 text-blue-500" />
        <h2 className="text-xl font-bold">Frequently Asked Questions</h2>
      </div>
      <div className="max-w-3xl space-y-4">
        {faq.map((item, i) => (
          <GlassCard key={i} gradientFrom="#3b82f6" gradientTo="#06b6d4" className="hover:shadow-sm transition-all duration-500 ease-out">
            <GlassCardHeader className="pb-2">
              <GlassCardTitle className="text-base font-semibold">{item.question}</GlassCardTitle>
            </GlassCardHeader>
            <GlassCardContent>
              <p className="text-sm text-muted-foreground leading-relaxed">{item.answer}</p>
            </GlassCardContent>
          </GlassCard>
        ))}
      </div>
    </div>
  );
}

