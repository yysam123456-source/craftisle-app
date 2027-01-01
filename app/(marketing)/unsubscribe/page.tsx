"use client";

import { useEffect, useState } from "react";

/** /unsubscribe —— 欢迎邮件/Newsletter 底部的「一键退订」落地页。只填邮箱 + 一次点击，不自动退订（防邮件扫描器误触）。 */
export default function UnsubscribePage() {
  const [email, setEmail] = useState("");
  const [state, setState] = useState<"idle" | "submitting" | "done" | "error">("idle");
  const [message, setMessage] = useState("");

  useEffect(() => {
    try {
      const e = new URLSearchParams(window.location.search).get("e");
      if (e) setEmail(e);
    } catch {}
  }, []);

  async function onSubmit(ev: React.FormEvent) {
    ev.preventDefault();
    const v = email.trim();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v)) {
      setState("error");
      setMessage("Enter the email address you subscribed with.");
      return;
    }
    setState("submitting");
    try {
      const r = await fetch("/api/unsubscribe", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: v }),
      });
      if (!r.ok) throw new Error("failed");
      setState("done");
    } catch {
      setState("error");
      setMessage("Could not unsubscribe right now. Reply to the email and we will remove you by hand.");
    }
  }

  return (
    <div className="mx-auto max-w-lg px-4 py-16 sm:px-6">
      <h1 className="text-2xl font-bold tracking-tight">Unsubscribe</h1>
      <p className="mt-2 text-sm text-muted-foreground">
        Enter your email to stop Craftisle newsletters. You will not receive another one.
      </p>
      {state === "done" ? (
        <div className="mt-6 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800" role="status">
          Done. That address has been removed from the list.
        </div>
      ) : (
        <form onSubmit={onSubmit} className="mt-6 flex flex-wrap gap-2" noValidate>
          <input
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="you@example.com"
            aria-label="Email address"
            className="min-w-[220px] flex-1 rounded-full border px-4 py-2 text-sm"
          />
          <button
            type="submit"
            disabled={state === "submitting"}
            className="rounded-full bg-foreground px-5 py-2 text-sm font-medium text-background disabled:opacity-60"
          >
            {state === "submitting" ? "Working…" : "Unsubscribe"}
          </button>
        </form>
      )}
      {state === "error" && <p className="mt-2 text-sm text-red-600">{message}</p>}
    </div>
  );
}
