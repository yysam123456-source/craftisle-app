"use client";

import Link from "next/link";
import { ToolIcon } from "@/components/tools/ToolIcon";
import { Star, Clock, ArrowRight, Trash2 } from "lucide-react";
import { useFavorites } from "@/hooks/use-favorites";
import { useRecentlyUsed } from "@/hooks/use-recently-used";
import { Button } from "@/components/ui/button";

interface SavedToolsListProps {
  mode: "favorites" | "recent";
  /** `{ slug: {title, desc, icon} }` built on the server (see §2.9). */
  toolIndex?: Record<string, { title: string; desc: string; icon: string; category?: string }>;
}

/** /favorites 和 /recent 共用：本地存储的工具列表，无账号、无上传。 */
export function SavedToolsList({ mode, toolIndex = {} }: SavedToolsListProps) {
  const { favorites, toggle, isReady: favReady } = useFavorites();
  const { recent, clear, isReady: recentReady } = useRecentlyUsed();
  const isReady = mode === "favorites" ? favReady : recentReady;
  const ids = mode === "favorites" ? [...favorites] : recent;

  if (!isReady) {
    return <p className="text-sm text-muted-foreground">Loading...</p>;
  }

  if (ids.length === 0) {
    return (
      <div className="rounded-xl border border-dashed p-10 text-center">
        {mode === "favorites" ? (
          <Star className="mx-auto h-8 w-8 text-muted-foreground/50" />
        ) : (
          <Clock className="mx-auto h-8 w-8 text-muted-foreground/50" />
        )}
        <p className="mt-3 font-medium">
          {mode === "favorites" ? "No favorites yet" : "Nothing yet"}
        </p>
        <p className="mt-1 text-sm text-muted-foreground">
          {mode === "favorites"
            ? "Open a tool and tap the star next to its name."
            : "Open a tool and it will appear here."}
        </p>
        <Link href="/tools">
          <Button variant="outline" className="mt-5">
            Browse all tools <ArrowRight className="ml-1 h-4 w-4" />
          </Button>
        </Link>
      </div>
    );
  }

  return (
    <div>
      <div className="mb-4 flex items-center justify-between">
        <p className="text-sm text-muted-foreground">
          {ids.length} tool{ids.length === 1 ? "" : "s"} · stored in this browser only
        </p>
        {mode === "recent" && (
          <Button variant="ghost" size="sm" onClick={clear}>
            <Trash2 className="mr-1 h-3.5 w-3.5" /> Clear history
          </Button>
        )}
      </div>
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {ids.map((id) => {
          const meta = toolIndex[id];
          if (!meta) return null;
          return (
            <div
              key={id}
              className="flex items-center justify-between gap-3 rounded-xl border bg-card p-4"
            >
              <Link href={`/tools/${id}`} className="flex min-w-0 items-center gap-3">
                <ToolIcon toolId={id} category={meta.category} size="sm" />
                <span className="min-w-0">
                  <span className="block truncate font-semibold hover:underline">
                    {meta.title}
                  </span>
                  <span className="block truncate text-xs text-muted-foreground">
                    {meta.desc}
                  </span>
                </span>
              </Link>
              {mode === "favorites" && (
                <button
                  onClick={() => toggle(id)}
                  className="shrink-0 rounded p-1.5 text-amber-500 hover:bg-amber-50"
                  aria-label={`Remove ${meta.title} from favorites`}
                >
                  <Star className="h-4 w-4 fill-current" />
                </button>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
