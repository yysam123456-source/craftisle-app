"use client";

import { useMemo, useState } from "react";
import { ArrowUpRight, Search, Check, X, ShieldCheck } from "lucide-react";
import Link from "next/link";

export interface CuratedItem {
  id: string;
  name: string;
  url: string;
  category: string;
  tagline: string;
  editorNote: string;
  addedAt: string;
  icon?: string;
  screenshot?: string;
  screenshotIsOg?: boolean;
  tags?: string[];
  pricing?: string;
  signupRequired?: boolean;
  browserOnly?: boolean;
  igScore?: number | null;
  igGrade?: string;
  igCheckedAt?: string;
  igBlocked?: boolean;
  altTitle?: string;
  altHref?: string;
}

function hostOf(url: string) {
  try {
    return new URL(url).hostname.replace(/^www\./, "");
  } catch {
    return url;
  }
}

function PricingBadge({ pricing }: { pricing?: string }) {
  if (!pricing) return null;
  const styles: Record<string, string> = {
    Free: "bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 border-emerald-500/20",
    Freemium: "bg-sky-500/10 text-sky-700 dark:text-sky-400 border-sky-500/20",
    "Open source": "bg-violet-500/10 text-violet-700 dark:text-violet-400 border-violet-500/20",
    "Free trial": "bg-amber-500/10 text-amber-700 dark:text-amber-400 border-amber-500/20",
  };
  return (
    <span className={`rounded-full border px-2 py-0.5 text-[11px] font-medium ${styles[pricing] || "bg-muted text-muted-foreground"}`}>
      {pricing}
    </span>
  );
}

