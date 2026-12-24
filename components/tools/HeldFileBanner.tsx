"use client";

/**
 * HeldFileBanner — 分类页顶部的一行提示：「你手上那个 PDF，在这个类目里有 N 个工具能接」。
 *
 * 为什么放在分类页：拖拽落区和 ⌘K 面板都能读到 FileStore 里跨路由存活的文件，
 * 但分类页是用户「随手翻」的地方，此前完全不知道他手里已经有文件。
 * 这里只做一件事：把「手里的文件类型」信号接到分类页，给一条可点的去路，
 * 不改变原有列表与排序 —— 排序另一处（面板）已经在用同一个信号。
 *
 * 服务端算好每个输入类型在本类目里的工具数（counts），客户端只负责读文件。
 */

import Link from "next/link";
import { useMemo } from "react";
import { useFileStoreSafe } from "@/lib/file-store/context";
import { inputKindsOf } from "@/lib/tool-input-types";

export function HeldFileBanner({ counts }: { counts: Record<string, number> }) {
  const store = useFileStoreSafe();
  const files = store?.files ?? [];

  const match = useMemo(() => {
    const kinds = inputKindsOf(files);
    for (const kind of kinds) {
      const count = counts[kind] ?? 0;
      if (count > 0) return { kind, count };
    }
    return null;
  }, [files, counts]);

  if (!match || files.length === 0) return null;

  return (
    <p className="mt-4 rounded-lg border border-blue-200 bg-blue-50 px-3 py-2 text-sm text-blue-800">
      You have {files.length === 1 ? "a file" : `${files.length} files`} open (
      {match.kind}) —{" "}
      <Link href={`/tools/input/${match.kind.toLowerCase()}`} className="font-medium underline">
        {match.count} tool{match.count === 1 ? "" : "s"} here take that kind
      </Link>
      .
    </p>
  );
}
