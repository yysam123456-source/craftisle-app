"use client";

/**
 * FileBar —— 工具页顶部的「当前文件」条。
 *
 * 让用户随时知道文件在手（Filee「文件始终在手」的 Web 版）。
 */
import { FileText, X } from "lucide-react";
import { useFileStoreSafe } from "@/lib/file-store/context";

export function FileBar() {
  const store = useFileStoreSafe();
  if (!store?.incoming) return null;

  const file = store.incoming;
  const size = file.size < 1024 * 1024
    ? `${(file.size / 1024).toFixed(1)} KB`
    : `${(file.size / 1024 / 1024).toFixed(1)} MB`;

  return (
    <div className="mb-6 flex flex-wrap items-center gap-3 rounded-lg border border-emerald-200 bg-emerald-50/60 px-4 py-2.5 text-sm dark:border-emerald-900 dark:bg-emerald-950/30">
      <FileText className="h-4 w-4 shrink-0 text-emerald-600" />
      <span className="font-medium text-emerald-900 dark:text-emerald-100">{file.name}</span>
      <span className="text-xs text-emerald-700 dark:text-emerald-400">{size} · ready</span>
      <button
        onClick={store.consume}
        className="ml-auto rounded p-1 text-emerald-600 hover:bg-emerald-100 dark:hover:bg-emerald-900"
        aria-label="Dismiss file"
      >
        <X className="h-4 w-4" />
      </button>
    </div>
  );
}