export function CuratedGrid({ listings }: { listings: CuratedItem[] }) {
  const [query, setQuery] = useState("");
  const [cat, setCat] = useState<string>("All");

  const categories = useMemo(() => {
    const counts = new Map<string, number>();
    for (const l of listings) counts.set(l.category, (counts.get(l.category) || 0) + 1);
    return [{ key: "All", n: listings.length }, ...Array.from(counts, ([key, n]) => ({ key, n }))];
  }, [listings]);

  const items = useMemo(() => {
    const q = query.trim().toLowerCase();
    return listings.filter((l) => {
      if (cat !== "All" && l.category !== cat) return false;
      if (!q) return true;
      return [l.name, l.tagline, l.editorNote, l.category, ...(l.tags || [])].join(" ").toLowerCase().includes(q);
    });
  }, [listings, query, cat]);

  return (
    <div>
      <div className="mt-6 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-wrap gap-2">
          {categories.map((c) => (
            <button
              key={c.key}
              type="button"
              onClick={() => setCat(c.key)}
              className={`rounded-full border px-3 py-1 text-sm transition-colors ${
                cat === c.key ? "border-sky-500 bg-sky-500/10 text-sky-700 dark:text-sky-300" : "border-border text-muted-foreground hover:border-foreground/30"
              }`}
            >
              {c.key} <span className="text-xs opacity-70">{c.n}</span>
            </button>
          ))}
        </div>
        <div className="relative sm:w-64">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search curated tools…"
            className="w-full rounded-lg border border-border bg-background py-2 pl-9 pr-3 text-sm outline-none focus:border-sky-500"
          />
        </div>
      </div>

      {items.length === 0 ? (
        <p className="mt-10 text-sm text-muted-foreground">
          No curated tool matches “{query}”.{" "}
          <Link href="/directory" className="text-sky-600 hover:underline">Browse the full directory →</Link>
        </p>
      ) : (
        <div className="mt-8 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {items.map((l) => {
            const hasOg = !!l.screenshot && l.screenshotIsOg !== false;
            return (
              <article key={l.id} id={l.id} className="flex scroll-mt-24 flex-col overflow-hidden rounded-2xl border border-border/70 bg-card shadow-sm transition-shadow hover:shadow-md">
                <a href={l.url} target="_blank" rel="nofollow noopener noreferrer" className="block">
                  {hasOg ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={l.screenshot}
                      alt={`${l.name} interface screenshot`}
                      loading="lazy"
                      className="aspect-[16/10] w-full object-cover"
                    />
                  ) : (
                    <div className="flex aspect-[16/10] w-full items-center justify-center bg-gradient-to-br from-slate-100 via-sky-50 to-indigo-100 dark:from-slate-800 dark:via-slate-900 dark:to-indigo-950">
                      <span className="text-2xl font-bold tracking-tight text-slate-500 dark:text-slate-300">{l.name}</span>
                    </div>
                  )}
                </a>

                <div className="flex flex-1 flex-col p-5">
                  <div className="flex items-start gap-3">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={l.icon || `https://www.google.com/s2/favicons?domain=${encodeURIComponent(hostOf(l.url))}&sz=128`}
                      alt={`${l.name} logo`}
                      width={56}
                      height={56}
                      loading="lazy"
                      className="h-14 w-14 shrink-0 rounded-xl border border-border/60 bg-white object-contain p-1.5"
                    />
                    <div className="min-w-0 flex-1">
                      <h2 className="text-lg font-semibold leading-tight">
                        <a href={l.url} target="_blank" rel="nofollow noopener noreferrer" className="inline-flex items-center gap-1 hover:text-sky-600 hover:underline">
                          {l.name} <ArrowUpRight className="h-4 w-4 shrink-0" />
                        </a>
                      </h2>
                      <p className="mt-0.5 truncate text-xs text-muted-foreground">{hostOf(l.url)}</p>
                    </div>
                  </div>

                  <p className="mt-3 text-sm text-muted-foreground">{l.tagline}</p>

                  {l.igScore != null ? (
                    <a
                      href={`https://indexguard.craftisle.com/?url=${encodeURIComponent(l.url)}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      title={`IndexGuard automated static scan on ${l.igCheckedAt || "2027-01-02"} — click to run the same check yourself`}
                      className="mt-3 inline-flex w-fit items-center gap-1.5 rounded-full border border-emerald-500/25 bg-emerald-500/5 px-2.5 py-1 text-xs font-medium text-emerald-700 hover:bg-emerald-500/10 dark:text-emerald-400"
                    >
                      <ShieldCheck className="h-3.5 w-3.5" />
                      IndexGuard {l.igGrade || ""} · {l.igScore}/100
                    </a>
                  ) : null}

                  <div className="mt-3 flex flex-wrap items-center gap-1.5">
                    <span className="rounded-full bg-muted px-2 py-0.5 text-[11px] font-medium">{l.category}</span>
                    <PricingBadge pricing={l.pricing} />
                    <span className="inline-flex items-center gap-0.5 rounded-full border border-border px-2 py-0.5 text-[11px] text-muted-foreground">
                      {l.signupRequired ? <><X className="h-3 w-3" /> Sign-up needed</> : <><Check className="h-3 w-3" /> No sign-up</>}
                    </span>
                    <span className="inline-flex items-center rounded-full border border-border px-2 py-0.5 text-[11px] text-muted-foreground">
                      {l.browserOnly === false ? "Desktop / CLI" : "Runs in browser"}
                    </span>
                    {(l.tags || []).map((t) => (
                      <span key={t} className="rounded-full bg-sky-500/5 px-2 py-0.5 text-[11px] text-sky-700 dark:text-sky-300">
                        #{t}
                      </span>
                    ))}
                  </div>

                  <div className="mt-4 rounded-lg bg-muted/50 p-3 text-sm leading-relaxed">
                    <span className="font-semibold">Editor’s note · </span>
                    {l.editorNote}
                  </div>

                  <div className="mt-auto pt-4 text-xs text-muted-foreground">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      {l.altHref && l.altTitle ? (
                        <Link href={l.altHref} className="font-medium text-sky-600 hover:underline">
                          Closest Craftisle tool: {l.altTitle} →
                        </Link>
                      ) : (
                        <Link href="/tools" className="font-medium text-sky-600 hover:underline">
                          Browse Craftisle tools →
                        </Link>
                      )}
                      <span>Added {l.addedAt}</span>
                    </div>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
