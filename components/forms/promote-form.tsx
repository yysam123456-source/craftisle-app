"use client";

import { useState } from "react";
import { Loader2 } from "lucide-react";

const PACKAGES = [
  { id: "featured-listing", name: "Featured listing", price: "$29 / month" },
  { id: "priority-review", name: "Priority review", price: "$19 one-off" },
  { id: "homepage-spotlight", name: "Homepage spotlight", price: "$79 / month" },
];

/** 推广意向表单（P2-4）：提交到 /api/promote 入库，成功后就地给出回执号。 */
export function PromoteForm() {
  const [pkg, setPkg] = useState("featured-listing");
  const [state, setState] = useState<"idle" | "sending" | "done" | "error">("idle");
  const [error, setError] = useState("");
  const [ref, setRef] = useState("");

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (state === "sending") return;
    const fd = new FormData(e.currentTarget);
    const body = {
      package: pkg,
      name: String(fd.get("name") || ""),
      url: String(fd.get("url") || ""),
      email: String(fd.get("email") || ""),
      message: String(fd.get("message") || ""),
    };
    setState("sending");
    setError("");
    try {
      const res = await fetch("/api/promote", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data.id) throw new Error(data.error || "Could not send. Please try again.");
      setRef(data.id);
      setState("done");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not send. Please try again.");
      setState("error");
    }
  }

  if (state === "done") {
    return (
      <div className="rounded-xl border border-emerald-200 bg-emerald-50/60 p-5 text-sm dark:border-emerald-900/50 dark:bg-emerald-950/30">
        <p className="text-base font-semibold">Request received — reference <span className="font-mono">{ref}</span></p>
        <p className="mt-2 text-muted-foreground">
          We reply within one business day with availability, an invoice and a start date. Nothing is charged until you confirm.
        </p>
      </div>
    );
  }

  return (
    <form onSubmit={onSubmit} className="space-y-4 rounded-xl border bg-card p-5">
      <fieldset>
        <legend className="text-sm font-medium">1. Choose a placement</legend>
        <div className="mt-2 grid gap-2 sm:grid-cols-3">
          {PACKAGES.map((p) => (
            <label key={p.id} className={`cursor-pointer rounded-lg border p-3 text-sm ${pkg === p.id ? "border-primary bg-primary/5" : "hover:bg-muted/40"}`}>
              <input type="radio" name="package" value={p.id} checked={pkg === p.id} onChange={() => setPkg(p.id)} className="sr-only" />
              <span className="block font-semibold">{p.name}</span>
              <span className="block text-muted-foreground">{p.price}</span>
            </label>
          ))}
        </div>
      </fieldset>
      <div className="grid gap-4 sm:grid-cols-2">
        <label className="block text-sm">
          <span className="font-medium">Product / tool name</span>
          <input name="name" required maxLength={120} className="mt-1 w-full rounded-lg border bg-background px-3 py-2" placeholder="Acme PDF Helper" />
        </label>
        <label className="block text-sm">
          <span className="font-medium">Product URL</span>
          <input name="url" type="url" required maxLength={300} className="mt-1 w-full rounded-lg border bg-background px-3 py-2" placeholder="https://example.com" />
        </label>
      </div>
      <label className="block text-sm">
        <span className="font-medium">Contact email</span>
        <input name="email" type="email" required maxLength={200} className="mt-1 w-full rounded-lg border bg-background px-3 py-2" placeholder="you@example.com" />
      </label>
      <label className="block text-sm">
        <span className="font-medium">Anything we should know <span className="text-muted-foreground">(optional)</span></span>
        <textarea name="message" rows={3} maxLength={1000} className="mt-1 w-full rounded-lg border bg-background px-3 py-2" placeholder="Desired start date, target category, questions…" />
      </label>
      {state === "error" && <p className="text-sm text-red-600">{error}</p>}
      <button type="submit" disabled={state === "sending"} className="inline-flex items-center gap-2 rounded-lg bg-primary px-4 py-2 text-sm font-medium text-primary-foreground disabled:opacity-60">
        {state === "sending" && <Loader2 className="h-4 w-4 animate-spin" />}
        Send request
      </button>
      <p className="text-xs text-muted-foreground">No payment is taken here. We confirm availability and send an invoice first.</p>
    </form>
  );
}
