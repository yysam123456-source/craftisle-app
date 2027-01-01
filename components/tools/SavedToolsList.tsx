"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { ToolIcon } from "@/components/tools/ToolIcon";
import { Star, Clock, ArrowRight, Trash2, Undo2 } from "lucide-react";
import { useFavorites } from "@/hooks/use-favorites";
import { useRecentlyUsed } from "@/hooks/use-recently-used";
import { Button } from "@/components/ui/button";

interface SavedToolsListProps {
  mode: "favorites" | "recent";
  /** `{ slug: {title, desc, icon} }` built on the server (see §2.9). */
  toolIndex?: Record<string, { title: string; desc: string; icon: string; category?: string }>;
}

/** 空状态给的「先试试这些」——有具体名字永远比「去浏览」有用。 */
const STARTER_IDS = ["image-compress", "image-convert", "regex-vis", "qrcode"];

function startOfDay(ts: number) {
  const d = new Date(ts);
  d.setHours(0, 0, 0, 0);
  return d.getTime();
}

function bucketOf(ts: number): "Today" | "Yesterday" | "Earlier" {
  if (!ts) return "Earlier";
  const today = startOfDay(Date.now());
  if (ts >= today) return "Today";
  if (ts >= today - 86400000) return "Yesterday";
  return "Earlier";
}

