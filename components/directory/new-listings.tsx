import Link from "next/link";
import { ArrowRight, ArrowUpRight, BadgeCheck } from "lucide-react";
import listingsData from "@/data/new-listings.json";
import { getToolMeta } from "@/lib/tools";

/**
 * 「新收录」区（2027-01-01，v2 方案 P1-5）
 *
 * 数据源 data/new-listings.json —— 每条都是人工过审的第三方工具，
 * 必须带编辑点评（谁适合 / 谁不适合 / 站内最接近的替代工具），
 * 这是反薄内容规则（方案 8.3）对收录页的硬要求，不是可选装饰。
 * 出站链接一律 rel="nofollow noopener"（免费收录也不给可传递权重）。
 */
export interface NewListing {
  id: string;
  name: string;
  url: string;
  category: string;
  tagline: string;
  editorNote: string;
  altTool?: string;
  addedAt: string;
  icon?: string;
  screenshot?: string;
  tags?: string[];
  pricing?: string;
  signupRequired?: boolean;
  browserOnly?: boolean;
  /** IndexGuard 单页扫描得分（2027-01-02 起随 Curated 卡片展示；站点拦截自动扫描的条目为空） */
  igScore?: number | null;
  igGrade?: string;
  igCheckedAt?: string;
  igBlocked?: boolean;
}

export function getNewListings(): NewListing[] {
  return ((listingsData as { listings?: NewListing[] }).listings || []).slice();
}

export function NewListings({ limit = 5 }: { limit?: number }) {
  const all = getNewListings();
  const items = all.slice(0, limit);
  if (!items.length) return null;

  return (
    <section className="relative border-t border-border/40 py-10">
      <div className="container mx-auto px-4 sm:px-6 lg:px-8">
        <div className="mb-7 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <div className="mb-3 inline-flex items-center gap-2 rounded-full border border-sky-500/15 bg-sky-500/5 px-4 py-1.5 text-sm font-medium text-sky-600 dark:text-sky-400">
              <BadgeCheck className="h-3.5 w-3.5" /> Curated by editors
            </div>
            <h2 className="text-2xl font-bold tracking-tight sm:text-3xl">
              Curated{" "}
              <span className="bg-gradient-to-r from-sky-600 to-indigo-500 bg-clip-text text-transparent">Tools</span>
            </h2>
            <p className="mt-2 text-sm text-muted-foreground">
              Hand-checked third-party tools — each with a note on who it is for, who should skip it, and the closest Craftisle alternative.
            </p>
          </div>
          <div className="flex shrink-0 flex-wrap items-center gap-3">
            <Link
              href="/directory/submit"
              className="inline-flex items-center gap-1.5 rounded-lg bg-primary px-3.5 py-2 text-sm font-medium text-primary-foreground hover:opacity-90"
            >
              Request a listing <ArrowRight className="h-4 w-4" />
            </Link>
            <Link href="/directory/curated" className="inline-flex items-center text-sm font-medium text-sky-600 hover:underline">
              All curated tools <ArrowRight className="ml-1.5 h-4 w-4" />
            </Link>
          </div>
        </div>

        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {items.map((l) => {
            const alt = l.altTool ? getToolMeta(l.altTool) : null;
            return (
              <article key={l.id} className="flex h-full flex-col rounded-xl border border-border/70 bg-card p-5">
                <div className="flex items-center gap-2 text-xs text-muted-foreground">
                  <span className="rounded-full bg-muted px-2 py-0.5">{l.category}</span>
                  <span>Added {l.addedAt}</span>
                </div>
                <h3 className="mt-2 text-base font-semibold leading-snug">
                  <a
                    href={l.url}
                    target="_blank"
                    rel="nofollow noopener noreferrer"
                    className="inline-flex items-center gap-1 hover:text-sky-600 hover:underline"
                  >
                    {l.name} <ArrowUpRight className="h-3.5 w-3.5" />
                  </a>
                </h3>
                <p className="mt-1.5 text-sm text-muted-foreground">{l.tagline}</p>
                <p className="mt-3 flex-1 text-sm leading-relaxed">{l.editorNote}</p>
                {l.altTool && alt ? (
                  <Link href={`/tools/${l.altTool}`} className="mt-3 inline-flex text-xs font-medium text-sky-600 hover:underline">
                    Closest Craftisle tool: {alt.title} →
                  </Link>
                ) : null}
              </article>
            );
          })}
        </div>
      </div>
    </section>
  );
}
