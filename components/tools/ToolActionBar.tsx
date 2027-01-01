"use client";

import { useState, useEffect, useCallback } from "react";
import { Star, Share2, Maximize2, Minimize2, Check } from "lucide-react";
import { useFavorites } from "@/hooks/use-favorites";
import { useRecentlyUsed } from "@/hooks/use-recently-used";
import { trackEvent } from "@/lib/ga-events";
import { trackClientEvent } from "@/lib/client-track";

interface ToolActionBarProps {
  toolId: string;
}

export function ToolActionBar({ toolId }: ToolActionBarProps) {
  const [isFullscreen, setIsFullscreen] = useState(false);
  // 🔴 2026-12-07：此前这里用 localStorage key `craftisle-favorites`，
  // 而工具列表 StarButton / /favorites 页走 `craftisle-tool-favorites`。
  // 两套 key 互不连通 ⇒ 在列表里点收藏，进工具页心形是空的；反之亦然。
  // 统一走 useFavorites 单一真源（key = craftisle-tool-favorites）。
  const { isFavorited, toggle } = useFavorites();
  const { record } = useRecentlyUsed();
  const isFav = isFavorited(toolId);

  // 记录最近使用（供 /recent 页和 Tools 的 Recently used 排序使用）
  useEffect(() => {
    record(toolId);
  }, [toolId, record]);

  // Listen for fullscreen changes
  useEffect(() => {
    const handler = () => {
      setIsFullscreen(!!document.fullscreenElement);
    };
    document.addEventListener("fullscreenchange", handler);
    return () => document.removeEventListener("fullscreenchange", handler);
  }, []);

  const toggleFav = useCallback(() => {
    trackEvent(isFav ? "save_remove" : "save_collect", { tool_id: toolId });
    trackClientEvent(isFav ? "save_remove" : "save_collect", { toolId });
    toggle(toolId);
  }, [toggle, toolId, isFav]);

  const handleShare = useCallback(async () => {
    const url = window.location.href;
    const title = document.title;
    try {
      if (navigator.share) {
        await navigator.share({ title, url });
      } else {
        await navigator.clipboard.writeText(url);
        // Could show toast here, but keeping it simple
      }
    } catch {
      // ignore
    }
  }, []);

  const toggleFullscreen = useCallback(() => {
    if (!document.fullscreenElement) {
      document.documentElement.requestFullscreen().catch(() => {});
    } else {
      document.exitFullscreen().catch(() => {});
    }
  }, []);

  return (
    <div
      className="flex items-center gap-1 rounded-full border bg-background/95 px-2 py-1.5 shadow-lg shadow-black/5 backdrop-blur"
      role="toolbar"
      aria-label="Tool actions"
    >
      <button
        type="button"
        onClick={toggleFav}
        aria-pressed={isFav}
        aria-label={isFav ? "Remove from favorites" : "Save to favorites"}
        className={`inline-flex h-9 items-center gap-1.5 rounded-full px-3 text-sm font-medium transition-colors ${
          isFav
            ? "bg-amber-50 text-amber-700 hover:bg-amber-100"
            : "text-muted-foreground hover:bg-muted hover:text-foreground"
        }`}
      >
        <Star className={`h-4 w-4 ${isFav ? "fill-amber-400 text-amber-400" : ""}`} />
        {isFav ? "Saved" : "Save"}
      </button>
      <button
        type="button"
        onClick={handleShare}
        className="inline-flex h-9 items-center gap-1.5 rounded-full px-3 text-sm font-medium text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
        aria-label="Share this tool"
      >
        <Share2 className="h-4 w-4" />
        Share
      </button>
      <button
        type="button"
        onClick={toggleFullscreen}
        className="inline-flex h-9 w-9 items-center justify-center rounded-full text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
        aria-label={isFullscreen ? "Exit fullscreen" : "Enter fullscreen"}
        title={isFullscreen ? "Exit fullscreen" : "Enter fullscreen"}
      >
        {isFullscreen ? <Minimize2 className="h-4 w-4" /> : <Maximize2 className="h-4 w-4" />}
      </button>
    </div>
  );
}
