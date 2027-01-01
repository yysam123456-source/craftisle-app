"use client";

import { useEffect, useState } from "react";
import { Check, Loader2, X } from "lucide-react";

/**
 * 工具页底部的内联订阅条（2027-01-01，v2 方案 L1「工具完成后」订阅点）
 * - 不弹窗、不遮罩、不挡工具；只占一行，可永久关闭（localStorage）
 * - 提交走 /api/subscribe，同页内联反馈，不跳页
 */
const DISMISS_KEY = "craftisle-news-strip-dismissed";

export function ToolNewsletterStrip({ toolId }: { toolId: string }) {
  const [hidden, setHidden] = useState(true);
  const [email, setEmail] = useState("");
  const [state, setState] = useState<"idle" | "submitting" | "done" | "error">("idle");
  const [message, setMessage] = useState("");

  useEffect(() => {
    try {
      setHidden(localStorage.getItem(DISMISS_KEY) === "1");
    } catch {
      setHidden(false);
    }
  }, []);

  if (hidden) return null;

  function dismiss() {
    try {
      localStorage.setItem(DISMISS_KEY, "1");
    } catch {}
    setHidden(true);
  }

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const v = email.trim();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v)) {
      setState("error");
      setMessage("Enter a valid email address.");
      return;
    }
    setState("submitting");
    setMessage("");
    try {
      const r = await fetch("/api/subscribe", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: v, source: `tool:${toolId}`, locale: "en" }),
      });
      if (!r.ok) throw new Error("failed");
      setState("done");
    } catch {
      setState("error");
      setMessage("Subscription failed. Please try again.");
    }
  }

  return (
    <div className="mb-6 rounded-xl border border-border/70 bg-muted/40 px-4 py-3">
      {state === "done" ? (
        <div className="flex items-center gap-2 text-sm text-emerald-700" role="status">
          <Check className="h-4 w-4 shrink-0" /> You&apos;re in — check your inbox for a welcome email.
          <button type="button" onClick={dismiss} className="ml-auto text-muted-foreground hover:text-foreground" aria-label="Dismiss">
            <X className="h-4 w-4" />
          </button>
        </div>
      ) : (
        <form onSubmit={onSubmit} className="flex flex-wrap items-center gap-2" noValidate>
          <span className="text-sm font-medium">2–3 new free tools a week, one short email.</span>
          <label htmlFor="tool-news-email" className="sr-only">Email address</label>
          <input
            id="tool-news-email"
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="you@example.com"
            className="h-8 min-w-[180px] flex-1 rounded-full border bg-background px-3 text-sm sm:max-w-[240px]"
          />
          <button
            type="submit"
            disabled={state === "submitting"}
            className="inline-flex h-8 items-center gap-1 rounded-full bg-foreground px-4 text-xs font-medium text-background disabled:opacity-60"
          >
            {state === "submitting" ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : null}
            {state === "submitting" ? "Subscribing…" : "Subscribe"}
          </button>
          <button type="button" onClick={dismiss} className="ml-auto text-muted-foreground hover:text-foreground" aria-label="Dismiss newsletter box">
            <X className="h-4 w-4" />
          </button>
          {state === "error" && <p className="w-full text-xs text-red-600">{message}</p>}
        </form>
      )}
    </div>
  );
}
