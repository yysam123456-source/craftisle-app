"use client";

import { useRef, useState } from "react";
import { trackClientEvent } from "@/lib/client-track";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { ArrowLeft, Send, CheckCircle, Check } from "lucide-react";

const CATEGORIES = [
  "AI Tools",
  "Development Tools",
  "Design Tools",
  "Productivity",
  "Communication",
  "File Storage",
  "Self-Hosted",
  "API & Data",
  "Other",
];

const CHECKS = [
  "The page loads today in a fresh browser — no login wall, paywall or “coming soon” screen.",
  "It does something useful for free, or has a genuinely usable free tier (a free trial alone is not enough).",
  "Not a thin AI wrapper or an auto-generated clone — a real tool with its own interface.",
  "A direct link to the tool itself, not a homepage that buries it under menus.",
];

/**
 * Request a listing（2027-01-02 按 issue 12 规格重建）
 *
 * 规格要点：Curated Tools 是人工核验的收录列表；投稿表单在旧字段之外只加一个可选的
 * 「logo / 截图 URL」。页面写清收录硬标准、审核流程、去哪看结果，且不再承诺 dofollow。
 * 性能约束沿用旧实现（2026-12-29 INP 696ms 事故）：非受控表单（FormData 取值），
 * 打字期间零 setState、零重渲染，表单也不再套 backdrop-blur 玻璃卡。
 */
