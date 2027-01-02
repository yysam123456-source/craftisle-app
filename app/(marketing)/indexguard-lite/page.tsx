import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = {
  title: "IndexGuard Lite — 66-rule on-page SEO audit userscript",
  description: "Run a 66-rule, local-only index and technical SEO check on any web page with one click. 46 editable thresholds, A–D score, G-DIR admission verdict.",
  alternates: { canonical: "https://craftisle.com/indexguard-lite" },
};

const JSON_LD = {
  "@context": "https://schema.org",
  "@type": "SoftwareApplication",
  name: "IndexGuard Lite",
  applicationCategory: "DeveloperApplication",
  operatingSystem: "Any (browser userscript)",
  url: "https://craftisle.com/indexguard-lite",
  installUrl: "https://greasyfork.org/en/scripts/613776",
  description:
    "One-click on-page index, SEO and technical audit userscript: 66 rules, editable thresholds, evidence and fix hints, running locally in the browser.",
  offers: { "@type": "Offer", price: "0", priceCurrency: "USD" },
};

export default function IndexGuardLitePage() {
  return (
    <div className="container mx-auto max-w-4xl px-4 py-16 sm:px-6 lg:px-8">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(JSON_LD) }} />
      <div className="mb-6 flex flex-wrap items-center gap-2 text-sm text-muted-foreground">
        <Link href="/" className="hover:text-primary">Home</Link>
        <span>/</span>
        <span>IndexGuard Lite</span>
      </div>
      <span className="inline-flex rounded-full bg-primary/10 px-3 py-1 text-sm font-medium text-primary">Free browser userscript</span>
      <h1 className="mt-4 text-4xl font-bold tracking-tight sm:text-5xl">IndexGuard Lite</h1>
      <p className="mt-6 text-lg leading-8 text-muted-foreground">
        One-click on-page index, SEO and technical audit for any web page. <strong>66 universal rules</strong>, <strong>46 editable thresholds</strong>, an A–D score and a three-state directory admission verdict (ADMIT / REVIEW / REJECT) — all running locally in your browser. No account, no upload, no tracking.
      </p>
      <div className="mt-8 flex flex-wrap gap-3">
        <a className="rounded-lg bg-primary px-5 py-3 font-medium text-primary-foreground hover:opacity-90" href="https://indexguard.craftisle.com" target="_blank" rel="noopener noreferrer">Open IndexGuard (web app)</a>
        <a className="rounded-lg border px-5 py-3 font-medium hover:bg-muted" href="https://greasyfork.org/en/scripts/613776" target="_blank" rel="noopener noreferrer">Install from GreasyFork</a>
        <a className="rounded-lg border px-5 py-3 font-medium hover:bg-muted" href="https://github.com/yysam123456-source/indexguard" target="_blank" rel="noopener noreferrer">View source on GitHub</a>
      </div>
      <div className="mt-12 grid gap-6 sm:grid-cols-3">
        <div className="rounded-xl border p-5"><h2 className="font-semibold">66 universal rules</h2><p className="mt-2 text-sm text-muted-foreground">Canonical, robots, titles, headings, structured data, sitemap checks, dead-link sampling, performance and more.</p></div>
        <div className="rounded-xl border p-5"><h2 className="font-semibold">46 editable thresholds</h2><p className="mt-2 text-sm text-muted-foreground">No black box: adjust a threshold if the default doesn&apos;t match your site, then rescan in place.</p></div>
        <div className="rounded-xl border p-5"><h2 className="font-semibold">Local-only by design</h2><p className="mt-2 text-sm text-muted-foreground">All probes run in the current tab. Copy the report as JSON; nothing is sent to a server.</p></div>
      </div>
      <div className="mt-12 rounded-2xl bg-muted/50 p-6">
        <h2 className="text-xl font-semibold">How to use it</h2>
        <ol className="mt-4 list-decimal space-y-2 pl-5 text-muted-foreground">
          <li>Install Tampermonkey, Violentmonkey or ScriptCat.</li>
          <li>Install IndexGuard Lite from GreasyFork or OpenUserJS.</li>
          <li>Open any page, click the IndexGuard bubble and run the scan.</li>
          <li>Review the rules and evidence, tweak thresholds if needed, and copy the JSON report.</li>
        </ol>
      </div>
      <div className="mt-12 rounded-2xl border p-6">
        <h2 className="text-xl font-semibold">Need a full-site answer? Use the IndexGuard web app</h2>
        <p className="mt-2 text-muted-foreground">
          Lite checks one page in your tab. The hosted IndexGuard workbench runs the full 7-layer, 66-check diagnosis with measured evidence, fix steps and a re-test method, G-DIR directory admission checks, full-site scans up to 50,000 pages, plus cloud monitors and teams. No client download.
        </p>
        <a href="https://indexguard.craftisle.com" className="mt-4 inline-flex rounded-lg bg-primary px-5 py-3 font-medium text-primary-foreground hover:opacity-90">
          Open indexguard.craftisle.com
        </a>
      </div>
      <p className="mt-8 text-sm text-muted-foreground">Lite is a single-page quick check. The wider IndexGuard toolkit also includes a CLI, batch site scans, a Chrome/Edge extension and a desktop edition.</p>
    </div>
  );
}
