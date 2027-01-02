"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { CheckCircle2, Clock, XCircle, Search, ArrowLeft } from "lucide-react";

interface Result {
  found: boolean;
  id?: string;
  name?: string;
  url?: string;
  status?: string;
  note?: string;
  submittedAt?: string;
  score?: number | null;
  grade?: string;
  reportUrl?: string;
}

const LAST_ID_KEY = "craftisle-last-submission-id";

type Phase = "idle" | "loading" | "done" | "error";

export default function SubmissionStatusClient() {
  const [receipt, setReceipt] = useState("");
  const [phase, setPhase] = useState<Phase>("idle");
  const [error, setError] = useState("");
  const [result, setResult] = useState<Result | null>(null);

  async function lookup(raw: string) {
    const id = raw.trim();
    if (!id) {
      setError("Enter the receipt id you received after submitting.");
      setPhase("error");
      return;
    }
    setPhase("loading");
    setError("");
    try {
      const res = await fetch(`/api/directory/submission/${encodeURIComponent(id)}`);
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        if (res.status === 404) throw new Error("No submission found with that receipt id. Check for typos.");
        throw new Error(data.error || "Lookup failed. Please try again.");
      }
      setResult(data);
      setPhase("done");
    } catch (err: any) {
      setResult(null);
      setError(err?.message || "Lookup failed. Please try again.");
      setPhase("error");
    }
  }

  // ?id= 或上次提交存下的回执号，进页面直接查一次（不用用户再敲一遍）
  useEffect(() => {
    let id = "";
    try {
      id = new URLSearchParams(window.location.search).get("id") || localStorage.getItem(LAST_ID_KEY) || "";
    } catch {
      /* ignore */
    }
    if (id) {
      setReceipt(id);
      void lookup(id);
    }
  }, []);

  const status = (result?.status || "pending").toLowerCase();
  const published = status === "published";
  const accepted = status === "accepted";
  const recheckWarn = status === "recheck_warn";
  const delisted = status === "delisted";
  const rejected = status === "rejected" || delisted;
  const needsInfo = status === "needs_info";
  const good = published || accepted || recheckWarn;

  return (
    <div className="mx-auto max-w-2xl px-4 py-12">
      <Link href="/directory/submit" className="mb-6 inline-flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground">
        <ArrowLeft className="h-4 w-4" /> Back to submit
      </Link>

      <h1 className="text-3xl font-bold tracking-tight">Check submission status</h1>
      <p className="mt-2 text-muted-foreground">
        Paste the receipt id you got after submitting (it starts with <code className="rounded bg-muted px-1">subm_</code>).
      </p>

      <form
        className="mt-6 flex flex-col gap-2 sm:flex-row"
        onSubmit={(e) => {
          e.preventDefault();
          void lookup(receipt);
        }}
      >
        <div className="flex flex-1 items-center gap-2 rounded-xl border bg-background px-3">
          <Search className="h-4 w-4 shrink-0 text-muted-foreground" />
          <input
            value={receipt}
            onChange={(e) => setReceipt(e.target.value)}
            placeholder="subm_1767190000000_ab12cd"
            aria-label="Receipt id"
            className="min-w-0 flex-1 bg-transparent py-2.5 text-sm outline-none"
          />
        </div>
        <button
          type="submit"
          disabled={phase === "loading"}
          className="inline-flex h-11 items-center justify-center rounded-xl bg-primary px-5 text-sm font-semibold text-primary-foreground hover:bg-primary/90 disabled:opacity-60"
        >
          {phase === "loading" ? "Checking…" : "Check status"}
        </button>
      </form>

      {phase === "error" && error && (
        <p role="alert" className="mt-4 rounded-lg border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
          {error}
        </p>
      )}

      {phase === "done" && result?.found && (
        <div className="mt-8 rounded-xl border bg-card p-5">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Receipt</p>
              <p className="mt-0.5 truncate font-mono text-sm">{result.id}</p>
              <p className="mt-3 font-semibold">{result.name}</p>
              <p className="truncate text-sm text-muted-foreground">{result.url}</p>
            </div>
            <span
              className={`inline-flex shrink-0 items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold ${
                good
                  ? "bg-emerald-50 text-emerald-700"
                  : rejected
                    ? "bg-rose-50 text-rose-700"
                    : "bg-amber-50 text-amber-700"
              }`}
            >
              {good ? <CheckCircle2 className="h-3.5 w-3.5" /> : rejected ? <XCircle className="h-3.5 w-3.5" /> : <Clock className="h-3.5 w-3.5" />}
              {published ? "Published" : recheckWarn ? "Live — re-check warning" : delisted ? "Removed after re-check" : accepted ? "Accepted" : rejected ? "Not accepted" : needsInfo ? "Needs more info" : "In review"}
            </span>
          </div>

          <ol className="mt-5 grid gap-2 text-sm sm:grid-cols-3">
            {[
              { label: "Received", done: true },
              { label: "Automated review", done: good || rejected || needsInfo },
              { label: "Published", done: published },
            ].map((s, i) => (
              <li key={i} className={`flex items-center gap-2 rounded-lg border px-3 py-2 ${s.done ? "border-emerald-200 bg-emerald-50/50 text-emerald-800" : "text-muted-foreground"}`}>
                <span className={`h-2 w-2 rounded-full ${s.done ? "bg-emerald-500" : "bg-muted-foreground/30"}`} />
                {s.label}
              </li>
            ))}
          </ol>

          {typeof result.score === "number" && (
            <div className="mt-4 flex flex-wrap items-center gap-2 rounded-lg border bg-muted/30 px-3 py-2 text-sm">
              <span className="font-semibold">IndexGuard score: {result.score.toFixed(1)}/100{result.grade ? ` (grade ${result.grade})` : ""}</span>
              {result.reportUrl && (
                <a
                  href={result.reportUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="font-medium text-sky-600 hover:underline"
                >
                  View the full report →
                </a>
              )}
            </div>
          )}

          {result.note && (
            <div
              className={`mt-4 rounded-lg border px-3 py-2 text-sm ${
                rejected ? "border-rose-200 bg-rose-50 text-rose-800" : needsInfo ? "border-amber-200 bg-amber-50 text-amber-900" : "border-emerald-200 bg-emerald-50 text-emerald-900"
              }`}
            >
              <span className="font-semibold">Editor note: </span>
              {result.note}
            </div>
          )}

          <p className="mt-4 text-xs text-muted-foreground">
            {delisted
              ? "This listing was removed after its scheduled re-check because the page failed a must-pass check. Fix it and resubmit the same URL."
              : recheckWarn
                ? "Your listing is still live but scored lower at the last scheduled re-check. Check the note and the report above."
                : rejected
                  ? "This resource wasn't accepted. Fix the items in the note above and resubmit the same URL — it will be reviewed again automatically."
                  : needsInfo
                    ? "Reply to our email with the missing details and we will pick the review back up."
                    : accepted
                      ? "Accepted. The listing goes live with the next automated build, usually within a few minutes — the live link and badge code are in our email."
                      : "Submissions are checked automatically (usually within an hour). Keep your receipt id — it's the only thing you need to check back."}
          </p>
        </div>
      )}
    </div>
  );
}
