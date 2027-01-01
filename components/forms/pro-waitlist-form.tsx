"use client";

import { useState } from "react";
import { Loader2 } from "lucide-react";

/** Pro 候补名单表单（P3-1）：只收意向，不收钱。POST /api/pro-waitlist → 回执号。 */
export function ProWaitlistForm() {
  const [state, setState] = useState<"idle" | "sending" | "done" | "error">("idle");
  const [error, setError] = useState("");
  const [refId, setRefId] = useState("");

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (state === "sending") return;
    const fd = new FormData(e.currentTarget);
    setState("sending");
    setError("");
    try {
      const res = await fetch("/api/pro-waitlist", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: String(fd.get("email") || ""), useCase: String(fd.get("useCase") || "") }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data.id) throw new Error(data.error || "Could not save your email. Please try again.");
      setRefId(data.id);
      setState("done");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save your email. Please try again.");
      setState("error");
    }
  }

  if (state === "done") {
    return (
      <p className="text-sm">
        You&apos;re on the list — reference <span className="font-mono">{refId}</span>. Nothing changes for you today; all tools stay free.
      </p>
    );
  }

  return (
    <form onSubmit={onSubmit} className="space-y-2">
      <div className="flex flex-wrap gap-2">
        <input
          name="email"
          type="email"
          required
          maxLength={200}
          placeholder="you@example.com"
          aria-label="Email"
          className="h-9 min-w-0 flex-1 rounded-lg border bg-background px-3 text-sm"
        />
        <button
          type="submit"
          disabled={state === "sending"}
          className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-primary px-4 text-sm font-medium text-primary-foreground disabled:opacity-60"
        >
          {state === "sending" && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
          Join the waitlist
        </button>
      </div>
      <input
        name="useCase"
        maxLength={300}
        placeholder="What would you use Pro for? (optional — e.g. batch resize 200 photos)"
        aria-label="What would you use Pro for (optional)"
        className="h-9 w-full rounded-lg border bg-background px-3 text-sm"
      />
      {state === "error" && <p className="text-xs text-red-600">{error}</p>}
      <p className="text-xs text-muted-foreground">No payment details, no charge. One email when Pro opens, nothing else.</p>
    </form>
  );
}
