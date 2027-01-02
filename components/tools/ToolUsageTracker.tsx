"use client";

import { useEffect } from "react";
import { trackClientEvent } from "@/lib/client-track";

/**
 * 工具交互漏斗（2027-01-01）：tool_start / tool_complete 的通用埋点，
 * 挂在 workbench 布局里，600 个工具页不用逐个改。
 *
 * - tool_start：页面加载后在 <main> 里第一次点击 / 按键 / 输入（= 用户真的动手了）
 * - tool_complete：点到了带 Copy / Download / Export / Save 字样的按钮（= 拿到了结果）
 *   取值口径是近似值（不是所有工具都有「完成」事件），但同口径可比、能出完成率。
 * 未同意 cookie / DoNotTrack 时 trackClientEvent 内部自动 no-op。
 */
const COMPLETE_LABEL = /\b(copy|download|export|save)\b/i;

export function ToolUsageTracker({ toolId }: { toolId: string }) {
  useEffect(() => {
    let started = false;
    let completed = false;

    const start = () => {
      if (started) return;
      started = true;
      trackClientEvent("tool_start", { toolId });
    };

    const inMain = (t: EventTarget | null): boolean => {
      const el = t as Element | null;
      return !!(el && typeof el.closest === "function" && el.closest("main"));
    };

    const onInteract = (e: Event) => {
      if (inMain(e.target)) start();
    };

    const onClick = (e: MouseEvent) => {
      if (!inMain(e.target)) return;
      start();
      if (completed) return;
      const el = e.target as Element;
      const btn = el.closest("button, a");
      if (!btn) return;
      const label = `${btn.textContent || ""} ${btn.getAttribute("aria-label") || ""}`.trim();
      if (COMPLETE_LABEL.test(label)) {
        completed = true;
        trackClientEvent("tool_complete", { toolId, props: { via: label.slice(0, 40) } });
      }
    };

    document.addEventListener("pointerdown", onInteract, true);
    document.addEventListener("keydown", onInteract, true);
    document.addEventListener("input", onInteract, true);
    document.addEventListener("click", onClick, true);
    return () => {
      document.removeEventListener("pointerdown", onInteract, true);
      document.removeEventListener("keydown", onInteract, true);
      document.removeEventListener("input", onInteract, true);
      document.removeEventListener("click", onClick, true);
    };
  }, [toolId]);

  return null;
}
