/**
 * /api-finder/provider/[id] —— 单个 provider 的深度页。
 *
 * 双门槛：generateStaticParams 只产出 eligibleIds()（dataPass && editorialPass）。
 * 运行时再次检查集合，不合格 id 直访 notFound() ⇒ 真 404，不是软 404。
 *
 * 字段纪律：所有 free_offer / rate_limit / quota / signup / card / protocol /
 * verified_date / model_list 均在渲染期从权威 JSON 读取；编辑层只提供方法论、
 * 选型建议、风险解释和术语表，绝不用人工稿覆盖同步数据。
 */
import Link from "next/link";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { ChevronRight, ExternalLink } from "lucide-react";

import { CONTENT_ROUTES } from "@/lib/content-seo/config";
import { eligibleIds } from "@/lib/content-seo/eligibility";
import { loadEditorial, loadModels, loadProviders } from "@/lib/content-seo/loaders";
import { formatContext } from "@/lib/free-ai-apis";
import { buildBreadcrumbJsonLd } from "@/lib/breadcrumb-schema";
import { constructMetadata } from "@/lib/utils";

interface PageProps {
  params: Promise<{ id: string }>;
}

const display = (value: unknown): string => {
  if (typeof value === "string" && value.trim()) return value;
  if (typeof value === "boolean") return value ? "Yes" : "No";
  return "Not published";
};

export function generateStaticParams(): { id: string }[] {
  return eligibleIds().map((id) => ({ id }));
}

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { id } = await params;
  if (!eligibleIds().includes(id)) return { title: "Provider not found" };
  const provider = (loadProviders().data ?? []).find((entry) => entry.id === id);
  if (!provider) return { title: "Provider not found" };
  return constructMetadata({
    title: `${provider.name} — Free AI API Provider Deep Dive | Craftisle`,
    description: (provider.notes || "").slice(0, 155),
    path: CONTENT_ROUTES.provider(id),
  });
}

