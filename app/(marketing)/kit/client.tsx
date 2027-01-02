"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { ArrowRight, Check, Copy, Link2, Loader2, Save, Star } from "lucide-react";
import { useFavorites } from "@/hooks/use-favorites";
import { trackClientEvent } from "@/lib/client-track";

type SlimTool = { id: string; title: string; desc?: string; category?: string };

const FAV_KEY = "craftisle-tool-favorites";

function readFavorites(): string[] {
  try {
    const raw = localStorage.getItem(FAV_KEY);
    const arr = raw ? JSON.parse(raw) : [];
    return Array.isArray(arr) ? arr.map(String) : [];
  } catch {
    return [];
  }
}

/** 把 slug 从路径里取出来：/kit/<slug>；/kit 或 /kit/ 视为「创建」模式 */
function slugFromPath(pathname: string): string | null {
  const m = pathname.match(/^\/kit\/([a-z0-9]{6,24})\/?$/);
  return m ? m[1] : null;
}

export function KitClient() {
  const [mode, setMode] = useState<"loading" | "create" | "view">("loading");
  const [slug, setSlug] = useState<string | null>(null);

  useEffect(() => {
    const s = slugFromPath(window.location.pathname);
    setSlug(s);
    setMode(s ? "view" : "create");
  }, []);

  if (mode === "loading") {
    return <div className="container mx-auto max-w-3xl px-4 py-16 text-sm text-muted-foreground">Loading…</div>;
  }
  return slug ? <KitView slug={slug} /> : <KitCreate />;
}

/* ───────────────────────── 查看别人的 kit ───────────────────────── */
function KitView({ slug }: { slug: string }) {
  const [state, setState] = useState<"loading" | "ready" | "missing" | "error">("loading");
  const [title, setTitle] = useState("");
  const [ids, setIds] = useState<string[]>([]);
  const [tools, setTools] = useState<Record<string, SlimTool>>({});
  const [savedCount, setSavedCount] = useState<number | null>(null);

  useEffect(() => {
    let alive = true;
    (async () => {
      try {
        const res = await fetch(`/api/kit/${slug}`);
        if (res.status === 404) {
          if (alive) setState("missing");
          return;
        }
        if (!res.ok) throw new Error("load failed");
        const data = await res.json();
        if (!alive) return;
        setTitle(data.title || "Shared tool kit");
        setIds(Array.isArray(data.toolIds) ? data.toolIds : []);
        setState("ready");
        fetch("/data/tool-index.json")
          .then((r) => (r.ok ? r.json() : []))
          .then((list: SlimTool[]) => {
            if (!alive || !Array.isArray(list)) return;
            const map: Record<string, SlimTool> = {};
            for (const t of list) map[t.id] = { id: t.id, title: t.title, desc: t.desc, category: t.category };
            setTools(map);
          })
          .catch(() => {});
      } catch {
        if (alive) setState("error");
      }
    })();
    return () => {
      alive = false;
    };
  }, [slug]);

  function saveAll() {
    const mine = new Set(readFavorites());
    let added = 0;
    for (const id of ids) {
      if (!mine.has(id)) {
        mine.add(id);
        added += 1;
      }
    }
    try {
      localStorage.setItem(FAV_KEY, JSON.stringify([...mine]));
    } catch {
      /* ignore */
    }
    setSavedCount(added);
  }

  if (state === "loading") {
    return <div className="container mx-auto max-w-3xl px-4 py-16 text-sm text-muted-foreground">Loading kit…</div>;
  }
  if (state === "missing") {
    return (
      <div className="container mx-auto max-w-3xl px-4 py-16">
        <h1 className="text-2xl font-bold">This kit doesn&apos;t exist</h1>
        <p className="mt-2 text-muted-foreground">The link may be mistyped or the kit was removed.</p>
        <Link href="/tools" className="mt-6 inline-flex items-center gap-1.5 font-medium text-primary hover:underline">
          Browse all tools <ArrowRight className="h-4 w-4" />
        </Link>
      </div>
    );
  }
  if (state === "error") {
    return (
      <div className="container mx-auto max-w-3xl px-4 py-16">
        <h1 className="text-2xl font-bold">Couldn&apos;t load this kit</h1>
        <p className="mt-2 text-muted-foreground">Please refresh and try again.</p>
      </div>
    );
  }

  return (
    <div className="container mx-auto max-w-3xl px-4 py-10">
      <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Shared tool kit</p>
      <h1 className="mt-1 text-3xl font-bold tracking-tight">{title}</h1>
      <p className="mt-2 text-muted-foreground">
        {ids.length} tool{ids.length === 1 ? "" : "s"} · picked by another Craftisle user
      </p>

      <div className="mt-5 flex flex-wrap items-center gap-3">
        <button
          type="button"
          onClick={saveAll}
          className="inline-flex h-10 items-center gap-2 rounded-xl bg-primary px-4 text-sm font-semibold text-primary-foreground hover:bg-primary/90"
        >
          {savedCount === null ? <Save className="h-4 w-4" /> : <Check className="h-4 w-4" />}
          {savedCount === null ? "Save all to my favorites" : savedCount > 0 ? `Saved ${savedCount} new tool${savedCount === 1 ? "" : "s"}` : "Already in your favorites"}
        </button>
        <Link href="/favorites" className="text-sm font-medium text-primary hover:underline">
          View my favorites →
        </Link>
      </div>

      <div className="mt-8 grid gap-3 sm:grid-cols-2">
        {ids.map((id) => {
          const t = tools[id];
          return (
            <Link
              key={id}
              href={`/tools/${id}`}
              className="flex items-center justify-between gap-3 rounded-xl border bg-card px-4 py-3 transition-colors hover:border-primary/40 hover:bg-muted/40"
            >
              <span className="min-w-0">
                <span className="block truncate font-medium">{t?.title ?? id}</span>
                {t?.desc && <span className="block truncate text-xs text-muted-foreground">{t.desc}</span>}
              </span>
              <ArrowRight className="h-4 w-4 shrink-0 text-muted-foreground" />
            </Link>
          );
        })}
      </div>
    </div>
  );
}

