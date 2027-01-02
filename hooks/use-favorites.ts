"use client";

import { useState, useEffect, useCallback } from "react";

const STORAGE_KEY = "craftisle-tool-favorites";
const SYNCED_FLAG = "craftisle-favorites-synced";
const CHANGE_EVENT = "craftisle:favorites-changed";

export type FavoritesSyncState = "unknown" | "guest" | "synced" | "error";

// 模块级：一次登录态判断，所有实例共享（避免每个用到的组件都去请求 /api/favorites）
let serverSync = false;
let currentSyncState: FavoritesSyncState = "unknown";
const syncListeners = new Set<(s: FavoritesSyncState) => void>();
function setSyncState(s: FavoritesSyncState) {
  currentSyncState = s;
  syncListeners.forEach((l) => {
    try {
      l(s);
    } catch {
      /* ignore */
    }
  });
}

function readLocal(): string[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed.filter((x): x is string => typeof x === "string") : [];
  } catch {
    return [];
  }
}

function writeLocal(ids: string[]) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(ids));
    window.dispatchEvent(new Event(CHANGE_EVENT));
  } catch {
    /* ignore */
  }
}

function pushChange(add: string[], remove: string[]) {
  if (!serverSync) return;
  try {
    void fetch("/api/favorites", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(add.length ? { add } : { remove }),
      keepalive: true,
    }).catch(() => {});
  } catch {
    /* never break the page */
  }
}

/**
 * 登录后调一次：把本地收藏并进账号。
 *  - 未登录（401）→ "guest"：仍纯 localStorage，不弹任何登录框
 *  - 首次登录（没有 craftisle-favorites-synced 标记）→ 本地 ∪ 账号，合并结果写回两边
 *  - 之后的会话 → 以账号为准（另一台设备上的删除也会同步过来）
 */
export async function syncFavoritesWithServer(): Promise<FavoritesSyncState> {
  if (typeof window === "undefined") return "error";
  try {
    const res = await fetch("/api/favorites", { cache: "no-store" });
    if (res.status === 401) {
      serverSync = false;
      setSyncState("guest");
      return "guest";
    }
    if (!res.ok) {
      setSyncState("error");
      return "error";
    }
    const data = await res.json().catch(() => ({}));
    // 2027-01-02：接口对匿名访客返回 200 { authenticated: false }，避免控制台 401 红条
    if (data && data.authenticated === false) {
      serverSync = false;
      setSyncState("guest");
      return "guest";
    }
    const serverIds: string[] = Array.isArray(data.items) ? data.items : [];
    const alreadySynced = localStorage.getItem(SYNCED_FLAG) === "1";
    let finalIds: string[];
    if (alreadySynced) {
      finalIds = serverIds;
    } else {
      const merged = Array.from(new Set([...serverIds, ...readLocal()]));
      const push = await fetch("/api/favorites", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ add: merged }),
      });
      const pj = await push.json().catch(() => ({}));
      finalIds = Array.isArray(pj.items) ? pj.items : merged;
      try {
        localStorage.setItem(SYNCED_FLAG, "1");
      } catch {
        /* ignore */
      }
    }
    serverSync = true;
    setSyncState("synced");
    writeLocal(finalIds);
    return "synced";
  } catch {
    setSyncState("error");
    return "error";
  }
}

export function useFavoritesSyncState(): FavoritesSyncState {
  const [state, setState] = useState<FavoritesSyncState>(currentSyncState);
  useEffect(() => {
    syncListeners.add(setState);
    setState(currentSyncState);
    return () => {
      syncListeners.delete(setState);
    };
  }, []);
  return state;
}

export function useFavorites() {
  const [favorites, setFavorites] = useState<Set<string>>(new Set());
  const [isReady, setIsReady] = useState(false);

  // 本地读取 + 跨组件/跨标签页同步（任一实例 toggle 后，同一页其它实例也跟着变）
  useEffect(() => {
    setFavorites(new Set(readLocal()));
    setIsReady(true);
    const onChange = () => {
      const next = readLocal();
      setFavorites((prev) => {
        if (prev.size === next.length && next.every((id) => prev.has(id))) return prev;
        return new Set(next);
      });
    };
    window.addEventListener(CHANGE_EVENT, onChange);
    window.addEventListener("storage", onChange);
    return () => {
      window.removeEventListener(CHANGE_EVENT, onChange);
      window.removeEventListener("storage", onChange);
    };
  }, []);

  const toggle = useCallback((toolId: string) => {
    const current = readLocal();
    const had = current.includes(toolId);
    const next = had ? current.filter((i) => i !== toolId) : [toolId, ...current];
    writeLocal(next);
    setFavorites(new Set(next));
    if (had) pushChange([], [toolId]);
    else pushChange([toolId], []);
  }, []);

  const isFavorited = useCallback((toolId: string) => favorites.has(toolId), [favorites]);

  return { favorites, toggle, isFavorited, isReady, isLoaded: isReady };
}
