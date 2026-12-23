"use client";

/** Read the dropped file into memory once, and report a read failure plainly. */

import { useEffect, useState } from "react";

export function usePdfBytes(file: File) {
  const [bytes, setBytes] = useState<Uint8Array | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    setBytes(null);
    setError(null);
    (async () => {
      try {
        const buffer = await file.arrayBuffer();
        if (!cancelled) setBytes(new Uint8Array(buffer));
      } catch (cause) {
        if (!cancelled) setError(`读取文件失败：${(cause as Error).message}`);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [file]);

  return { bytes, error };
}
