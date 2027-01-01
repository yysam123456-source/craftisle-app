"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { ArrowRight, Clock, FileText, Star } from "lucide-react";
import { useFavorites } from "@/hooks/use-favorites";
import { useRecentlyUsed } from "@/hooks/use-recently-used";
import { NewsletterForm } from "@/components/forms/newsletter-form";

interface Submission {
  id: string;
  name: string;
  url: string;
  at: number;
}

interface ToolSlim {
  id: string;
  title: string;
  category?: string;
}

const SUBS_KEY = "craftisle-my-submissions";

function readSubmissions(): Submission[] {
  try {
    const raw = localStorage.getItem(SUBS_KEY);
    const arr = raw ? JSON.parse(raw) : [];
    return Array.isArray(arr) ? arr : [];
  } catch {
    return [];
  }
}

/** 一行标题 + 数量 + 最多 6 个 chip + 详情链接 */
function Section({
  icon,
  title,
  count,
  href,
  cta,
  children,
}: {
  icon: React.ReactNode;
  title: string;
  count: number;
  href?: string;
  cta?: string;
  children: React.ReactNode;
}) {
  return (
    <section className="rounded-2xl border bg-card p-5">
      <div className="flex items-center justify-between gap-3">
        <h2 className="flex items-center gap-2 text-base font-semibold">
          {icon}
          {title}
          <span className="rounded-full bg-muted px-2 py-0.5 text-xs font-medium text-muted-foreground">{count}</span>
        </h2>
        {href && (
          <Link href={href} className="inline-flex items-center gap-1 text-sm font-medium text-primary hover:underline">
            {cta ?? "View all"} <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        )}
      </div>
      <div className="mt-3">{children}</div>
    </section>
  );
}

