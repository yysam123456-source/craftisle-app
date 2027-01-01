"use client";

import Link from "next/link";
import { useEffect } from "react";
import { Cloud, LogIn } from "lucide-react";
import { syncFavoritesWithServer, useFavoritesSyncState } from "@/hooks/use-favorites";

/**
 * 收藏同步（2027-01-01，v2 方案 P2-1）
 *  - <FavoritesSync /> 挂在工作台布局里，每个页面跑一次：已登录就把本地收藏并进账号，
 *    未登录什么也不做（401 直接忽略，绝不弹登录框——方案要求首次访问任何地方都不弹登录）。
 *  - <FavoritesSyncStatus /> 放在 /favorites 页头：客人看到「登录同步」入口，登录用户看到同步状态。
 */
export function FavoritesSync() {
  useEffect(() => {
    void syncFavoritesWithServer();
  }, []);
  return null;
}

export function FavoritesSyncStatus() {
  const state = useFavoritesSyncState();

  if (state === "synced") {
    return (
      <p className="mt-3 inline-flex items-center gap-1.5 text-sm text-emerald-700" role="status">
        <Cloud className="h-4 w-4" /> Favourites synced to your account — same list on every device.
      </p>
    );
  }
  if (state === "guest") {
    return (
      <p className="mt-3 text-sm text-muted-foreground">
        <Link href="/login" className="inline-flex items-center gap-1.5 font-medium text-primary hover:underline">
          <LogIn className="h-4 w-4" /> Sign in with Google to sync favourites across devices
        </Link>{" "}
        — optional, everything works without an account.
      </p>
    );
  }
  if (state === "error") {
    return <p className="mt-3 text-sm text-amber-700">Could not reach sync right now — favourites still work in this browser.</p>;
  }
  return null;
}