/** /favorites 和 /recent 共用：本地存储的工具列表，无账号、无上传。 */
export function SavedToolsList({ mode, toolIndex = {} }: SavedToolsListProps) {
  const { favorites, toggle, isReady: favReady } = useFavorites();
  const { recent, recentAt, clear, restore, isReady: recentReady } = useRecentlyUsed();
  const isReady = mode === "favorites" ? favReady : recentReady;
  const ids = mode === "favorites" ? [...favorites] : recent;

  // 清空历史后给 8 秒「撤销」，避免误触丢掉一整个列表
  const [undoSnapshot, setUndoSnapshot] = useState<Array<{ id: string; at: number }> | null>(null);
  const undoTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(
    () => () => {
      if (undoTimer.current) clearTimeout(undoTimer.current);
    },
    [],
  );

  if (!isReady) {
    return (
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3" aria-hidden="true">
        {[0, 1, 2].map((i) => (
          <div key={i} className="h-[74px] animate-pulse rounded-xl border bg-muted/40" />
        ))}
      </div>
    );
  }

  // 清空历史后的「撤销」条：抽成变量，空态分支也要渲染它。
  // 2027-01-01 修：此前它只挂在「有内容」的 return 里，而点 Clear 后 ids 变空、
  // 组件走空态提前 return ⇒ 8 秒撤销条永远不出现（点了清空就只能认栽）。
  const undoBar = undoSnapshot ? (
    <div
      role="status"
      className="fixed bottom-5 left-1/2 z-50 flex -translate-x-1/2 items-center gap-3 rounded-full border bg-background px-4 py-2 text-sm shadow-lg"
    >
      History cleared
      <button
        type="button"
        onClick={() => {
          restore(undoSnapshot);
          setUndoSnapshot(null);
          if (undoTimer.current) clearTimeout(undoTimer.current);
        }}
        className="inline-flex items-center gap-1 font-medium text-primary hover:underline"
      >
        <Undo2 className="h-3.5 w-3.5" /> Undo
      </button>
    </div>
  ) : null;

  if (ids.length === 0) {
    const starters = STARTER_IDS.filter((id) => toolIndex[id]).slice(0, 4);
    return (
      <>
      {undoBar}
      <div className="rounded-xl border border-dashed p-8 text-center sm:p-10">
        {mode === "favorites" ? (
          <Star className="mx-auto h-8 w-8 text-muted-foreground/50" />
        ) : (
          <Clock className="mx-auto h-8 w-8 text-muted-foreground/50" />
        )}
        <p className="mt-3 font-medium">
          {mode === "favorites" ? "Nothing saved yet" : "No recent tools yet"}
        </p>
        <p className="mx-auto mt-1 max-w-md text-sm text-muted-foreground">
          {mode === "favorites"
            ? "Tap “Save” on any tool and it will show up here — kept in this browser only, no account needed."
            : "Open a tool and it will show up here so you can pick it up again later. File contents are never stored."}
        </p>

        {starters.length > 0 && (
          <div className="mx-auto mt-6 max-w-xl">
            <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
              Try one of these
            </p>
            <div className="flex flex-wrap justify-center gap-2">
              {starters.map((id) => (
                <Link
                  key={id}
                  href={`/tools/${id}`}
                  className="inline-flex items-center gap-1.5 rounded-full border bg-card px-3 py-1.5 text-sm font-medium transition-colors hover:border-primary/40 hover:bg-muted/50"
                >
                  {toolIndex[id]?.title ?? id}
                  <ArrowRight className="h-3.5 w-3.5 text-muted-foreground" />
                </Link>
              ))}
            </div>
          </div>
        )}

        <Link href="/tools" className="mt-6 inline-block">
          <Button variant="outline" className="mt-1">
            Browse all tools <ArrowRight className="ml-1 h-4 w-4" />
          </Button>
        </Link>
      </div>
      </>
    );
  }

  const card = (id: string) => {
    const meta = toolIndex[id];
    if (!meta) return null;
    return (
      <div key={id} className="flex items-center justify-between gap-3 rounded-xl border bg-card p-4">
        <Link href={`/tools/${id}`} className="flex min-w-0 items-center gap-3">
          <ToolIcon toolId={id} category={meta.category} size="sm" />
          <span className="min-w-0">
            <span className="block truncate font-semibold hover:underline">{meta.title}</span>
            <span className="block truncate text-xs text-muted-foreground">{meta.desc}</span>
          </span>
        </Link>
        {mode === "favorites" && (
          <button
            onClick={() => toggle(id)}
            className="shrink-0 rounded p-1.5 text-amber-500 hover:bg-amber-50"
            aria-label={`Remove ${meta.title} from favorites`}
            title="Remove from favorites"
          >
            <Star className="h-4 w-4 fill-current" />
          </button>
        )}
      </div>
    );
  };

  const groups: Array<["Today" | "Yesterday" | "Earlier", string[]]> =
    mode === "recent"
      ? (() => {
          const map: Record<string, string[]> = { Today: [], Yesterday: [], Earlier: [] };
          for (const id of ids) map[bucketOf(recentAt[id] ?? 0)].push(id);
          return (["Today", "Yesterday", "Earlier"] as const)
            .filter((k) => map[k].length > 0)
            .map((k) => [k, map[k]] as ["Today" | "Yesterday" | "Earlier", string[]]);
        })()
      : [["Earlier", ids]];

  return (
    <div>
      <div className="mb-4 flex items-center justify-between gap-3">
        <p className="text-sm text-muted-foreground">
          {ids.length} tool{ids.length === 1 ? "" : "s"} · stored in this browser only
        </p>
        {mode === "recent" && (
          <Button
            variant="ghost"
            size="sm"
            onClick={() => {
              const snapshot = ids.map((id) => ({ id, at: recentAt[id] ?? 0 }));
              clear();
              setUndoSnapshot(snapshot);
              if (undoTimer.current) clearTimeout(undoTimer.current);
              undoTimer.current = setTimeout(() => setUndoSnapshot(null), 8000);
            }}
          >
            <Trash2 className="mr-1 h-3.5 w-3.5" /> Clear history
          </Button>
        )}
      </div>

      {mode === "recent" ? (
        <div className="space-y-6">
          {groups.map(([label, list]) => (
            <section key={label}>
              <h2 className="mb-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                {label}
              </h2>
              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">{list.map(card)}</div>
            </section>
          ))}
        </div>
      ) : (
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">{ids.map(card)}</div>
      )}

      {undoBar}
    </div>
  );
}
