"use client";

import { useEffect, useState } from "react";
import { Loader2 } from "lucide-react";

/**
 * 「想要一个工具」一句话需求（搜索零结果 / 找不到工具时）→ POST /api/feedback(kind=tool_request)。
 * 进 tool_request 表，作为自研工具的选题信号；prefill 会随搜索词变化自动填好。
 */
export function RequestToolForm({
  source,
  prefill = "",
  compact = false,
}: {
  source: "palette" | "tools" | "not-found" | "unknown";
  prefill?: string;
  compact?: boolean;
}) {
  const [value, setValue] = useState(prefill);
  const [email, setEmail] = useState("");
  const [state, setState] = useState<"idle" | "sending" | "done" | "error">("idle");
  const [error, setError] = useState("");
  const [refId, setRefId] = useState("");

  useEffect(() => {
    if (prefill) setValue((cur) => (cur === "" || cur === prefill ? prefill : cur));
  }, [prefill]);

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (state === "sending") return;
    const q = value.trim();
    if (q.length < 3) {
      setError("A few words is enough — e.g. “merge two videos”.");
      setState("error");
      return;
    }
    setState("sending");
    setError("");
    try {
      const res = await fetch("/api/feedback", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ kind: "tool_request", query: q, message: q, email, source }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data.id) throw new Error(data.error || "Could not send. Please try again.");
      setRefId(data.id);
      setState("done");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not send. Please try again.");
      setState("error");
    }
  }

  if (state === "done") {
    return (
      <p className="text-xs text-slate-500">
        Logged as <span className="font-mono">{refId}</span> — we build new tools from these notes.
      </p>
    );
  }

  return (
    <form onSubmit={onSubmit} className={compact ? "flex flex-wrap items-center gap-1.5" : "space-y-2"}>
      <input
        value={value}
        onChange={(e) => setValue(e.target.value)}
        maxLength={300}
        placeholder="Tell us the tool you need — e.g. “split audio by speaker”"
        aria-label="Tool you need"
        className="h-8 min-w-0 flex-1 rounded-lg border bg-background px-2.5 text-xs"
      />
      <input
        value={email}
        onChange={(e) => setEmail(e.target.value)}
        type="email"
        maxLength={200}
        placeholder="Email (optional)"
        aria-label="Email (optional)"
        className="h-8 w-36 rounded-lg border bg-background px-2.5 text-xs"
      />
      <button
        type="submit"
        disabled={state === "sending"}
        className="inline-flex h-8 items-center gap-1 rounded-lg border bg-background px-2.5 text-xs font-medium hover:border-primary/50 disabled:opacity-60"
      >
        {state === "sending" && <Loader2 className="h-3 w-3 animate-spin" />}
        Request it
      </button>
      {state === "error" && <span className="w-full text-xs text-red-600">{error}</span>}
    </form>
  );
}
