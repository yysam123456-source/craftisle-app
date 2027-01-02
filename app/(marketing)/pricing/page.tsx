import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { Check, Minus } from "lucide-react";
import { ProPlanPanel } from "@/components/pricing/pro-plan-panel";

export const metadata: Metadata = {
  title: "Pricing — Free Tools, No Account Needed",
  description:
    "Every Craftisle tool is free and runs in your browser. Pro ($5/month, no ads, batch processing, cross-device history) removes ads and adds batch tools — billed securely by Creem. Paid placements for tool owners are separate and clearly labelled.",
  alternates: { canonical: "https://craftisle.com/pricing" },
};

const FREE_POINTS = [
  "All 600+ tools, no daily limit",
  "No account, no email required",
  "Files are processed in your browser, not uploaded",
  "Saved tools and recent history stay on your device",
  "Works on phone, tablet and desktop",
];

const PRO_PLANNED = [
  { name: "No ads", note: "Clean pages on every tool" },
  { name: "Batch processing", note: "Drop 50 files instead of one at a time" },
  { name: "Cross-device history", note: "Your saved tools and recent files on every device" },
  { name: "Priority queue", note: "Heavy jobs (big video, scanned PDFs) go first" },
  { name: "Extra export formats", note: "More output formats and presets" },
];

export default function PricingPage() {
  return (
    <div className="mx-auto max-w-5xl px-4 py-12 sm:px-6 lg:px-8">
      <div className="max-w-2xl">
        <p className="text-sm font-medium text-primary">Pricing</p>
        <h1 className="mt-2 text-3xl font-bold tracking-tight sm:text-4xl">Free for people. Paid only when it saves you time.</h1>
        <p className="mt-3 text-muted-foreground">
          Every tool on Craftisle is free and works without an account. Pro is $5/month (or $45/year) and only adds extras — no ads, batch processing, cross-device history. Paid placements exist only for tool owners who want reach.
        </p>
      </div>

      <div className="mt-10 grid gap-5 lg:grid-cols-2">
        <section className="flex flex-col rounded-2xl border bg-card p-6">
          <div className="flex items-baseline justify-between">
            <h2 className="text-lg font-semibold">Free</h2>
            <span className="text-2xl font-bold">$0</span>
          </div>
          <p className="mt-1 text-sm text-muted-foreground">Everything you need to finish a task.</p>
          <ul className="mt-4 flex-1 space-y-2 text-sm">
            {FREE_POINTS.map((p) => (
              <li key={p} className="flex gap-2"><Check className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />{p}</li>
            ))}
          </ul>
          <Link href="/tools" className="mt-5 inline-flex h-9 w-fit items-center rounded-lg bg-primary px-4 text-sm font-medium text-primary-foreground">
            Browse the tools
          </Link>
        </section>

        <section className="flex flex-col rounded-2xl border border-primary/30 bg-card p-6">
          <div className="flex items-baseline justify-between">
            <h2 className="text-lg font-semibold">Pro</h2>
            <span className="text-sm text-muted-foreground">$5/month or $45/year</span>
          </div>
          <p className="mt-1 text-sm text-muted-foreground">For people who use these tools every week.</p>
          <ul className="mt-4 flex-1 space-y-2 text-sm">
            {PRO_PLANNED.map((f) => (
              <li key={f.name} className="flex gap-2">
                <Check className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
                <span><span className="font-medium">{f.name}</span> — <span className="text-muted-foreground">{f.note}</span></span>
              </li>
            ))}
            <li className="flex gap-2 text-muted-foreground"><Minus className="mt-0.5 h-4 w-4 shrink-0" />Nothing on the Free tier moves behind Pro.</li>
          </ul>
          <Suspense fallback={<div className="mt-5 h-24 animate-pulse rounded-xl border bg-muted/30" />}>
            <ProPlanPanel />
          </Suspense>
        </section>
      </div>

      <section className="mt-8 rounded-2xl border bg-card p-6">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="max-w-xl">
            <h2 className="text-lg font-semibold">For tool owners: listings &amp; placements</h2>
            <p className="mt-1 text-sm text-muted-foreground">
              Getting listed in the directory is free. Paid placements (featured listing, 24-hour priority review, homepage spotlight) are optional, labelled as sponsored, and never change an editorial decision.
            </p>
          </div>
          <div className="flex gap-2">
            <Link href="/promote" className="inline-flex h-9 items-center rounded-lg border px-4 text-sm font-medium hover:border-primary/50">See placements</Link>
            <Link href="/directory/submit" className="inline-flex h-9 items-center rounded-lg bg-primary px-4 text-sm font-medium text-primary-foreground">Submit free</Link>
          </div>
        </div>
      </section>

      <p className="mt-8 text-xs text-muted-foreground">
        Questions about billing or a refund before you pay anything? <Link href="/contact" className="text-primary hover:underline">Contact us</Link>.
      </p>
    </div>
  );
}
