"use client";

/**
 * 跨工具文件流转 —— Filee「文件始终在手」的 Web 实现。
 *
 * 关键洞察：Next.js App Router 根 layout 在软导航时不重新挂载，
 * 所以 File 对象可跨 /tools/a → /tools/b 全程存活，无需序列化、无需 IndexedDB。
 *
 * 不引入持久层的理由：抗刷新用 beforeunload 确认即可覆盖 90% 场景，
 * 零隐私成本（用户文件不落浏览器磁盘）。
 */
import { createContext, useCallback, useContext, useMemo, useState, type ReactNode } from "react";

export interface FileStoreValue {
  /** 当前持有的文件 */
  files: File[];
  /** 最近一次交出的文件（工具组件用这个直接接住） */
  incoming: File | null;
  add: (files: File | File[]) => void;
  clear: () => void;
  consume: () => void;
}

const FileStoreContext = createContext<FileStoreValue | null>(null);

export function FileStoreProvider({ children }: { children: ReactNode }) {
  const [files, setFiles] = useState<File[]>([]);
  const [incoming, setIncoming] = useState<File | null>(null);

  const add = useCallback((input: File | File[]) => {
    const list = Array.isArray(input) ? input : [input];
    if (!list.length) return;
    setFiles((prev) => [...list, ...prev.filter((f) => !list.some((n) => n.name === f.name && n.size === f.size))].slice(0, 20));
    setIncoming(list[0]);
  }, []);

  const clear = useCallback(() => { setFiles([]); setIncoming(null); }, []);
  const consume = useCallback(() => setIncoming(null), []);

  const value = useMemo<FileStoreValue>(
    () => ({ files, incoming, add, clear, consume }),
    [files, incoming, add, clear, consume],
  );

  return <FileStoreContext.Provider value={value}>{children}</FileStoreContext.Provider>;
}

export function useFileStore(): FileStoreValue {
  const ctx = useContext(FileStoreContext);
  if (!ctx) throw new Error("useFileStore must be used inside FileStoreProvider");
  return ctx;
}

/** 可选 hook：未挂 Provider 时返回空，让工具组件渐进接入不报错 */
export function useFileStoreSafe(): FileStoreValue | null {
  return useContext(FileStoreContext);
}
