"use client";

import { useState, useEffect, useCallback } from "react";
import { Button } from "@/components/ui/button";
import { Heart, Share2, Maximize2, Minimize2 } from "lucide-react";
import { useFavorites } from "@/hooks/use-favorites";
import { useRecentlyUsed } from "@/hooks/use-recently-used";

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
    toggle(toolId);
  }, [toggle, toolId]);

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
    <div className="flex items-center justify-center gap-3 py-4">
      <Button
        variant="outline"
        size="icon"
        className="rounded-full h-10 w-10"
        onClick={toggleFav}
        title={isFav ? "Remove from favorites" : "Add to favorites"}
      >
        <Heart
          className={`h-4 w-4 transition-colors ${
            isFav ? "fill-red-500 text-red-500" : "text-muted-foreground"
          }`}
        />
      </Button>
      <Button
        variant="outline"
        size="icon"
        className="rounded-full h-10 w-10"
        onClick={handleShare}
        title="Share this tool"
      >
        <Share2 className="h-4 w-4 text-muted-foreground" />
      </Button>
      <Button
        variant="outline"
        size="icon"
        className="rounded-full h-10 w-10"
        onClick={toggleFullscreen}
        title={isFullscreen ? "Exit fullscreen" : "Enter fullscreen"}
      >
        {isFullscreen ? (
          <Minimize2 className="h-4 w-4 text-muted-foreground" />
        ) : (
          <Maximize2 className="h-4 w-4 text-muted-foreground" />
        )}
      </Button>
    </div>
  );
}
