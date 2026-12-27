import { clipTitleSubject } from "@/lib/seo/title";
import { notFound } from "next/navigation";
import Link from "next/link";
import { readFileSync, readdirSync } from "fs";
import { join } from "path";
import type { Metadata } from "next";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  GlassCard,
  GlassCardContent,
  GlassCardHeader,
  GlassCardTitle
} from "@/components/ui/glass-card";
import { Separator } from "@/components/ui/separator";
import { GiscusComments } from "@/components/giscus-comments";
import { ExternalLink, ArrowLeft, CalendarDays, Clock, ThumbsUp, ThumbsDown, Lightbulb } from "lucide-react";
import { getResourceById, hasContentPage } from "@/lib/fmhy-data";

const baseUrl = "https://craftisle.com";

// GSC 2026-12-18：plausible review 页被 374 个无关长尾拼词污染，
// 用 resourceId 精确锚定（仅这一页），不影响其余 review。
const PLAUSIBLE_REVIEW_ID = "awesome-selfhosted--plausible-analytics";
// GSC 2026-12-18：pokeapi 单查询 224 imp / pos7.3 / 0 clk —— 搜索者要 API 文档，
// 页面标题却是 "Review ... Pros, Cons & Alternatives"，意图错配。
const POKEAPI_REVIEW_ID = "public-apis--pokeapi";
// GSC 2026-12-18：gitlab review 被 X vs gitlab ci 自动拼词污染（svelte/vitest/jest/bootstrap…），25 imp/pos1.3/0 clk
const GITLAB_REVIEW_ID = "free-for-dev--gitlab";
// GSC 2026-12-19：netlify review title 64 字符（>60 会被 SERP 截断），压到 ≤48 主体。
const NETLIFY_REVIEW_ID = "free-for-dev--netlify";

// ── Types ──────────────────────────────────────────
interface ReviewData {
  resourceId: string;
  resourceName: string;
  resourceUrl: string;
  source: string;
  generatedAt: string;
  content: {
    overview: string;
    pros: string[];
    cons: string[];
    bestUseCases: string[];
    similarAlternatives: string[];
    category?: string;
  };
}

interface SlugEntry {
  slug: string;
  resourceId: string;
  resourceName: string;
}

// ── Helpers ────────────────────────────────────────
function slugify(text: string): string {
  return text.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
}

function loadAllReviewSlugs(): SlugEntry[] {
  const reviewsDir = join(process.cwd(), "public", "data", "reviews");
  try {
    const files = readdirSync(reviewsDir).filter((f) => f.endsWith(".json") && !f.startsWith("_"));
    return files.map((file) => {
      const review: ReviewData = JSON.parse(readFileSync(join(reviewsDir, file), "utf-8"));
      return {
        slug: slugify(review.resourceName),
        resourceId: review.resourceId,
        resourceName: review.resourceName,
      };
    });
  } catch {
    return [];
  }
}

function loadReviewBySlug(slug: string): ReviewData | null {
  const entries = loadAllReviewSlugs();
  const match = entries.find((e) => e.slug === slug);
  if (!match) return null;
  try {
    const filePath = join(process.cwd(), "public", "data", "reviews", `${match.resourceId}.json`);
    return JSON.parse(readFileSync(filePath, "utf-8"));
  } catch {
    return null;
  }
}

function formatDate(isoDate: string): string {
  return new Date(isoDate).toLocaleDateString("en-US", {
    year: "numeric",
    month: "long",
    day: "numeric",
  });
}

/**
 * 🔴 2026-12-16（工单 T3.1）：meta description 句子边界截断。
 * 旧写法 overview.slice(0, 155) + "..." 会把句子截成半句（实测 plausible-analytics
 * 以 "The script weighs unde..." 结尾），SERP 摘要难读、可信度低。
 * 策略：在 max 字符内找最后一个句末标点（. ! ?）；找不到则退到词边界；
 * 都不行才硬截。不追加 "..." 当句子本就完整时。
 */
