"use client";

/**
 * useIncomingFile —— 让任意工具用一行代码接住 UniversalDrop / 上一工具交出的文件。
 *
 * 这是「拖放分发覆盖率 7.5% → 90%+」的关键：
 * 工具组件只需传自己的载入函数，不用改 props 签名、不用碰 UI。
 *
 * 用法：
 *   useIncomingFile(loadDocument);   // loadDocument(file?: File) => void | Promise<void>
 */
import { useEffect, useRef } from "react";
import { useFileStoreSafe } from "@/lib/file-store/context";

/**
 * 把 File 包装成 input change 事件，供那些 handler 签名为
 * `(e: ChangeEvent<HTMLInputElement>) => void` 的工具复用。
 */
export function fileAsChangeEvent(file: File): React.ChangeEvent<HTMLInputElement> {
  const dt = new DataTransfer();
  dt.items.add(file);
  const input = document.createElement("input");
  input.type = "file";
  // 用 Object.defineProperty 绕过 input.files 的只读限制
  Object.defineProperty(input, "files", { value: dt.files, writable: false });
  return { target: input } as unknown as React.ChangeEvent<HTMLInputElement>;
}

export function useIncomingFile(loader: (file: File) => void | Promise<void>): void {
  const store = useFileStoreSafe();
  const incoming = store?.incoming;
  // 防止 loader 变化时重复载入同一个文件
  const consumedRef = useRef<File | null>(null);

  useEffect(() => {
    if (!incoming) return;
    if (consumedRef.current === incoming) return;
    consumedRef.current = incoming;
    void loader(incoming);
    store?.consume();
  }, [incoming, loader, store]);
}
