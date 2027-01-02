"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { ThumbsUp, ThumbsDown, Check } from "lucide-react";
import { trackEvent } from "@/lib/ga-events";
import { trackClientEvent } from "@/lib/client-track";
import { ToolProblemForm } from "@/components/feedback/ToolProblemForm";

/**
 * 工具页反馈条（2027-01-01）：
 *   - 打开工具页时记一次 tool_view（GA4，同意后才上报，未同意自动 no-op）
 *   - 底部「Was this tool helpful?」👍/👎 一步即可发声；点踩再给报错/反馈入口
 *   - 纯本地状态，不阻塞任何操作
 */
export function ToolFeedbackBar({ toolId }: { toolId: string }) {
  const [vote, setVote] = useState<"up" | "down" | null>(null);

  useEffect(() => {
    trackEvent("tool_view", { tool_id: toolId });
    trackClientEvent("tool_view", { toolId });
  }, [toolId]);

  const voteWith = (value: "up" | "down") => {
    setVote(value);
    try {
      trackEvent("tool_rating", { tool_id: toolId, rating: value });
      trackClientEvent("tool_rating", { toolId, props: { rating: value } });
    } catch {
      /* analytics is best-effort */
    }
  };

  return (
    <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border bg-muted/30 px-4 py-3 text-sm">
      {vote === null ? (
        <>
          <span className="font-medium">Was this tool helpful?</span>
          <span className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => voteWith("up")}
              className="inline-flex h-8 items-center gap-1.5 rounded-full border bg-background px-3 text-sm font-medium transition-colors hover:border-emerald-300 hover:bg-emerald-50"
            >
              <ThumbsUp className="h-3.5 w-3.5" /> Yes
            </button>
            <button
              type="button"
              onClick={() => voteWith("down")}
              className="inline-flex h-8 items-center gap-1.5 rounded-full border bg-background px-3 text-sm font-medium transition-colors hover:border-rose-300 hover:bg-rose-50"
            >
              <ThumbsDown className="h-3.5 w-3.5" /> No
            </button>
          </span>
        </>
      ) : vote === "up" ? (
        <span className="inline-flex items-center gap-1.5 text-muted-foreground">
          <Check className="h-4 w-4 text-emerald-600" /> Thanks — glad it worked.
        </span>
      ) : (
        <div className="w-full space-y-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-muted-foreground">Sorry about that — tell us what went wrong so we can fix it.</span>
            <Link
              href={`/contact?topic=tool-feedback&tool=${encodeURIComponent(toolId)}`}
              className="text-xs text-muted-foreground underline underline-offset-2 hover:text-foreground"
            >
              or email us
            </Link>
          </div>
          <ToolProblemForm toolId={toolId} />
        </div>
      )}
    </div>
  );
}
