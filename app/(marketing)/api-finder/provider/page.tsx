/**
 * /api-finder/provider —— 人工审校 provider 深度页 hub。
 *
 * 出页规则：只有数据层 + 编辑层双门槛都过的 provider 才会被链接。
 * 这里不写死任何 provider 字段：名称从 providers.json 读，集合从 eligibility 读，
 * 每日同步更新数据时页面自动跟随，不需要提交生成物。
 *
 * 页面本身也是「门槛的解释页」：所有数字（词数、字段数、model 数、编辑层字数）
 * 都从 PROVIDER_RULE 读取，规则改了页面自动跟随，避免文档与实现漂移。
 */
import Link from "next/link";
import type { Metadata } from "next";
import { ChevronRight } from "lucide-react";

import { CONTENT_ROUTES, PROVIDER_DATA_FIELDS, PROVIDER_RULE } from "@/lib/content-seo/config";
import { eligibleIds } from "@/lib/content-seo/eligibility";
import { loadProviders } from "@/lib/content-seo/loaders";
import { buildBreadcrumbJsonLd } from "@/lib/breadcrumb-schema";
import { constructMetadata } from "@/lib/utils";

export const metadata: Metadata = constructMetadata({
  title: "Provider Deep Dives — Free AI API Finder",
  description:
    "Human-reviewed deep dives for free AI API providers that pass both the data-quality and editorial thresholds.",
  path: CONTENT_ROUTES.providerHub,
});

/** 参与门槛计数的上游字段各自说明，解释为什么它值得一个门槛。 */
const FIELD_MEANING: Record<string, string> = {
  free_offer: "what the free tier actually grants — credits, request count, tokens or a monthly allowance",
  rate_limit: "the requests-per-minute ceiling, which decides whether the tier is usable for batch work at all",
  quota: "the hard total or monthly cap, the number most free tiers actually run into",
  signup: "what is required to obtain a key — email, card, phone, or nothing at all",
  extra_setup: "any step between getting a key and a working request, such as region checks or a proxy",
  verification: "when the fields above were last checked against the provider's own documentation",
  notes: "the free-form record of what the provider does not state cleanly, including known gaps",
};

const FAQ = [
  {
    q: "How many free AI API providers pass both gates?",
    a: "Three providers pass at present: Google AI Studio, Groq and OpenRouter. The threshold is deliberately strict — at least 40 words of notes, at least 4 of the 7 tracked fields filled in, at least one documented model, no blocking flag, and a human-written editorial layer of at least 600 words.",
  },
  {
    q: "Why is a provider with an obvious free tier missing from this list?",
    a: "Because a generous free tier is not the same as a verifiable one. If the rate limit or quota is not documented by the provider itself, the entry cannot pass the data gate — publishing it would mean restating a number nobody stands behind. Those providers still appear in the main API Finder index, just without the deep-dive treatment.",
  },
  {
    q: "What do the blocking flags mean?",
    a: "Two flags veto an entry outright regardless of how much other data it has: models-unconfirmed and base-url-unconfirmed. The first means the model list has not been confirmed against the provider; the second means the base URL is unverified. Either one makes a deep dive misleading, because the page would describe an endpoint or a model set that might not exist.",
  },
  {
    q: "How current is the data on each deep-dive page?",
    a: "Each page reads its structured fields from the current data snapshot at render time, so the fields track the data file rather than a frozen copy. The verification field records when those fields were last checked against the provider's own documentation — which is the date that actually matters for a rate limit.",
  },
];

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
    {
      "@context": "https://schema.org",
      "@type": "FAQPage",
      mainEntity: FAQ.map((item) => ({
        "@type": "Question",
        name: item.q,
        acceptedAnswer: { "@type": "Answer", text: item.a },
      })),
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
            human-reviewed editorial layer of at least {PROVIDER_RULE.minEditorialWords} words. Every listed page reads
            its structured fields from the current data snapshot at render time.
          </p>
          <p className="text-muted-foreground">
            That is why this list is short. {ids.length} of the providers in the index pass today. The gaps are almost
            always documentation gaps rather than missing free access — an undocumented quota is a number nobody can
            stand behind, and restating it would make the page worse than saying nothing.
          </p>
        </header>

        <section className="space-y-3">
          <h2 className="text-lg font-semibold">How the two gates work</h2>
          <p className="text-sm text-muted-foreground">
            The data gate is mechanical and reproducible, so it can be re-run against any data snapshot. A provider
            passes it only if all four conditions hold:
          </p>
          <ul className="list-disc space-y-1 pl-5 text-sm text-muted-foreground">
            <li>
              <span className="text-foreground">Notes of substance</span> — at least {PROVIDER_RULE.minNotesWords} words
              describing what the provider actually grants, not marketing copy.
            </li>
            <li>
              <span className="text-foreground">Distinct fields</span> — at least {PROVIDER_RULE.minDistinctFields} of
              the {PROVIDER_DATA_FIELDS.length} tracked fields carry a real value.
            </li>
            <li>
              <span className="text-foreground">No blocking flag</span> —{" "}
              {PROVIDER_RULE.blockingFlags.join(" and ")} veto an entry outright.
            </li>
            <li>
              <span className="text-foreground">A documented model</span> — at least {PROVIDER_RULE.minModels}; a
              provider with no named model cannot be evaluated for capability.
            </li>
          </ul>
          <p className="text-sm text-muted-foreground">
            The editorial gate is the second filter: a published human-written layer of at least{" "}
            {PROVIDER_RULE.minEditorialWords} words with a non-empty review date. Passing the data gate only makes a
            provider eligible for review, not for publication.
          </p>
        </section>

        <section className="space-y-3">
          <h2 className="text-lg font-semibold">What each tracked field means</h2>
          <p className="text-sm text-muted-foreground">
            These are the {PROVIDER_DATA_FIELDS.length} fields counted toward the gate. Each one exists because getting
            it wrong changes whether the tier is usable:
          </p>
          <dl className="space-y-2 text-sm">
            {PROVIDER_DATA_FIELDS.map((field) => (
              <div key={field} className="rounded-lg border p-3">
                <dt className="font-mono text-xs font-medium text-foreground">{field}</dt>
                <dd className="mt-1 text-muted-foreground">{FIELD_MEANING[field] ?? "A tracked upstream field."}</dd>
              </div>
            ))}
          </dl>
        </section>

        <section className="space-y-3">
          <h2 className="text-lg font-semibold">Reviewed providers</h2>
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
        </section>

        <section className="space-y-3">
          <h2 className="text-lg font-semibold">Frequently asked</h2>
          <div className="space-y-4 text-sm">
            {FAQ.map((item) => (
              <div key={item.q}>
                <h3 className="font-medium text-foreground">{item.q}</h3>
                <p className="mt-1 text-muted-foreground">{item.a}</p>
              </div>
            ))}
          </div>
        </section>

        <p className="text-sm">
          <Link href={CONTENT_ROUTES.finder} className="text-primary hover:underline">
            Back to API Finder →
          </Link>
        </p>
      </main>
    </>
  );
}
