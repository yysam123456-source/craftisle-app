import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft, ArrowUpRight } from "lucide-react";
import { getNewListings } from "@/components/directory/new-listings";
import { CuratedGrid, type CuratedItem } from "@/components/directory/curated-grid";
import { getToolMeta } from "@/lib/tools";

/**
 * /directory/curated —— Curated Tools（2027-01-02 按 issue 12 规格重建）
 * 每条固定元素：图标(56px) · 界面截图(16:10) · 名称 · 一句话定位 · 主分类+标签(≤5) · 定价模式 ·
 * 是否需注册 / 是否浏览器可用 · 编辑点评 · 站内最接近替代 · IndexGuard 评分与徽章 · 收录日期 · 官网链接(nofollow)。
 */
export const metadata: Metadata = {
  title: "Curated Tools — Hand-Checked Free Tools & Apps",
  description:
    "Free and open-source tools hand-checked by Craftisle editors: screenshot, pricing, sign-up requirement, editor's note, closest Craftisle alternative and date added.",
  alternates: { canonical: "https://craftisle.com/directory/curated" },
};

export default function CuratedToolsPage() {
  const raw = getNewListings();
  const listings: CuratedItem[] = raw.map((l) => {
    const alt = l.altTool ? getToolMeta(l.altTool) : null;
    return {
      id: l.id,
      name: l.name,
      url: l.url,
      category: l.category,
      tagline: l.tagline,
      editorNote: l.editorNote,
      addedAt: l.addedAt,
      icon: l.icon,
      screenshot: l.screenshot,
      screenshotIsOg: (l as { screenshotIsOg?: boolean }).screenshotIsOg,
      tags: l.tags,
      pricing: l.pricing,
      signupRequired: l.signupRequired,
      browserOnly: l.browserOnly,
      igScore: l.igScore ?? null,
      igGrade: l.igGrade,
      igCheckedAt: l.igCheckedAt,
      igBlocked: l.igBlocked,
      altTitle: alt?.title,
      altHref: l.altTool ? `/tools/${l.altTool}` : undefined,
    };
  });
  const lastUpdated = raw.reduce((m, l) => (l.addedAt > m ? l.addedAt : m), "");

  return (
    <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6 lg:px-8">
      <Link href="/directory" className="inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground">
        <ArrowLeft className="h-4 w-4" /> Directory
      </Link>

      <div className="mt-4 flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold tracking-tight sm:text-4xl">Curated Tools</h1>
          <p className="mt-1 text-muted-foreground">Hand-checked by our editors</p>
        </div>
        <Link
          href="/directory/submit"
          className="inline-flex items-center gap-1.5 rounded-lg bg-primary px-4 py-2 text-sm font-medium text-primary-foreground hover:opacity-90"
        >
          Request a listing <ArrowUpRight className="h-4 w-4" />
        </Link>
      </div>

      <p className="mt-4 max-w-3xl text-muted-foreground">
        We install and use every tool here before it gets a card. Each entry shows the real interface screenshot, how it
        is priced, whether you need an account, who it is for and who should skip it, and the closest tool we make
        ourselves. Outbound links are <code className="rounded bg-muted px-1 text-xs">nofollow</code> — listing is free
        and does not buy a link.
      </p>

      <div className="mt-4 flex flex-wrap gap-2 text-xs text-muted-foreground">
        <span className="rounded-full bg-muted px-2.5 py-1">{listings.length} curated listings</span>
        <span className="rounded-full bg-muted px-2.5 py-1">Last updated {lastUpdated || "—"}</span>
        <span className="rounded-full bg-muted px-2.5 py-1">Reviewed by a human before publishing</span>
      </div>

      <CuratedGrid listings={listings} />

      <section className="mt-14 rounded-2xl border border-border/70 bg-muted/30 p-6">
        <h2 className="text-lg font-semibold">How we decide what gets curated</h2>
        <ul className="mt-3 list-disc space-y-1.5 pl-5 text-sm text-muted-foreground">
          <li>The tool works today, in a fresh browser session, without a paywall hiding the core action.</li>
          <li>We can describe who it is for and who should skip it in our own words — no thin auto-generated blurbs.</li>
          <li>We name the closest Craftisle alternative so a visitor can compare, not just leave.</li>
          <li>Outbound links stay <code className="rounded bg-muted px-1">nofollow</code>; paid placement is not offered.</li>
        </ul>
        <p className="mt-4 text-sm">
          Know a tool that belongs here?{" "}
          <Link href="/directory/submit" className="font-medium text-sky-600 hover:underline">
            Request a listing — free, no account needed
          </Link>
          .
        </p>
      </section>
    </div>
  );
}
