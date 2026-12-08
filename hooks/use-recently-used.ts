"use client";

import { useState, useEffect, useCallback } from "react";

const STORAGE_KEY = "craftisle-recently-used-tools";
const DISABLED_KEY = "craftisle-recently-used-disabled";
const MAX_ITEMS = 50;

/**
 * 最近使用工具 —— JellyKit「Recently used」排序和 /recent 页的数据源。
 * 纯 localStorage，只存 slug，不存文件内容；与 useFavorites 同一套本地优先口径。
 */
export function useRecentlyUsed() {
  const [recent, setRecent] = useState<string[]>([]);
  const [isReady, setIsReady] = useState(false);

  useEffect(() => {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) {
          setRecent(parsed.filter((x): x is string => typeof x === "string"));
        }
      }
    } catch {
      // ignore
    }
    setIsReady(true);
  }, []);

  const record = useCallback((toolId: string) => {
    try {
      if (localStorage.getItem(DISABLED_KEY) === "1") return;
    } catch {
      // ignore
    }
    setRecent((prev) => {
      const next = [toolId, ...prev.filter((id) => id !== toolId)].slice(0, MAX_ITEMS);
      try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
      } catch {
        // ignore
      }
      return next;
    });
  }, []);

  const clear = useCallback(() => {
    setRecent([]);
    try {
      localStorage.removeItem(STORAGE_KEY);
    } catch {
      // ignore
    }
  }, []);

  return { recent, record, clear, isReady };
}
