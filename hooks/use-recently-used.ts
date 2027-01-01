"use client";

import { useState, useEffect, useCallback } from "react";

const STORAGE_KEY = "craftisle-recently-used-tools";
const DISABLED_KEY = "craftisle-recently-used-disabled";
const MAX_ITEMS = 50;

/**
 * 最近使用工具 —— JellyKit「Recently used」排序和 /recent 页的数据源。
 * 纯 localStorage，只存 slug 与时间，不存文件内容；与 useFavorites 同一套本地优先口径。
 *
 * 2027-01-01：存储从 `string[]` 升级为 `{id, at}[]`（/recent 要按「今天 / 昨天 / 更早」分组）。
 * 旧格式（纯字符串数组）读取时自动迁移；`recent` 对外仍返回 `string[]`，老调用方不用改。
 */
interface RecentEntry {
  id: string;
  at: number;
}

function readEntries(): RecentEntry[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    const out: RecentEntry[] = [];
    for (const item of parsed) {
      if (typeof item === "string") {
        out.push({ id: item, at: 0 });
      } else if (item && typeof item.id === "string") {
        out.push({ id: item.id, at: typeof item.at === "number" ? item.at : 0 });
      }
    }
    return out.slice(0, MAX_ITEMS);
  } catch {
    return [];
  }
}

export function useRecentlyUsed() {
  const [entries, setEntries] = useState<RecentEntry[]>([]);
  const [isReady, setIsReady] = useState(false);

  useEffect(() => {
    setEntries(readEntries());
    setIsReady(true);
  }, []);

  const record = useCallback((toolId: string) => {
    try {
      if (localStorage.getItem(DISABLED_KEY) === "1") return;
    } catch {
      // ignore
    }
    setEntries((prev) => {
      const next = [{ id: toolId, at: Date.now() }, ...prev.filter((e) => e.id !== toolId)].slice(
        0,
        MAX_ITEMS,
      );
      try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
      } catch {
        // ignore
      }
      return next;
    });
  }, []);

  const clear = useCallback(() => {
    setEntries([]);
    try {
      localStorage.removeItem(STORAGE_KEY);
    } catch {
      // ignore
    }
  }, []);

  /** 撤销「清空历史」用：把清空前的快照原样写回（含时间戳）。 */
  const restore = useCallback((snapshot: Array<{ id: string; at: number }>) => {
    const next = snapshot.slice(0, MAX_ITEMS);
    setEntries(next);
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
    } catch {
      // ignore
    }
  }, []);

  const recent = entries.map((e) => e.id);
  /** 每个工具最后一次打开的时间戳（ms）；旧数据迁移过来的为 0，展示时归入「更早」。 */
  const recentAt: Record<string, number> = Object.fromEntries(entries.map((e) => [e.id, e.at]));

  return { recent, recentAt, record, clear, restore, isReady };
}
