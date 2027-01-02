import Link from "next/link";
import { allGuides } from "contentlayer/generated";
import { compareDesc } from "date-fns";

import { formatDate } from "@/lib/utils";
import { DocsPageHeader } from "@/components/docs/page-header";
import MaxWidthWrapper from "@/components/shared/max-width-wrapper";

export const metadata = {
  title: "Craftisle Guides",
  description:
    "Practical guides for using Craftisle's free online tools — image editing, PDF processing, file conversion, and more.",
  // 2026-12-21：原先靠根 layout 继承 canonical=首页，被 GSC 判重复网页。改为自指。
  alternates: { canonical: "https://craftisle.com/guides" },
};

export default function GuidesPage() {
  const guides = allGuides
    .filter((guide) => guide.published)
    .sort((a, b) => {
      return compareDesc(new Date(a.date), new Date(b.date));
    });

  // 2026-12-28：补 CollectionPage + ItemList，与可见指南列表同源（此前该页 0 个 ld+json）
  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "CollectionPage",
    name: "Craftisle Guides",
    description:
      "Practical guides for using Craftisle's free online tools — image editing, PDF processing, file conversion, and more.",
    url: "https://craftisle.com/guides",
    mainEntity: {
      "@type": "ItemList",
      numberOfItems: guides.length,
      itemListElement: guides.slice(0, 50).map((guide, i) => ({
        "@type": "ListItem",
        position: i + 1,
        name: guide.title,
        url: `https://craftisle.com${guide.slug}`,
      })),
    },
  };

  return (
    <MaxWidthWrapper className="py-6 lg:py-10">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />
      <DocsPageHeader
        heading="Guides"
        text="Step-by-step guides to help you get the most out of Craftisle tools."
      />
      {guides?.length ? (
        <div className="mt-5 grid gap-4 md:grid-cols-2 md:gap-6">
          {guides.map((guide) => (
            <article
              key={guide._id}
              className="group relative rounded-lg border p-6 shadow-md transition-shadow hover:shadow-lg"
            >
              {guide.featured && (
                <span className="absolute right-4 top-4 rounded-full px-3 py-1 text-xs font-medium">
                  Featured
                </span>
              )}
              <div className="flex flex-col justify-between space-y-4">
                <div className="space-y-2">
                  <h2 className="text-xl font-medium tracking-tight">
                    {guide.title}
                  </h2>
                  {guide.description && (
                    <p className="text-muted-foreground">{guide.description}</p>
                  )}
                </div>
                {guide.date && (
                  <p className="text-sm text-muted-foreground">
                    {formatDate(guide.date)}
                  </p>
                )}
              </div>
              <Link href={guide.slug} className="absolute inset-0">
                <span className="sr-only">View</span>
              </Link>
            </article>
          ))}
        </div>
      ) : (
        <p>No guides published.</p>
      )}
    </MaxWidthWrapper>
  );
}