/* ───────────────────────── 创建分享 ───────────────────────── */
function KitCreate() {
  const { favorites, isReady } = useFavorites();
  const [title, setTitle] = useState("My tool kit");
  const [phase, setPhase] = useState<"idle" | "saving" | "done" | "error">("idle");
  const [error, setError] = useState("");
  const [url, setUrl] = useState("");
  const [copied, setCopied] = useState(false);
  const [tools, setTools] = useState<Record<string, SlimTool>>({});
  const ids = useMemo(() => [...favorites], [favorites]);

  useEffect(() => {
    fetch("/data/tool-index.json")
      .then((r) => (r.ok ? r.json() : []))
      .then((list: SlimTool[]) => {
        if (!Array.isArray(list)) return;
        const map: Record<string, SlimTool> = {};
        for (const t of list) map[t.id] = { id: t.id, title: t.title, desc: t.desc, category: t.category };
        setTools(map);
      })
      .catch(() => {});
  }, []);

  async function create() {
    setPhase("saving");
    setError("");
    try {
      const res = await fetch("/api/kit", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ title, toolIds: ids }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data?.error || "Could not create the link.");
      setUrl(`${window.location.origin}${data.url}`);
      setPhase("done");
      trackClientEvent("kit_create", { props: { count: Array.isArray(ids) ? ids.length : 0 } });
    } catch (err: any) {
      setError(err?.message || "Could not create the link.");
      setPhase("error");
    }
  }

  if (!isReady) return <div className="container mx-auto max-w-3xl px-4 py-16 text-sm text-muted-foreground">Loading…</div>;

  return (
    <div className="container mx-auto max-w-3xl px-4 py-10">
      <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Share</p>
      <h1 className="mt-1 text-3xl font-bold tracking-tight">Share your tool kit</h1>
      <p className="mt-2 text-muted-foreground">
        Turn the tools you&apos;ve starred into one read-only link. Anyone who opens it can save the whole kit in one click — no sign-up needed.
      </p>

      {ids.length === 0 ? (
        <div className="mt-8 rounded-xl border border-dashed p-8 text-center">
          <Star className="mx-auto h-8 w-8 text-muted-foreground/50" />
          <p className="mt-3 font-medium">No saved tools yet</p>
          <p className="mt-1 text-sm text-muted-foreground">Star a few tools first, then come back to share them as a kit.</p>
          <Link href="/tools" className="mt-5 inline-flex items-center gap-1.5 rounded-xl bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground hover:bg-primary/90">
            Browse tools <ArrowRight className="h-4 w-4" />
          </Link>
        </div>
      ) : phase === "done" ? (
        <div className="mt-8 rounded-xl border bg-card p-5">
          <p className="font-semibold">Your kit is live</p>
          <div className="mt-3 flex flex-wrap items-center gap-2">
            <code className="min-w-0 flex-1 truncate rounded-lg bg-muted px-3 py-2 text-sm">{url}</code>
            <button
              type="button"
              onClick={() => {
                navigator.clipboard?.writeText(url).then(() => {
                  setCopied(true);
                  setTimeout(() => setCopied(false), 1600);
                }).catch(() => {});
              }}
              className="inline-flex h-9 items-center gap-1.5 rounded-lg border bg-background px-3 text-sm font-medium hover:bg-muted"
            >
              {copied ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
              {copied ? "Copied" : "Copy link"}
            </button>
            <a href={url} className="inline-flex h-9 items-center gap-1.5 rounded-lg border bg-background px-3 text-sm font-medium hover:bg-muted">
              <Link2 className="h-4 w-4" /> Open
            </a>
          </div>
          <p className="mt-3 text-xs text-muted-foreground">Anyone with this link can view the kit and save its tools to their own favorites.</p>
        </div>
      ) : (
        <>
          <div className="mt-6">
            <label htmlFor="kit-title" className="text-sm font-medium">Kit name</label>
            <input
              id="kit-title"
              value={title}
              maxLength={80}
              onChange={(e) => setTitle(e.target.value)}
              className="mt-1.5 w-full rounded-xl border bg-background px-3 py-2.5 text-sm outline-none focus:border-primary/50"
            />
          </div>

          <div className="mt-6">
            <p className="text-sm font-medium">Tools in this kit ({ids.length})</p>
            <div className="mt-2 grid gap-2 sm:grid-cols-2">
              {ids.map((id) => {
                const t = tools[id];
                return (
                  <Link key={id} href={`/tools/${id}`} className="flex items-center justify-between gap-2 rounded-xl border bg-card px-3 py-2 text-sm hover:border-primary/40">
                    <span className="truncate">{t?.title ?? id}</span>
                    <Star className="h-3.5 w-3.5 shrink-0 fill-amber-400 text-amber-500" />
                  </Link>
                );
              })}
            </div>
          </div>

          <button
            type="button"
            onClick={create}
            disabled={phase === "saving"}
            className="mt-6 inline-flex h-10 items-center gap-2 rounded-xl bg-primary px-5 text-sm font-semibold text-primary-foreground hover:bg-primary/90 disabled:opacity-60"
          >
            {phase === "saving" ? <Loader2 className="h-4 w-4 animate-spin" /> : <Link2 className="h-4 w-4" />}
            {phase === "saving" ? "Creating…" : "Create share link"}
          </button>
          {phase === "error" && error && (
            <p role="alert" className="mt-3 text-sm text-rose-600">{error}</p>
          )}
        </>
      )}
    </div>
  );
}