function metaDescription(text: string, max = 158): string {
  const clean = text.replace(/\s+/g, " ").trim();
  if (clean.length <= max) return clean;
  const window = clean.slice(0, max);
  const sentenceEnd = Math.max(
    window.lastIndexOf(". "), window.lastIndexOf("! "), window.lastIndexOf("? "),
  );
  if (sentenceEnd >= 60) {
    return clean.slice(0, sentenceEnd + 1); // 保留标点，无省略号
  }
  const wordEnd = window.lastIndexOf(" ");
  return (wordEnd > 60 ? window.slice(0, wordEnd) : window).trimEnd() + "…";
}

// ── generateStaticParams ───────────────────────────
export async function generateStaticParams() {
  const entries = loadAllReviewSlugs();
  return entries.map((e) => ({ slug: e.slug }));
}

// ── generateMetadata ───────────────────────────────
export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const review = loadReviewBySlug(slug);
  if (!review) return { title: "Review Not Found" };

  // 🔴 2026-12-18（GSC 实测）：plausible-analytics 页单周 564 曝光 / 0 点击，
  //   拆开是 374 个 query（plausible attendance review / plausible mail review /
  //   plausible payment review…），最大单查询仅 8 imp —— Google 把 "plausible"
  //   当普通形容词做长尾自动拼词，需求与页面主题无关。
  //   在 title/description 里加领域限定词（web analytics / privacy-friendly），
  //   让页面主题锚定到真实意图，减少无关长尾匹配。
  //   仅对该 review 覆写，不影响其余 24 篇。
  const isPlausible = review.resourceId === PLAUSIBLE_REVIEW_ID;
  const isPokeapi = review.resourceId === POKEAPI_REVIEW_ID;
  const isGitlab = review.resourceId === GITLAB_REVIEW_ID;
  // SEO 2026-12-19 (title≤60): root template appends " | Craftisle" (12 chars),
  // so each body must stay ≤48 chars. Kept primary keywords; trimmed filler.
  const title = isPlausible
    ? "Plausible Analytics Review: Pricing & Privacy"
    : isPokeapi
      ? "PokéAPI Review 2026 — Free Pokémon REST API"
      : isGitlab
        ? "GitLab Free Tier 2026 — CI/CD, Pricing & Limits"
        : review.resourceId === NETLIFY_REVIEW_ID
          ? "Netlify Review 2026 — Pros, Cons & Alternatives"
          : `${review.resourceName} Review 2026 — Pros, Cons & Best Alternatives`;
  const description = isPlausible
    ? "Plausible Analytics is a privacy-first web analytics platform: lightweight (<1KB script), GDPR/CCPA compliant, and a free Google Analytics alternative. See pricing, self-hosting, and real limits."
    : isPokeapi
      ? "PokéAPI is a free RESTful Pokémon API with no authentication required — every Pokémon, move, ability, item and location across all generations. REST and GraphQL endpoints, fully documented."
      : isGitlab
        ? "GitLab is a complete DevOps platform with a free tier: unlimited repos, CI/CD pipelines, issue tracking and more. See what's free, what's paid, and how it compares to GitHub."
        : metaDescription(review.content.overview);

  const seoTitle = clipTitleSubject(title);

  return {
    title: seoTitle,
    description,
    alternates: { canonical: `${baseUrl}/blog/review/${slug}` },
    openGraph: {
      type: "article",
      url: `${baseUrl}/blog/review/${slug}`,
      title: seoTitle,
      description,
      siteName: "Craftisle",
      images: ["https://craftisle.com/og-image.png"],
    },
    keywords: [
      review.resourceName,
      `${review.resourceName} review`,
      `${review.resourceName} alternatives`,
      `${review.resourceName} free`,
      ...review.content.similarAlternatives,
    ],
  };
}

