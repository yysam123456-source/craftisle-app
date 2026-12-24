"use client";

import { useCallback, useState } from "react";
import Link from "next/link";
import { UploadCloud, FileText, X, ArrowRight } from "lucide-react";
import {
  detectInputType,
  RECOMMENDED_BY_TYPE,
  type InputType,
} from "@/lib/tool-input-types";
import type { InputTypeIndex } from "@/lib/tool-input-index";
import { useFileStore } from "@/lib/file-store/context";
import { nextSteps } from "@/lib/capabilities/planner";

interface Detected {
  name: string;
  size: string;
  type: InputType | null;
  mime: string;
  tools: string[];
  /** 精选之外、同样吃这类输入的工具（来自输入类型反查索引）。 */
  more: string[];
  targets: { mime: string; tools: string[] }[];
}

function formatSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / 1024 / 1024).toFixed(1)} MB`;
}

/**
 * Universal Drop — 首页通用文件入口。
 *
 * JellyKit 的核心交互创新：用户拖入任意文件 → 自动识别类型 → 推荐可用工具。
 * 这是「先选工具再传文件」和「拖进来直接给结果」的体验代差。
 *
 * 局限（诚实写明）：现有 176 个工具组件没有统一的 initialFile prop，
 * 因此本组件不承诺「自动载入文件到工具」，而是识别后给出精准工具直达链接，
 * 并记住文件名供用户在工具页确认。完整自动载入需要逐个工具组件改造，
 * 属于 L3 工作，不在此组件范围。
 */
export function UniversalDrop({
  /** `{ slug: title }` built on the server. Presence in this map is what makes
   *  a slug "known" — the component never imports lib/tools (see §2.9). */
  toolTitles = {},
  inputTypeIndex = {},
}: {
  toolTitles?: Record<string, string>;
  /** `buildInputTypeIndex()` 的结果，服务端算好传进来（客户端不 import toolMeta）。 */
  inputTypeIndex?: InputTypeIndex;
}) {
  const { add } = useFileStore();
  const [dragging, setDragging] = useState(false);
  const [detected, setDetected] = useState<Detected | null>(null);
  const [busy, setBusy] = useState(false);

  const handleFile = useCallback(async (file?: File) => {
    if (!file) return;
    setBusy(true);
    try {
      const type = await detectInputType(file);
      const mime = file.type || "";

      // 🔒 真交出文件 —— 存进跨路由的 FileStore，工具页可直接接住
      add(file);

      // 能力图驱动：只显示这个文件真实能做的下一步（Filee 甜甜圈的信息架构）
      const steps = nextSteps(mime);
      const tools = steps.flatMap((s) => s.tools).filter((s) => Boolean(toolTitles[s]));
      const uniqueTools = [...new Set(tools)].slice(0, 6);
      // 兜底：能力图没覆盖时用旧的类型表
      const fallback = type ? RECOMMENDED_BY_TYPE[type].filter((s) => Boolean(toolTitles[s])) : [];
      const finalTools = uniqueTools.length ? uniqueTools : fallback.slice(0, 5);

      // 「更多」= 同类输入的全量反查，去掉上面已经推荐过的。
      const shown = new Set(finalTools);
      const more = type
        ? (inputTypeIndex[type] ?? []).filter((s) => !shown.has(s) && Boolean(toolTitles[s])).slice(0, 8)
        : [];

      setDetected({
        name: file.name,
        size: formatSize(file.size),
        type,
        mime,
        tools: finalTools,
        more,
        targets: steps.slice(0, 8).map((s) => ({ mime: s.mime, tools: s.tools })),
      });
    } finally {
      setBusy(false);
    }
  }, []);

  return (
    <div className="mx-auto max-w-2xl">
      <div
        onDragOver={(e) => {
          e.preventDefault();
          setDragging(true);
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={(e) => {
          e.preventDefault();
          setDragging(false);
          void handleFile(e.dataTransfer.files?.[0]);
        }}
        className={`relative rounded-2xl border-2 border-dashed p-8 text-center transition-colors ${
          dragging
            ? "border-blue-500 bg-blue-50/60"
            : "border-slate-300 bg-white/60 hover:border-blue-400"
        }`}
      >
        <input
          type="file"
          id="universal-drop-input"
          className="sr-only"
          onChange={(e) => void handleFile(e.target.files?.[0])}
        />
        <label
          htmlFor="universal-drop-input"
          className="cursor-pointer flex flex-col items-center gap-2"
        >
          <UploadCloud className="h-9 w-9 text-blue-500" />
          <span className="text-base font-semibold text-slate-800">
            {busy ? "Detecting..." : "Drop any file here — we'll find the right tool"}
          </span>
          <span className="text-sm text-slate-500">
            Images, PDF, CSV, JSON, text — or click to choose
          </span>
        </label>
      </div>

      {detected && (
        <div className="mt-4 rounded-xl border bg-white p-4 shadow-sm">
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-center gap-2 min-w-0">
              <FileText className="h-4 w-4 shrink-0 text-slate-400" />
              <div className="min-w-0">
                <p className="truncate text-sm font-medium text-slate-800">
                  {detected.name}
                </p>
                <p className="text-xs text-slate-500">
                  {detected.size}
                  {detected.type ? ` · ${detected.type} detected` : " · type not detected"}
                </p>
              </div>
            </div>
            <button
              onClick={() => setDetected(null)}
              className="rounded p-1 text-slate-400 hover:bg-slate-100"
              aria-label="Dismiss"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          {detected.tools.length > 0 ? (
            <div className="mt-3">
              <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-slate-500">
                Suggested tools
              </p>
              <div className="flex flex-wrap gap-2">
                {detected.tools.map((slug) => (
                  <Link
                    key={slug}
                    href={`/tools/${slug}`}
                    className="inline-flex items-center gap-1 rounded-full border border-blue-200 bg-blue-50 px-3 py-1.5 text-sm font-medium text-blue-700 hover:bg-blue-100"
                  >
                    {toolTitles[slug] || slug}
                    <ArrowRight className="h-3 w-3" />
                  </Link>
                ))}
              </div>
              {detected.more.length > 0 && (
                <div className="mt-3">
                  <p className="mb-1.5 text-xs font-semibold uppercase tracking-wide text-slate-500">
                    More tools that take this file
                  </p>
                  <div className="flex flex-wrap gap-1.5">
                    {detected.more.map((slug) => (
                      <Link
                        key={slug}
                        href={`/tools/${slug}`}
                        className="rounded-md border border-slate-200 bg-white px-2 py-1 text-xs text-slate-600 hover:border-slate-300 hover:text-slate-900"
                      >
                        {toolTitles[slug] || slug}
                      </Link>
                    ))}
                  </div>
                </div>
              )}
              {detected.type && (
                <p className="mt-2">
                  <Link
                    href={`/tools/input/${detected.type.toLowerCase()}`}
                    className="text-xs text-blue-600 underline underline-offset-2"
                  >
                    All {inputTypeIndex[detected.type]?.length ?? detected.tools.length}{" "}
                    {detected.type} tools →
                  </Link>
                </p>
              )}
              {detected.targets.length > 0 && (
                <div className="mt-3">
                  <p className="mb-1.5 text-xs font-semibold uppercase tracking-wide text-slate-500">
                    Convert this file to
                  </p>
                  <div className="flex flex-wrap gap-1.5">
                    {detected.targets.map((t) => (
                      <span key={t.mime} className="rounded-md bg-slate-100 px-2 py-1 font-mono text-[11px] text-slate-600">
                        {t.mime.split("/")[1]}
                      </span>
                    ))}
                  </div>
                </div>
              )}
              <p className="mt-3 text-xs text-emerald-700">
                🔒 File is held in your browser — it will be waiting for you in the tool. No upload.
              </p>
            </div>
          ) : (
            <p className="mt-3 text-sm text-slate-500">
              No matching tool found. Try the full tool directory.
            </p>
          )}
        </div>
      )}
    </div>
  );
}
