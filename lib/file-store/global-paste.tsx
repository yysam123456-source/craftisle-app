"use client";

/**
 * 全局 Ctrl+V 文件直贴 —— 对齐工具页「Drop / choose file or paste Ctrl+V」承诺。
 *
 * 在根 layout 挂载一次：任意工具页粘贴文件/图片时，交给 FileStore，
 * 已接 useIncomingFile 的工具会自动载入；未接的工具也至少能在 FileBar 看到。
 */
import { useEffect } from "react";
import { useFileStoreSafe } from "@/lib/file-store/context";

export function GlobalPasteHandler() {
  const store = useFileStoreSafe();

  useEffect(() => {
    if (!store) return;
    const onPaste = (e: ClipboardEvent) => {
      // 输入框/文本域内的粘贴不拦截（保留正常文本编辑）
      const target = e.target as HTMLElement | null;
      if (target && (target.tagName === "INPUT" || target.tagName === "TEXTAREA" || target.isContentEditable)) return;

      const files: File[] = [];
      const items = e.clipboardData?.items;
      if (items) {
        for (const item of Array.from(items)) {
          if (item.kind === "file") {
            const file = item.getAsFile();
            if (file) files.push(file);
          }
        }
      }
      if (!files.length) return;
      e.preventDefault();
      store.add(files);
    };

    window.addEventListener("paste", onPaste);
    return () => window.removeEventListener("paste", onPaste);
  }, [store]);

  return null;
}
