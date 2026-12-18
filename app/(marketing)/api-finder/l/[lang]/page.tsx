/**
 * /api-finder/l/<BCP47> —— 多语言试点路由。
 *
 * 用 `l` 段而不是顶层 [lang]，避免与 /api-finder/provider/[id] 动态段冲突。
 * 只枚举磁盘上真实存在且人工审校过的翻译文件；缺文件一律 notFound()。
 * 试点页使用 self-canonical + hreflang（en 原页 ↔ 本页），不用 ?lang= query param。
 */
import Link from "next/link";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { ChevronRight } from "lucide-react";

import { CONTENT_ROUTES } from "@/lib/content-seo/config";
import { listTranslationLangs, loadTranslation } from "@/lib/content-seo/loaders";
import { buildBreadcrumbJsonLd } from "@/lib/breadcrumb-schema";
import { constructMetadata } from "@/lib/utils";

interface PageProps {
  params: Promise<{ lang: string }>;
}

const SITE = "https://craftisle.com";

/** BCP47 → OpenGraph locale（zh-CN → zh_CN）；试点阶段只有 zh-CN。 */
function ogLocale(lang: string): string {
  return lang.replace("-", "_");
}

export function generateStaticParams(): { lang: string }[] {
  return listTranslationLangs().map((lang) => ({ lang }));
}

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { lang } = await params;
  const translation = loadTranslation(lang).data;
  if (!translation) return { title: "Translation not found" };
  const selfUrl = `${SITE}${CONTENT_ROUTES.translated(lang)}`;
  return constructMetadata({
    title: translation.title,
    description: translation.description,
    canonical: selfUrl,
    languages: { en: `${SITE}${CONTENT_ROUTES.finder}`, [lang]: selfUrl },
    locale: ogLocale(lang),
  });
}

export default async function TranslatedFinderPage({ params }: PageProps) {
  const { lang } = await params;
  const translation = loadTranslation(lang).data;
  if (!translation) notFound();

  const selfUrl = `${SITE}${CONTENT_ROUTES.translated(lang)}`;
  const jsonLd = [
    {
      "@context": "https://schema.org",
      "@type": "WebPage",
      url: selfUrl,
      inLanguage: lang,
      name: translation.title,
      description: translation.description,
      isTranslationOf: `${SITE}${CONTENT_ROUTES.finder}`,
    },
    {
      "@context": "https://schema.org",
      "@type": "FAQPage",
      inLanguage: lang,
      mainEntity: translation.faq.map((item) => ({
        "@type": "Question",
        name: item.q,
        acceptedAnswer: { "@type": "Answer", text: item.a },
      })),
    },
    buildBreadcrumbJsonLd([
      { name: "Home", path: "/" },
      { name: "API Finder", path: CONTENT_ROUTES.finder },
      { name: translation.h2[0], path: CONTENT_ROUTES.translated(lang) },
    ]),
  ];

  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }} />
      <main className="mx-auto max-w-3xl space-y-8 px-4 py-10">
        <nav aria-label="Breadcrumb" className="flex flex-wrap items-center gap-1 text-sm text-muted-foreground">
          <Link href="/" className="hover:text-foreground">Home</Link>
          <ChevronRight className="h-3 w-3" aria-hidden="true" />
          <Link href={CONTENT_ROUTES.finder} className="hover:text-foreground">API Finder</Link>
          <ChevronRight className="h-3 w-3" aria-hidden="true" />
          <span className="font-medium text-foreground">{lang}</span>
        </nav>

        <header className="space-y-3">
          <h1 className="text-2xl font-bold">{translation.title}</h1>
          <p className="text-muted-foreground">{translation.description}</p>
          <p className="text-xs text-muted-foreground">
            {translation.reviewedBy} · {translation.reviewedAt}
          </p>
        </header>

        <section className="rounded-r-lg border-l-4 border-primary/40 bg-muted/40 p-4">
          <h2 className="mb-2 text-base font-semibold">{translation.h2[0]}</h2>
          <p className="text-sm leading-relaxed text-muted-foreground">{translation.quickAnswer}</p>
        </section>

        <nav aria-label="Sections">
          <h2 className="mb-2 text-lg font-semibold">{translation.h2[1]}</h2>
          <ul className="space-y-1 text-sm">
            {translation.h2.slice(2).map((heading, index) => (
              <li key={heading}>
                <a href={`#section-${index + 2}`} className="text-primary hover:underline">
                  {heading}
                </a>
              </li>
            ))}
          </ul>
        </nav>

        <section id="section-2">
          <h2 className="mb-3 text-lg font-semibold">{translation.h2[2]}</h2>
          <ol className="space-y-3">
            {translation.h3.slice(0, 3).map((heading) => (
              <li key={heading} className="rounded-lg border p-3 text-sm">
                <h3 className="font-semibold">{heading}</h3>
              </li>
            ))}
          </ol>
        </section>

        <section id="section-3">
          <h2 className="mb-3 text-lg font-semibold">{translation.h2[3]}</h2>
          <ul className="space-y-3">
            {translation.h3.slice(3, 6).map((heading) => (
              <li key={heading} className="rounded-lg border p-3 text-sm">
                <h3 className="font-semibold">{heading}</h3>
              </li>
            ))}
          </ul>
        </section>

        <section id="section-4">
          <h2 className="mb-3 text-lg font-semibold">{translation.h2[4]}</h2>
          <dl className="space-y-3">
            {translation.faq.map((item) => (
              <div key={item.q} className="rounded-lg border p-3">
                <dt className="text-sm font-semibold">{item.q}</dt>
                <dd className="mt-1 text-sm text-muted-foreground">{item.a}</dd>
              </div>
            ))}
          </dl>
        </section>

        <section id="section-5">
          <h2 className="mb-3 text-lg font-semibold">{translation.h2[5]}</h2>
          <ul className="space-y-2 text-sm">
            <li>
              <Link href={CONTENT_ROUTES.finder} className="text-primary hover:underline">
                English: Free AI API Finder →
              </Link>
            </li>
            <li>
              <Link href={CONTENT_ROUTES.providerHub} className="text-primary hover:underline">
                Provider deep dives →
              </Link>
            </li>
          </ul>
        </section>

        <p className="text-xs text-muted-foreground">{translation.disclaimer}</p>
      </main>
    </>
  );
}