export function MyClient() {
  const { favorites, isReady: favReady, toggle } = useFavorites();
  const { recent, isReady: recReady } = useRecentlyUsed();
  const [subs, setSubs] = useState<Submission[]>([]);
  const [subsReady, setSubsReady] = useState(false);
  const [tools, setTools] = useState<Record<string, ToolSlim>>({});
  const [statuses, setStatuses] = useState<Record<string, string>>({});

  useEffect(() => {
    setSubs(readSubmissions());
    setSubsReady(true);
    fetch("/data/tool-index.json")
      .then((r) => (r.ok ? r.json() : []))
      .then((list: ToolSlim[]) => {
        if (!Array.isArray(list)) return;
        const map: Record<string, ToolSlim> = {};
        for (const t of list) map[t.id] = t;
        setTools(map);
      })
      .catch(() => {});
  }, []);

  // 我的投稿：进来就逐个查一次当前状态（只查回执号，不回传邮箱）
  useEffect(() => {
    if (!subsReady || subs.length === 0) return;
    let alive = true;
    subs.slice(0, 8).forEach((s) => {
      fetch(`/api/directory/submission/${encodeURIComponent(s.id)}`)
        .then((r) => (r.ok ? r.json() : null))
        .then((d) => {
          if (alive && d?.found) setStatuses((prev) => ({ ...prev, [s.id]: d.status || "pending" }));
        })
        .catch(() => {});
    });
    return () => {
      alive = false;
    };
  }, [subs, subsReady]);

  const favIds = [...favorites];
  const recentIds = recent.slice(0, 8);
  const title = (id: string) => tools[id]?.title ?? id;

  return (
    <div className="container mx-auto max-w-4xl px-4 py-10">
      <h1 className="text-3xl font-bold tracking-tight">My toolkit</h1>
      <p className="mt-2 text-muted-foreground">
        Everything here lives in this browser only — no account, no upload. Use share links to move a set of tools between devices.
      </p>

      <div className="mt-8 space-y-5">
        <Section
          icon={<Star className="h-4 w-4 text-amber-500" />}
          title="Saved tools"
          count={favReady ? favIds.length : 0}
          href="/favorites"
        >
          {favReady && favIds.length === 0 ? (
            <p className="text-sm text-muted-foreground">
              Nothing saved yet. Tap “Save” on any tool — or{" "}
              <Link href="/tools" className="font-medium text-primary hover:underline">browse tools</Link>.
            </p>
          ) : (
            <div className="flex flex-wrap gap-2">
              {favIds.slice(0, 12).map((id) => (
                <span key={id} className="inline-flex items-center gap-1 rounded-full border bg-background pl-3 pr-1 text-sm">
                  <Link href={`/tools/${id}`} className="py-1 hover:underline">{title(id)}</Link>
                  <button
                    type="button"
                    onClick={() => toggle(id)}
                    aria-label={`Remove ${title(id)} from favorites`}
                    className="rounded-full px-1.5 py-0.5 text-xs text-muted-foreground hover:bg-muted"
                  >
                    ×
                  </button>
                </span>
              ))}
              {favIds.length > 12 && (
                <Link href="/favorites" className="self-center text-xs text-primary hover:underline">+{favIds.length - 12} more</Link>
              )}
            </div>
          )}
        </Section>

        <Section
          icon={<Clock className="h-4 w-4 text-sky-500" />}
          title="Recently used"
          count={recReady ? recent.length : 0}
          href="/recent"
        >
          {recReady && recentIds.length === 0 ? (
            <p className="text-sm text-muted-foreground">No recent tools yet — open a tool and it will show up here.</p>
          ) : (
            <div className="flex flex-wrap gap-2">
              {recentIds.map((id) => (
                <Link key={id} href={`/tools/${id}`} className="rounded-full border bg-background px-3 py-1 text-sm hover:border-primary/40">
                  {title(id)}
                </Link>
              ))}
            </div>
          )}
        </Section>

        <Section icon={<FileText className="h-4 w-4 text-violet-500" />} title="My submissions" count={subsReady ? subs.length : 0}>
          {subsReady && subs.length === 0 ? (
            <p className="text-sm text-muted-foreground">
              You haven&apos;t submitted a resource yet.{" "}
              <Link href="/directory/submit" className="font-medium text-primary hover:underline">Submit one free →</Link>
            </p>
          ) : (
            <ul className="space-y-2">
              {subs.slice(0, 8).map((s) => {
                const status = statuses[s.id] || "pending";
                const label = status === "published" || status === "approved" ? "Published" : status === "rejected" ? "Not accepted" : "In review";
                return (
                  <li key={s.id} className="flex items-center justify-between gap-3 rounded-lg border px-3 py-2 text-sm">
                    <span className="min-w-0 truncate">
                      <span className="font-medium">{s.name}</span>
                      <span className="ml-2 hidden truncate text-xs text-muted-foreground sm:inline">{s.id}</span>
                    </span>
                    <Link href={`/directory/submit/status?id=${encodeURIComponent(s.id)}`} className="shrink-0 text-xs font-medium text-primary hover:underline">
                      {label} →
                    </Link>
                  </li>
                );
              })}
            </ul>
          )}
        </Section>

        <Section icon={<ArrowRight className="h-4 w-4 text-emerald-500" />} title="Share or move your toolkit" count={favReady ? favIds.length : 0} href="/kit" cta="Share as a link">
          <p className="text-sm text-muted-foreground">
            Create a read-only link like <code className="rounded bg-muted px-1">/kit/abc123</code> — open it on another device (or send it to a friend) to save the same tools in one click.
          </p>
        </Section>

        <section className="rounded-2xl border bg-card p-5">
          <h2 className="text-base font-semibold">Email updates</h2>
          <p className="mt-1 text-sm text-muted-foreground">One short email when there are genuinely new tools. No spam, unsubscribe anytime.</p>
          <div className="mt-3">
            <NewsletterForm source="my" />
          </div>
        </section>
      </div>
    </div>
  );
}