// ── Page ───────────────────────────────────────────
export default async function ReviewArticlePage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const review = loadReviewBySlug(slug);
  if (!review) notFound();

  const resource = getResourceById(review.resourceId);
  const { content } = review;
  const isPlausible = review.resourceId === PLAUSIBLE_REVIEW_ID;
  const isPokeapi = review.resourceId === POKEAPI_REVIEW_ID;
  const isGitlab = review.resourceId === GITLAB_REVIEW_ID;

  // JSON-LD: Article
  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "Article",
    headline: `${review.resourceName} Review 2026 — Full Analysis`,
    description: metaDescription(content.overview),
    datePublished: review.generatedAt,
    dateModified: review.generatedAt,
    author: {
      "@type": "Organization",
      name: "Craftisle",
      url: baseUrl,
    },
    publisher: {
      "@type": "Organization",
      name: "Craftisle",
      url: baseUrl,
    },
    mainEntityOfPage: {
      "@type": "WebPage",
      "@id": `${baseUrl}/blog/review/${slug}`,
    },
    about: {
      "@type": "SoftwareApplication",
      name: review.resourceName,
      url: review.resourceUrl,
      applicationCategory: content.category,
    },
  };

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />

      <article className="min-h-screen bg-background">
        {/* Breadcrumb */}
        <div className="border-b bg-muted/30 py-3">
          <div className="container mx-auto px-4 sm:px-6 lg:px-8">
            <nav className="flex items-center gap-2 text-sm text-muted-foreground">
              <Link href="/" className="hover:text-foreground">Home</Link>
              <span>/</span>
              <Link href="/blog" className="hover:text-foreground">Blog</Link>
              <span>/</span>
              <Link href="/blog/review" className="hover:text-foreground">Reviews</Link>
              <span>/</span>
              <span className="text-foreground font-medium">{review.resourceName}</span>
            </nav>
          </div>
        </div>

        {/* Hero */}
        <header className="border-b py-12 md:py-16 bg-gradient-to-b from-muted/30 to-background">
          <div className="container mx-auto px-4 sm:px-6 lg:px-8">
            <div className="max-w-3xl mx-auto">
              <Link href="/blog/review" className="inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground mb-6">
                <ArrowLeft className="h-4 w-4" />
                All Tool Reviews
              </Link>

              <Badge variant="secondary" className="mb-4">Tool Review</Badge>

              <h1 className="text-3xl font-bold tracking-tight sm:text-4xl md:text-5xl">
                {review.resourceName} Review
              </h1>
              <p className="mt-3 text-lg text-muted-foreground">
                {isPlausible
                  ? "A lightweight, privacy-friendly Google Analytics alternative: sub-1KB script, GDPR/CCPA compliant by default, with a free tier and self-hosting."
                  : "Complete analysis — features, pros & cons, best use cases, and top alternatives"}
              </p>

              <div className="mt-6 flex flex-wrap items-center gap-4 text-sm text-muted-foreground">
                <span className="flex items-center gap-1.5">
                  <CalendarDays className="h-4 w-4" />
                  {formatDate(review.generatedAt)}
                </span>
                <span className="flex items-center gap-1.5">
                  <Clock className="h-4 w-4" />
                  5 min read
                </span>
                {content.category && (
                  <Badge variant="outline">{content.category}</Badge>
                )}
              </div>
            </div>
          </div>
        </header>

        {/* Article Body */}
        <div className="py-12">
          <div className="container mx-auto px-4 sm:px-6 lg:px-8">
            <div className="max-w-3xl mx-auto">
              {/* Overview */}
              <section className="mb-10">
                <h2 className="text-xl font-bold mb-4">Overview</h2>
                {isPlausible && (
                  <p className="mb-3 text-sm font-medium text-foreground">
                    This review covers Plausible Analytics — the privacy-first web analytics platform and Google Analytics alternative. It is not about attendance tracking, mail, payment processing, or other products that share the word "plausible".
                  </p>
                )}
                {isPokeapi && (
                  <p className="mb-3 text-sm font-medium text-foreground">
                    PokéAPI is a free, no-auth REST and GraphQL API for Pokémon data — covering every Pokémon, move, ability, item and game location. This page is a practical guide to using the API, not a product review.
                  </p>
                )}
                {isGitlab && (
                  <p className="mb-3 text-sm font-medium text-foreground">
                    This page covers GitLab — the DevOps platform and CI/CD service. It is not a comparison of frontend frameworks or testing libraries such as Svelte, Vitest or Jest.
                  </p>
                )}
                <p className="text-muted-foreground leading-relaxed text-[15px]">
                  {content.overview}
                </p>
              </section>

              {/* Pros & Cons */}
              <div className="grid gap-6 md:grid-cols-2 mb-10">
                <GlassCard className="border-green-200 bg-green-50/40">
                  <GlassCardHeader className="pb-2">
                    <GlassCardTitle className="flex items-center gap-2 text-green-700">
                      <ThumbsUp className="h-5 w-5" />
                      Pros
                    </GlassCardTitle>
                  </GlassCardHeader>
                  <GlassCardContent>
                    <ul className="space-y-2.5">
                      {content.pros.map((pro, i) => (
                        <li key={i} className="flex items-start gap-2 text-sm">
                          <span className="text-green-500 mt-0.5">✓</span>
                          <span>{pro}</span>
                        </li>
                      ))}
                    </ul>
                  </GlassCardContent>
                </GlassCard>

                <GlassCard className="border-red-200 bg-red-50/40">
                  <GlassCardHeader className="pb-2">
                    <GlassCardTitle className="flex items-center gap-2 text-red-700">
                      <ThumbsDown className="h-5 w-5" />
                      Cons
                    </GlassCardTitle>
                  </GlassCardHeader>
                  <GlassCardContent>
                    <ul className="space-y-2.5">
                      {content.cons.map((con, i) => (
                        <li key={i} className="flex items-start gap-2 text-sm">
                          <span className="text-red-500 mt-0.5">✗</span>
                          <span>{con}</span>
                        </li>
                      ))}
                    </ul>
                  </GlassCardContent>
                </GlassCard>
              </div>

              {/* Best Use Cases */}
              <section className="mb-10">
                <GlassCard className="border-blue-200 bg-blue-50/40">
                  <GlassCardHeader className="pb-2">
                    <GlassCardTitle className="flex items-center gap-2 text-blue-700">
                      <Lightbulb className="h-5 w-5" />
                      Best Use Cases
                    </GlassCardTitle>
                  </GlassCardHeader>
                  <GlassCardContent>
                    <ul className="space-y-2">
                      {content.bestUseCases.map((useCase, i) => (
                        <li key={i} className="flex items-start gap-2 text-sm">
                          <span className="text-blue-500 mt-0.5">•</span>
                          <span>{useCase}</span>
                        </li>
                      ))}
                    </ul>
                  </GlassCardContent>
                </GlassCard>
              </section>

              {/* Alternatives */}
              {content.similarAlternatives.length > 0 && (
                <section className="mb-10">
                  <h2 className="text-xl font-bold mb-4">Similar Alternatives</h2>
                  <div className="flex flex-wrap gap-2">
                    {content.similarAlternatives.map((alt) => (
                      <Badge key={alt} variant="secondary" className="px-3 py-1 text-sm">
                        {alt}
                      </Badge>
                    ))}
                  </div>
                </section>
              )}

              {/* CTA */}
              <section className="mt-12 border-t pt-8">
                <div className="flex flex-col sm:flex-row gap-4 items-start sm:items-center justify-between">
                  <div>
                    <h3 className="font-semibold">Try {review.resourceName}</h3>
                    <p className="text-sm text-muted-foreground mt-1">
                      Visit the official site to get started with {review.resourceName}
                    </p>
                  </div>
                  <a href={review.resourceUrl} target="_blank" rel="noopener noreferrer">
                    <Button size="lg" className="gap-2">
                      Visit {review.resourceName}
                      <ExternalLink className="h-4 w-4" />
                    </Button>
                  </a>
                </div>

                {/* Cross-link to resource detail page */}
                {resource && (
                  <div className="mt-6 p-4 rounded-lg bg-muted/30 border">
                    <p className="text-sm text-muted-foreground">
                      💡 Also available in our{" "}
                      <Link
                        href={hasContentPage(review.resourceId) ? `/directory/resource/${review.resourceId}` : "/directory"}
                        className="font-medium text-primary hover:underline"
                      >
                        Resource Directory
                      </Link>{" "}
                      with quick stats and related tools.
                    </p>
                  </div>
                )}
              </section>
            </div>
          </div>
        </div>

        {/* Comments */}
        <div className="py-12 border-t">
          <div className="container mx-auto px-4 sm:px-6 lg:px-8">
            <div className="max-w-3xl mx-auto">
              <GiscusComments term={review.resourceName} />
            </div>
          </div>
        </div>
      </article>
    </>
  );
}
