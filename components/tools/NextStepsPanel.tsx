"use client";

/**
 * NextStepsPanel —— 结果区下方的「继续处理这个文件」面板。
 *
 * 这是 Filee 甜甜圈的 Web 版：不做环形（Web 无 Ctrl+拖拽手势空间，
 * 触摸端环形菜单手指遮挡是反模式），移植的是「只显示当前文件能做什么」
 * 这个信息架构。
 */
import Link from "next/link";
import { ArrowRight, Sparkles } from "lucide-react";
import { nextSteps } from "@/lib/capabilities/planner";

interface Props {
  mime: string;
  filename?: string;
  /** `{ slug: title }` built on the server (see architecture doc §2.9). */
  toolTitles?: Record<string, string>;
}

export function NextStepsPanel({ mime, filename, toolTitles = {} }: Props) {
  const steps = nextSteps(mime).filter((s) => s.tools.length > 0).slice(0, 6);
  if (!steps.length) return null;

  return (
    <div className="mt-8 rounded-xl border bg-card p-5">
      <div className="mb-3 flex items-center gap-2">
        <Sparkles className="h-4 w-4 text-blue-600" />
        <h3 className="text-sm font-semibold">Continue with this file</h3>
        <span className="text-xs text-muted-foreground">— only formats this file can become</span>
      </div>
      <div className="flex flex-wrap gap-2">
        {steps.map((s) => {
          const slug = s.tools[0];
          const title = toolTitles[slug];
          return (
            <Link
              key={s.mime}
              href={`/tools/${slug}`}
              className="inline-flex items-center gap-1.5 rounded-full border border-blue-200 bg-blue-50 px-3 py-1.5 text-sm font-medium text-blue-700 hover:bg-blue-100 dark:border-blue-900 dark:bg-blue-950/40 dark:text-blue-300"
              title={`${s.mime}${s.edge.limits?.qualityNote ? ` — ${s.edge.limits.qualityNote}` : ""}`}
            >
              {title || s.mime.split("/")[1].toUpperCase()}
              <ArrowRight className="h-3 w-3" />
            </Link>
          );
        })}
      </div>
      {filename && (
        <p className="mt-3 text-xs text-muted-foreground">
          🔒 {filename} stays in your browser across tools — no re-upload needed.
        </p>
      )}
    </div>
  );
}