export default async function ProviderDetailPage({ params }: PageProps) {
  const { id } = await params;
  // 运行时再守一次：即使 dynamicParams 放行，未过双门槛的 id 也必须是真 404。
  if (!eligibleIds().includes(id)) notFound();

  const provider = (loadProviders().data ?? []).find((entry) => entry.id === id);
  const editorial = loadEditorial(id).data;
  if (!provider || !editorial || editorial.status !== "published") notFound();

  const models = (loadModels().data ?? []).filter((model) => model.provider === id);
  const crumbs = [
    { name: "Home", path: "/" },
    { name: "API Finder", path: CONTENT_ROUTES.finder },
    { name: "Provider deep dives", path: CONTENT_ROUTES.providerHub },
    { name: provider.name, path: CONTENT_ROUTES.provider(id) },
  ];
  const jsonLd = [
    {
      "@context": "https://schema.org",
      "@type": "Dataset",
      name: `${provider.name} free-tier API listing`,
      url: `https://craftisle.com${CONTENT_ROUTES.provider(id)}`,
      description: "Published free-tier fields with human-reviewed methodology notes.",
      license: "https://creativecommons.org/licenses/by/4.0/",
      variableMeasured: [
        "free tier type",
        "card requirement",
        "signup requirement",
        "protocol compatibility",
        "model availability",
        "verification date",
      ].map((name) => ({ "@type": "PropertyValue", name })),
    },
    buildBreadcrumbJsonLd(crumbs),
  ];

  const facts: { label: string; value: string }[] = [
    { label: "Free tier type", value: display(provider.tier) },
    { label: "Free offer", value: display(provider.free_offer) },
    { label: "Rate limit", value: display(provider.rate_limit) },
    { label: "Quota", value: display(provider.quota) },
    { label: "Signup", value: display(provider.signup) },
    { label: "Card required", value: display(provider.card) },
    { label: "Phone required", value: display(provider.phone) },
    { label: "OpenAI-compatible", value: display(provider.openai_compatible) },
    { label: "Anthropic-compatible", value: display(provider.anthropic) },
    { label: "Snapshot verified", value: display(provider.verified) },
  ];

  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }} />
      <main className="mx-auto max-w-3xl space-y-10 px-4 py-10">
        <nav aria-label="Breadcrumb" className="flex flex-wrap items-center gap-1 text-sm text-muted-foreground">
          <Link href="/" className="hover:text-foreground">Home</Link>
          <ChevronRight className="h-3 w-3" aria-hidden="true" />
          <Link href={CONTENT_ROUTES.finder} className="hover:text-foreground">API Finder</Link>
          <ChevronRight className="h-3 w-3" aria-hidden="true" />
          <Link href={CONTENT_ROUTES.providerHub} className="hover:text-foreground">Provider deep dives</Link>
          <ChevronRight className="h-3 w-3" aria-hidden="true" />
          <span className="font-medium text-foreground">{provider.name}</span>
        </nav>

        <header className="space-y-3">
          <h1 className="text-2xl font-bold">{provider.name} — provider deep dive</h1>
          <p className="text-muted-foreground">
            Structured fields below come from the current data snapshot. The editorial sections explain how to
            evaluate them; they never replace published values.
          </p>
          <p className="text-xs text-muted-foreground">
            Human-reviewed by {editorial.reviewer} on {editorial.reviewedAt}
          </p>
        </header>

        <section aria-labelledby="snapshot-fields">
          <h2 id="snapshot-fields" className="mb-3 text-xl font-semibold">Published snapshot fields</h2>
          <dl className="grid gap-3 sm:grid-cols-2">
            {facts.map((fact) => (
              <div key={fact.label} className="rounded-lg border p-3">
                <dt className="text-xs uppercase tracking-wide text-muted-foreground">{fact.label}</dt>
                <dd className="mt-1 text-sm">{fact.value}</dd>
              </div>
            ))}
          </dl>
          {provider.flags.length > 0 && (
            <p className="mt-3 text-sm">Flags: {provider.flags.join(", ")}</p>
          )}
        </section>

        <section aria-labelledby="model-list">
          <h2 id="model-list" className="mb-3 text-xl font-semibold">Models in this snapshot</h2>
          <ul className="space-y-2">
            {models.map((model) => (
              <li key={model.id} className="rounded-lg border p-3 text-sm">
                <span className="font-medium">{model.name}</span>
                <span className="ml-2 text-muted-foreground">
                  {formatContext(model.context)} context · {model.vision ? "vision" : "text only"} · {model.type}
                </span>
              </li>
            ))}
          </ul>
          {models.length === 0 && <p className="text-sm text-muted-foreground">No model rows in this snapshot.</p>}
        </section>

        <section aria-labelledby="editorial-notes">
          <h2 id="editorial-notes" className="mb-4 text-xl font-semibold">Editorial notes</h2>
          {editorial.sections.map((section) => (
            <article key={section.heading} className="mb-6">
              <h3 className="mb-2 text-base font-semibold">{section.heading}</h3>
              <p className="text-sm leading-relaxed text-muted-foreground">{section.body}</p>
              {section.citations.length > 0 && (
                <p className="mt-2 text-xs text-muted-foreground">
                  Sources:{" "}
                  {section.citations.map((url, index) => (
                    <span key={url}>
                      {index > 0 ? " · " : ""}
                      <a href={url} target="_blank" rel="noopener noreferrer" className="text-primary hover:underline">
                        {url.replace(/^https:\/\//, "")}
                      </a>
                    </span>
                  ))}
                </p>
              )}
            </article>
          ))}
        </section>

        <section aria-labelledby="official-links">
          <h2 id="official-links" className="mb-3 text-xl font-semibold">Official links</h2>
          <ul className="space-y-2 text-sm">
            {[provider.website, provider.key_url].filter(Boolean).map((url, index) => (
              <li key={`${url}-${index}`}>
                <a href={url} target="_blank" rel="noopener noreferrer" className="text-primary hover:underline">
                  {url} <ExternalLink className="inline h-3 w-3" aria-hidden="true" />
                </a>
              </li>
            ))}
          </ul>
          <p className="mt-4 text-xs text-muted-foreground">
            Free tiers change without notice. Verify the current terms at the provider before relying on any quota.
            Craftisle is an index and navigation aid; it does not issue keys or proxy requests.
          </p>
        </section>

        <p className="text-sm">
          <Link href={CONTENT_ROUTES.providerHub} className="text-primary hover:underline">
            Back to provider deep dives →
          </Link>
        </p>
      </main>
    </>
  );
}
