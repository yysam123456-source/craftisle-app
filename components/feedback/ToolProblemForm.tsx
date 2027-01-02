"use client";

import { useState } from "react";
import { Loader2 } from "lucide-react";

/** 工具页点「No」后的报错小表单：写一句话 + 选填邮箱 → POST /api/feedback(kind=tool_error)。 */
export function ToolProblemForm({ toolId }: { toolId: string }) {
  const [state, setState] = useState<"idle" | "sending" | "done" | "error">("idle");
  const [error, setError] = useState("");
  const [refId, setRefId] = useState("");

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (state === "sending") return;
    const fd = new FormData(e.currentTarget);
    const message = String(fd.get("message") || "").trim();
    if (message.length < 3) {
      setError("Tell us in a few words what went wrong.");
      setState("error");
      return;
    }
    setState("sending");
    setError("");
    try {
      const res = await fetch("/api/feedback", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          kind: "tool_error",
          toolId,
          message,
          email: String(fd.get("email") || ""),
          source: "tool-page",
          path: typeof location !== "undefined" ? location.pathname : "",
          ua: typeof navigator !== "undefined" ? navigator.userAgent : "",
        }),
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
      <p className="text-sm text-muted-foreground">
        Thanks — logged as <span className="font-mono">{refId}</span>. We read every report before shipping a fix.
      </p>
    );
  }

  return (
    <form onSubmit={onSubmit} className="w-full space-y-2">
      <textarea
        name="message"
        rows={2}
        maxLength={2000}
        placeholder="What went wrong? e.g. the Download button did nothing after choosing a 2 MB PNG (Chrome on Windows)"
        className="w-full rounded-lg border bg-background px-3 py-2 text-sm"
        aria-label="What went wrong"
      />
      <div className="flex flex-wrap items-center gap-2">
        <input
          name="email"
          type="email"
          maxLength={200}
          placeholder="Email for a reply (optional)"
          className="h-8 w-56 rounded-lg border bg-background px-3 text-sm"
          aria-label="Email (optional)"
        />
        <button
          type="submit"
          disabled={state === "sending"}
          className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-primary px-3 text-sm font-medium text-primary-foreground disabled:opacity-60"
        >
          {state === "sending" && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
          Send report
        </button>
        {state === "error" && <span className="text-xs text-red-600">{error}</span>}
      </div>
    </form>
  );
}
