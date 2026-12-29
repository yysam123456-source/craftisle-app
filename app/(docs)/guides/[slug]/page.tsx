import { allGuides } from "contentlayer/generated";
import Link from "next/link";
import { notFound } from "next/navigation";

import { Mdx } from "@/components/content/mdx-components";
import { DocsPageHeader } from "@/components/docs/page-header";
import { Icons } from "@/components/shared/icons";
import { DashboardTableOfContents } from "@/components/shared/toc";
import { getTableOfContents } from "@/lib/toc";

import "@/styles/mdx.css";

import { Metadata } from "next";
import MaxWidthWrapper from "@/components/shared/max-width-wrapper";
import { buttonVariants } from "@/components/ui/button";
import { cn, constructMetadata } from "@/lib/utils";

interface GuidePageProps {
  params: Promise<{
    slug: string;
  }>;
  searchParams?: Promise<Record<string, string | string[]>>;
}

export async function generateStaticParams() {
  return allGuides.map((guide) => ({
    slug: guide.slugAsParams,
  }));
}

export async function generateMetadata({
  params,
}: GuidePageProps): Promise<Metadata | undefined> {
  const resolved = await params;
  const guide = allGuides.find(
    (guide) => guide.slugAsParams === resolved.slug
  );
  if (!guide) {
    return;
  }

  const { title, description } = guide;

  return constructMetadata({
    // 🔴 移除 SaaS 脚手架残留（DEBT 同类问题）。
    // 原为 `${title} – SaaS Starter`，线上实测产出
    //   "Developer's Guide to Craftisle – SaaS Starter | Craftisle"
    // 品牌无关的占位文案直接出现在搜索结果标题里，损害点击率与品牌一致性。
    // 站点后缀由 constructMetadata 统一追加。
    title,
    description: description,
    canonical: `https://craftisle.com/guides/${resolved.slug}`,
  });
}

export default async function GuidePage({
  params,
}: GuidePageProps) {
  const resolved = await params;
  const guide = allGuides.find(
    (guide) => guide.slugAsParams === resolved.slug
  );

  if (!guide) {
    notFound();
  }

  const toc = await getTableOfContents(guide.body.raw);

  // 2026-12-29：指南详情页此前 0 个 ld+json，补 Article（headline 与 H1 同源）
  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "Article",
    headline: guide.title,
    description: guide.description,
    datePublished: guide.date,
    url: `https://craftisle.com/guides/${resolved.slug}`,
    author: { "@type": "Organization", name: "Craftisle", url: "https://craftisle.com" },
    publisher: { "@type": "Organization", name: "Craftisle", url: "https://craftisle.com" },
    isPartOf: { "@type": "WebSite", name: "Craftisle", url: "https://craftisle.com" },
    inLanguage: "en",
  };


  return (
    <MaxWidthWrapper>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />
      <div className="relative py-6 lg:grid lg:grid-cols-[1fr_300px] lg:gap-10 lg:py-10 xl:gap-20">
        <div>
          <DocsPageHeader heading={guide.title} text={guide.description} />
          <Mdx code={guide.body.code} />
          <hr className="my-4" />
          <div className="flex justify-center py-6 lg:py-10">
            <Link
              href="/guides"
              className={cn(buttonVariants({ variant: "ghost" }))}
            >
              <Icons.chevronLeft className="mr-2 size-4" />
              See all guides
            </Link>
          </div>
        </div>
        <div className="hidden text-sm lg:block">
          <div className="sticky top-16 -mt-10 max-h-[calc(var(--vh)-4rem)] overflow-y-auto pt-10">
            <DashboardTableOfContents toc={toc} />
          </div>
        </div>
      </div>
    </MaxWidthWrapper>
  );
}
