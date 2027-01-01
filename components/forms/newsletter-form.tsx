"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Check, Loader2 } from "lucide-react";

/**
 * 页脚 Newsletter 订阅（2027-01-01 重写）
 *
 * 之前这是脚手架残留：提交只弹一个「You submitted the following values」的 JSON 框，
 * 什么都没存。现在真实 POST /api/subscribe（落 newsletter_subscriber），
 * 幂等提交，成功/失败都有明确反馈，不跳页。
 */
export function NewsletterForm({ source = "footer" }: { source?: string }) {
  const [email, setEmail] = useState("");
  const [state, setState] = useState<"idle" | "submitting" | "done" | "error">("idle");
  const [message, setMessage] = useState("");

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const value = email.trim();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(value)) {
      setState("error");
      setMessage("Enter a valid email address.");
      return;
    }
    setState("submitting");
    setMessage("");
    try {
      const res = await fetch("/api/subscribe", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: value, source, locale: "en" }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data?.error || "Subscription failed. Please try again.");
      setState("done");
      setEmail("");
    } catch (err: any) {
      setState("error");
      setMessage(err?.message || "Subscription failed. Please try again.");
    }
  }

  if (state === "done") {
    return (
      <div className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800">
        <Check className="h-4 w-4 shrink-0" />
        You&apos;re in! We only email when there&apos;s something genuinely useful.
      </div>
    );
  }

  return (
    <form onSubmit={onSubmit} className="w-full space-y-2 sm:max-w-sm" noValidate>
      <label htmlFor="newsletter-email" className="sr-only">
        Email address
      </label>
      <Input
        id="newsletter-email"
        type="email"
        autoComplete="email"
        value={email}
        onChange={(e) => {
          setEmail(e.target.value);
          if (state === "error") {
            setState("idle");
            setMessage("");
          }
        }}
        className="rounded-full px-4"
        placeholder="you@example.com"
        aria-invalid={state === "error"}
      />
      <Button type="submit" size="sm" rounded="full" className="px-4" disabled={state === "submitting"}>
        {state === "submitting" ? (
          <>
            <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" /> Subscribing…
          </>
        ) : (
          "Subscribe"
        )}
      </Button>
      {state === "error" && message && (
        <p role="alert" className="text-xs text-rose-600">
          {message}
        </p>
      )}
      <p className="text-xs text-muted-foreground/70">No spam. Unsubscribe anytime.</p>
    </form>
  );
}
