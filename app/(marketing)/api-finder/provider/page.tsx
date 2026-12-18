/**
 * /api-finder/provider —— 人工审校 provider 深度页 hub。
 *
 * 出页规则：只有数据层 + 编辑层双门槛都过的 provider 才会被链接。
 * 这里不写死任何 provider 字段：名称从 providers.json 读，集合从 eligibility 读，
 * 每日同步更新数据时页面自动跟随，不需要提交生成物。
 */
import Link from "next/link";
import type { Metadata } from "next";
import { ChevronRight } from "lucide-react";

import { CONTENT_ROUTES } from "@/lib/content-seo/config";
import { eligibleIds } from "@/lib/content-seo/eligibility";
import { loadProviders } from "@/lib/content-seo/loaders";
import { buildBreadcrumbJsonLd } from "@/lib/breadcrumb-schema";
import { constructMetadata } from "@/lib/utils";

export const metadata: Metadata = constructMetadata({
  title: "Provider Deep Dives — Free AI API Finder | Craftisle",
  description:
    "Human-reviewed deep dives for free AI API providers that pass both the data-quality and editorial thresholds.",
  path: CONTENT_ROUTES.providerHub,
});

export default function ProviderHubPage() {
  const ids = eligibleIds();
  const providers = loadProviders().data ?? [];
  const byId = new Map(providers.map((provider) => [provider.id, provider]));

  const jsonLd = [
    {
      "@context": "https://schema.org",
      "@type": "Dataset",
      name: "Editorial-reviewed free AI API providers",
      description:
        "A curated index of free-tier AI API providers with published fields and human-reviewed methodology notes.",
      url: `https://craftisle.com${CONTENT_ROUTES.providerHub}`,
      license: "https://creativecommons.org/licenses/by/4.0/",
      variableMeasured: [
        "free tier type",
        "card requirement",
        "protocol compatibility",
        "model availability",
        "verification date",
      ].map((name) => ({ "@type": "PropertyValue", name })),
    },
    buildBreadcrumbJsonLd([
      { name: "Home", path: "/" },
      { name: "API Finder", path: CONTENT_ROUTES.finder },
      { name: "Provider deep dives", path: CONTENT_ROUTES.providerHub },
    ]),
  ];

  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }} />
      <main className="mx-auto max-w-3xl space-y-8 px-4 py-10">
        <nav aria-label="Breadcrumb" className="flex items-center gap-1 text-sm text-muted-foreground">
          <Link href="/" className="hover:text-foreground">Home</Link>
          <ChevronRight className="h-3 w-3" aria-hidden="true" />
          <Link href={CONTENT_ROUTES.finder} className="hover:text-foreground">API Finder</Link>
          <ChevronRight className="h-3 w-3" aria-hidden="true" />
          <span className="font-medium text-foreground">Provider deep dives</span>
        </nav>

        <header className="space-y-3">
          <h1 className="text-2xl font-bold">Provider deep dives</h1>
          <p className="text-muted-foreground">
            Only providers that pass both gates appear here: a data-quality check on the published fields, and a
            human-reviewed editorial layer of at least 600 words. Every listed page reads its structured fields from
            the current data snapshot at render time.
          </p>
        </header>

        <ul className="space-y-3">
          {ids.map((id) => {
            const provider = byId.get(id);
            return (
              <li key={id} className="rounded-lg border p-4">
                <Link href={CONTENT_ROUTES.provider(id)} className="font-medium text-primary hover:underline">
                  {provider?.name ?? id}
                </Link>
                <p className="mt-1 text-sm text-muted-foreground">
                  Human-reviewed methodology, selection advice and risk notes.
                </p>
              </li>
            );
          })}
        </ul>

        {ids.length === 0 && (
          <p className="text-sm text-muted-foreground">
            No provider currently passes both gates. The threshold rules are unchanged; entries are added only after
            editorial review.
          </p>
        )}

        <p className="text-sm">
          <Link href={CONTENT_ROUTES.finder} className="text-primary hover:underline">
            Back to API Finder →
          </Link>
        </p>
      </main>
    </>
  );
}