export default function SubmitResourcePage() {
  const router = useRouter();
  const [submitted, setSubmitted] = useState(false);
  const submitStarted = useRef(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [sentName, setSentName] = useState("");
  const [sentId, setSentId] = useState("");
  const [copied, setCopied] = useState(false);

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const formEl = e.currentTarget;
    const fd = new FormData(formEl);
    const payload = {
      name: String(fd.get("name") ?? "").trim(),
      url: String(fd.get("url") ?? "").trim(),
      description: String(fd.get("description") ?? "").trim(),
      category: String(fd.get("category") ?? "").trim(),
      githubUrl: String(fd.get("githubUrl") ?? "").trim(),
      assetUrl: String(fd.get("assetUrl") ?? "").trim(),
      email: String(fd.get("email") ?? "").trim(),
    };

    setError("");
    if (!submitStarted.current) {
      submitStarted.current = true;
      trackClientEvent("submit_start", { props: { src: "directory" } });
    }
    if (!payload.name || !payload.url) {
      setError("Tool name and URL are required.");
      return;
    }
    setLoading(true);
    try {
      const res = await fetch("/api/directory/submit", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        throw new Error(data.error || "Request failed");
      }
      const data = await res.json().catch(() => ({}));
      setSentName(payload.name);
      setSentId(typeof data?.id === "string" ? data.id : "");
      try {
        if (data?.id) {
          localStorage.setItem("craftisle-last-submission-id", String(data.id));
          // /my「我的投稿」列表：只存回执号 + 名称 + 链接 + 时间，最多 20 条
          const key = "craftisle-my-submissions";
          const prev = JSON.parse(localStorage.getItem(key) || "[]");
          const list = Array.isArray(prev) ? prev : [];
          const next = [{ id: String(data.id), name: payload.name, url: payload.url, at: Date.now() }, ...list.filter((x: any) => x?.id !== data.id)].slice(0, 20);
          localStorage.setItem(key, JSON.stringify(next));
        }
      } catch {
        /* ignore */
      }
      setSubmitted(true);
    } catch (err: any) {
      setError(err.message || "Request failed. Please try again.");
    } finally {
      setLoading(false);
    }
  }

  if (submitted) {
    return (
      <div className="max-w-2xl mx-auto px-4 py-20 text-center">
        <CheckCircle className="w-16 h-16 text-green-500 mx-auto mb-6" />
        <h1 className="text-3xl font-bold mb-4">Request received</h1>
        <p className="text-muted-foreground mb-4 max-w-lg mx-auto">
          Thanks — <strong>{sentName}</strong> is queued for review. An automated IndexGuard scan runs
          right away, then an editor installs the tool and decides whether it gets a Curated Tools card.
          {sentId ? " We email the decision to the address you gave us." : ""}
        </p>
        {sentId && (
          <div className="mx-auto mb-8 max-w-md rounded-xl border bg-muted/30 px-4 py-3 text-left">
            <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Your receipt id</p>
            <div className="mt-1 flex items-center justify-between gap-2">
              <code className="truncate font-mono text-sm">{sentId}</code>
              <button
                type="button"
                onClick={() => {
                  navigator.clipboard?.writeText(sentId).then(() => {
                    setCopied(true);
                    setTimeout(() => setCopied(false), 1600);
                  }).catch(() => {});
                }}
                className="shrink-0 rounded-md border bg-background px-2.5 py-1 text-xs font-medium hover:bg-muted"
              >
                {copied ? "Copied" : "Copy"}
              </button>
            </div>
            <p className="mt-2 text-xs text-muted-foreground">
              Save this — it is all you need to check review status, no account required.
            </p>
          </div>
        )}
        <div className="flex flex-wrap gap-4 justify-center">
          {sentId && (
            <button
              onClick={() => router.push(`/directory/submit/status?id=${encodeURIComponent(sentId)}`)}
              className="px-6 py-2 bg-primary text-primary-foreground rounded-lg hover:opacity-90"
            >
              Check status
            </button>
          )}
          <Link
            href="/directory/curated"
            className="px-6 py-2 border rounded-lg hover:bg-muted/50"
          >
            Browse Curated Tools
          </Link>
          <button
            onClick={() => setSubmitted(false)}
            className="px-6 py-2 border rounded-lg hover:bg-muted/50"
          >
            Request another
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-5xl px-4 py-10 sm:px-6 lg:px-8">
      <nav aria-label="Breadcrumb" className="flex items-center gap-1.5 text-sm text-muted-foreground">
        <Link href="/directory" className="inline-flex items-center gap-1 hover:text-foreground">
          <ArrowLeft className="h-4 w-4" /> Directory
        </Link>
        <span aria-hidden>/</span>
        <Link href="/directory/curated" className="hover:text-foreground">Curated Tools</Link>
        <span aria-hidden>/</span>
        <span className="text-foreground">Request a listing</span>
      </nav>

      <div className="mt-4">
        <h1 className="text-3xl font-bold tracking-tight sm:text-4xl">Request a listing</h1>
        <p className="mt-2 max-w-2xl text-muted-foreground">
          Curated Tools is our hand-checked list of free and open-source tools. Tell us about a tool —
          the form takes about a minute, no account needed. Listing is free; outbound links are{" "}
          <code className="rounded bg-muted px-1 text-xs">nofollow</code>, so there is no link to buy.
        </p>
      </div>

      <div className="mt-8 grid gap-8 lg:grid-cols-[minmax(0,1fr)_320px]">
        {/* 表单（非受控，避免打字触发重渲染） */}
        <form onSubmit={handleSubmit} className="rounded-2xl border border-border/70 bg-card p-6 shadow-sm sm:p-8">
          <div className="grid gap-5 sm:grid-cols-2">
            <div className="sm:col-span-2">
              <label className="block text-sm font-medium mb-1" htmlFor="sub-name">
                Tool name <span className="text-red-500">*</span>
              </label>
              <input
                id="sub-name"
                name="name"
                type="text"
                required
                maxLength={80}
                placeholder="e.g. DrawMini"
                className="w-full rounded-lg border border-border bg-background px-4 py-2 focus:outline-none focus:ring-2 focus:ring-sky-500/40"
              />
            </div>

            <div className="sm:col-span-2">
              <label className="block text-sm font-medium mb-1" htmlFor="sub-url">
                Direct URL <span className="text-red-500">*</span>
              </label>
              <input
                id="sub-url"
                name="url"
                type="url"
                required
                placeholder="https://… (the page where the tool actually works)"
                className="w-full rounded-lg border border-border bg-background px-4 py-2 focus:outline-none focus:ring-2 focus:ring-sky-500/40"
              />
              <p className="mt-1 text-xs text-muted-foreground">We check this exact page, so link the tool itself rather than a landing page.</p>
            </div>

            <div className="sm:col-span-2">
              <label className="block text-sm font-medium mb-1" htmlFor="sub-desc">
                One-sentence description
              </label>
              <textarea
                id="sub-desc"
                name="description"
                rows={3}
                maxLength={400}
                placeholder="What does it do, and who is it for? One or two plain sentences (at least 20 characters)."
                className="w-full resize-none rounded-lg border border-border bg-background px-4 py-2 focus:outline-none focus:ring-2 focus:ring-sky-500/40"
              />
            </div>

            <div>
              <label className="block text-sm font-medium mb-1" htmlFor="sub-cat">Main category</label>
              <select
                id="sub-cat"
                name="category"
                defaultValue=""
                className="w-full rounded-lg border border-border bg-background px-4 py-2 focus:outline-none focus:ring-2 focus:ring-sky-500/40"
              >
                <option value="">Select a category…</option>
                {CATEGORIES.map((c) => (
                  <option key={c} value={c}>{c}</option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-sm font-medium mb-1" htmlFor="sub-gh">
                GitHub URL <span className="text-muted-foreground text-xs">(optional)</span>
              </label>
              <input
                id="sub-gh"
                name="githubUrl"
                type="url"
                placeholder="https://github.com/owner/repo"
                className="w-full rounded-lg border border-border bg-background px-4 py-2 focus:outline-none focus:ring-2 focus:ring-sky-500/40"
              />
            </div>

            <div className="sm:col-span-2">
              <label className="block text-sm font-medium mb-1" htmlFor="sub-asset">
                Logo or screenshot URL <span className="text-muted-foreground text-xs">(optional)</span>
              </label>
              <input
                id="sub-asset"
                name="assetUrl"
                type="url"
                placeholder="https://…/screenshot.png"
                className="w-full rounded-lg border border-border bg-background px-4 py-2 focus:outline-none focus:ring-2 focus:ring-sky-500/40"
              />
              <p className="mt-1 text-xs text-muted-foreground">
                One image link is enough — a clean 16:10 screenshot or your logo. No image? We capture one ourselves when we review the tool.
              </p>
            </div>

            <div className="sm:col-span-2">
              <label className="block text-sm font-medium mb-1" htmlFor="sub-email">
                Your email
              </label>
              <input
                id="sub-email"
                name="email"
                type="email"
                placeholder="you@example.com"
                className="w-full rounded-lg border border-border bg-background px-4 py-2 focus:outline-none focus:ring-2 focus:ring-sky-500/40"
              />
              <p className="mt-1 text-xs text-muted-foreground">
                Used only to send you the review decision and the IndexGuard score report. Leave it blank and you can still check the receipt id here. Same email may submit up to 2 tools per day (valid entries only, 24h window).
              </p>
            </div>
          </div>

          {error && (
            <div role="alert" className="mt-5 rounded-lg border border-red-200 bg-red-50 px-4 py-2 text-sm text-red-600 dark:border-red-900/40 dark:bg-red-950/30 dark:text-red-400">
              {error}
            </div>
          )}

          <button
            type="submit"
            disabled={loading}
            className="mt-6 flex w-full items-center justify-center gap-2 rounded-lg bg-primary py-3 font-medium text-primary-foreground hover:opacity-90 disabled:opacity-50"
          >
            {loading ? "Sending request…" : (<>Request a listing <Send className="w-4 h-4" /></>)}
          </button>
          <p className="mt-3 text-center text-xs text-muted-foreground">
            Free to submit. We review every request before anything is published.
          </p>
        </form>

        {/* 右侧说明：收录硬标准 + 审核流程 */}
        <aside className="space-y-5">
          <section className="rounded-2xl border border-border/70 bg-muted/30 p-5">
            <h2 className="text-sm font-semibold uppercase tracking-wide text-muted-foreground">What we look for</h2>
            <ul className="mt-3 space-y-2.5 text-sm">
              {CHECKS.map((line) => (
                <li key={line} className="flex gap-2">
                  <Check className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
                  <span>{line}</span>
                </li>
              ))}
            </ul>
            <p className="mt-3 text-xs text-muted-foreground">
              Requests that miss these are declined with the exact reason — you can fix and resubmit.
            </p>
          </section>

          <section className="rounded-2xl border border-border/70 bg-card p-5">
            <h2 className="text-sm font-semibold uppercase tracking-wide text-muted-foreground">How review works</h2>
            <ol className="mt-3 space-y-3 text-sm">
              <li>
                <span className="font-semibold">1. Automated IndexGuard scan.</span>{" "}
                <span className="text-muted-foreground">Your page is checked across 7 layers (66 checks) — indexability, performance, structured data, AI-search readiness and more.</span>
              </li>
              <li>
                <span className="font-semibold">2. Editor hand-check.</span>{" "}
                <span className="text-muted-foreground">We open and use the tool, capture its screenshot and pricing, and write who it is for and who should skip it.</span>
              </li>
              <li>
                <span className="font-semibold">3. Decision by email.</span>{" "}
                <span className="text-muted-foreground">Accepted tools get a card on Curated Tools with your screenshot or logo, a nofollow link and the IndexGuard score. Declined requests get the fix checklist.</span>
              </li>
            </ol>
            <p className="mt-3 text-xs text-muted-foreground">
              See what an accepted card looks like on{" "}
              <Link href="/directory/curated" className="font-medium text-sky-600 hover:underline">Curated Tools</Link>.
            </p>
          </section>

          <section className="rounded-2xl border border-border/70 bg-card p-5 text-xs text-muted-foreground">
            <h2 className="text-sm font-semibold uppercase tracking-wide text-muted-foreground">Already submitted?</h2>
            <p className="mt-2">
              Check the decision with your receipt id on the{" "}
              <Link href="/directory/submit/status" className="font-medium text-sky-600 hover:underline">status page</Link>
              {" "}— no account needed. Want the full diagnostic on your own page first?{" "}
              <a
                href="https://indexguard.craftisle.com/"
                target="_blank"
                rel="noopener noreferrer"
                className="font-medium text-sky-600 hover:underline"
              >
                Run an IndexGuard scan
              </a>.
            </p>
          </section>
        </aside>
      </div>
    </div>
  );
}
