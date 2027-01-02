"use client";

/**
 * Command palette —— ⌘K / Ctrl+K 唤起，按「意图」在 597 个工具里找工具。
 *
 * 为什么值得单独做一个组件：
 *  - 站内的工具页是静态的，用户要么记得 slug，要么从分类里翻；
 *  - `/tools` 的搜索框只在那个页面存在，而用户常常是在写文案、看文档时
 *    突然需要「把这个 pdf 转成图片」——此时他并不在 /tools；
 *  - 面板是唯一「任何页面、任意说法都能直达目标工具」的入口，所以它必须
 *    和 /tools 用同一个匹配器（lib/tool-intent），而不是另写一套。
 *
 * 除了搜索框里的字，面板还读三个非文本信号（见 IntentSignals）：
 *  - 手里已经拿着的文件（FileStore）→ 先给能直接吃这种文件的工具；
 *  - 当前所在分类（/tools/<slug>）→ 顺着这条线继续；
 *  - 最近用过的工具 → 同一类活多半再来一次。
 *
 * 数据：首屏不加载任何东西，第一次 ⌘K 才 fetch `/data/tool-index.json`
 * （597 条 / 约 144 KB，CDN 缓存后基本零成本）。文件由 scripts/build-tool-index.mjs
 * 在构建时生成，与 /tools 的 SlimTool 同源。
 */

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { RequestToolForm } from "@/components/feedback/RequestToolForm";
import { trackClientEvent } from "@/lib/client-track";
import Link from "next/link";
import { ToolIcon } from "@/components/tools/ToolIcon";
import { usePathname, useRouter } from "next/navigation";
import { Search, CornerDownLeft, ArrowUp, ArrowDown } from "lucide-react";
import { STARTER_INTENTS, buildIntentIndex, matchTools } from "@/lib/tool-intent";
import { useFileStoreSafe } from "@/lib/file-store/context";
import { inputKindsOf } from "@/lib/tool-input-types";

interface IndexRow {
  id: string;
  title: string;
  desc: string;
  category: string;
  icon: string;
  kw?: string;
  stars?: number;
  kinds?: string[];
}

const RECENT_KEY = "craftisle:recent-intent";
/** 本机点击计数：仅用于「最近常用的那类工具排前面」，不上报、不同步。 */
const USAGE_KEY = "craftisle:usage";

function readRecent(): string[] {
  try {
    const raw = localStorage.getItem(RECENT_KEY);
    return raw ? (JSON.parse(raw) as string[]).slice(0, 4) : [];
  } catch {
    return [];
  }
}

function readUsage(): Record<string, number> {
  try {
    const raw = localStorage.getItem(USAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as Record<string, unknown>;
    const out: Record<string, number> = {};
    for (const [id, count] of Object.entries(parsed)) {
      if (typeof count === "number" && count > 0) out[id] = count;
    }
    return out;
  } catch {
    return {};
  }
}

/** 点一次记一次，只留前 40 个 id，避免 localStorage 无限长。 */
function bumpUsage(id: string): Record<string, number> {
  const usage = readUsage();
  usage[id] = (usage[id] ?? 0) + 1;
  const trimmed = Object.fromEntries(
    Object.entries(usage)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 40),
  );
  try {
    localStorage.setItem(USAGE_KEY, JSON.stringify(trimmed));
  } catch {
    /* storage blocked — the ranking simply stays cold */
  }
  return trimmed;
}

/** 意图匹配 miss 时的兜底：纯子串，保证「记得标题里两个字」也能找到。 */
function substringFallback(rows: IndexRow[], q: string): IndexRow[] {
  const needle = q.toLowerCase();
  return rows
    .filter((row) => `${row.title} ${row.desc} ${row.kw ?? ""} ${row.id}`.toLowerCase().includes(needle))
    .slice(0, 12);
}

export function CommandPalette() {
  const router = useRouter();
  const pathname = usePathname();
  const fileStore = useFileStoreSafe();
  const [open, setOpen] = useState(false);
  const [rows, setRows] = useState<IndexRow[] | null>(null);
  const [query, setQuery] = useState("");
  const [active, setActive] = useState(0);
  const [recent, setRecent] = useState<string[]>([]);
  const [usage, setUsage] = useState<Record<string, number>>({});
  const inputRef = useRef<HTMLInputElement | null>(null);

  const index = useMemo(
    () =>
      rows
        ? buildIntentIndex(
            rows.map((row) => ({
              id: row.id,
              title: row.title,
              desc: row.desc,
              keywords: row.kw ? [row.kw] : [],
              category: row.category,
              kinds: row.kinds,
              stars: row.stars,
            })),
          )
        : [],
    [rows],
  );

  const byId = useMemo(() => {
    const map = new Map<string, IndexRow>();
    rows?.forEach((row) => map.set(row.id, row));
    return map;
  }, [rows]);

  /** 手里有哪些文件（File 对象跨工具存活，所以这里能读到真实上下文）。 */
  const heldKinds = useMemo(() => inputKindsOf(fileStore?.files ?? []), [fileStore?.files]);

  /** 当前在哪个分类里 —— 顺着这条线继续看，而不是每次从零开始。 */
  const currentCategory = useMemo(() => {
    const match = /^\/tools\/([^/?#]+)/.exec(pathname ?? "");
    if (!match) return undefined;
    return byId.get(match[1])?.category;
  }, [pathname, byId]);

  /**
   * popularity 用本机点击计数，而不是索引里的 stars：stars 是别人给某个工具的
   * 一颗星，点击是我这一台机器上反复在做的那件活，后者对下一次搜索更有用。
   * 两者都在 matchTools 里软加权，计数为 0 时回落到 stars。
   */
  const signals = useMemo(
    () => ({ kinds: heldKinds, category: currentCategory, recent, popularity: usage }),
    [heldKinds, currentCategory, recent, usage],
  );

  const results = useMemo(() => {
    if (!rows) return [];
    const q = query.trim();
    if (!q) {
      // 没输入时：先给「能吃你手里这个文件」的工具，其次最近用过。
      // 同类型内部按「我用过几次 → stars」排，而不是纯按 stars。
      const byKind = heldKinds.length
        ? rows
            .filter((row) => (row.kinds ?? []).some((kind) => (heldKinds as string[]).includes(kind)))
            .sort(
              (a, b) =>
                (usage[b.id] ?? 0) - (usage[a.id] ?? 0) || (b.stars ?? 0) - (a.stars ?? 0),
            )
            .slice(0, 5)
        : [];
      const seen = new Set(byKind.map((row) => row.id));
      const recentRows = recent
        .map((id) => byId.get(id))
        .filter((row): row is IndexRow => Boolean(row))
        .filter((row) => !seen.has(row.id))
        .slice(0, byKind.length > 0 ? 3 : 6);
      return [...byKind, ...recentRows];
    }
    const ids = matchTools(q, index, 12, signals).map((hit) => hit.id);
    const hits = ids.map((id) => byId.get(id)).filter((row): row is IndexRow => Boolean(row));
    // 同义词表没覆盖到的生说法（比如某个专有名词），退回纯子串，别让用户觉得"没有"。
    return hits.length > 0 ? hits : substringFallback(rows, q);
  }, [rows, query, index, byId, recent, signals, heldKinds, usage]);
  // B2（2027-01-02）：命令面板搜索事件（q + 结果数），供 B5 选题与零结果分析
  const lastPaletteKey = useRef("");
  useEffect(() => {
    const q = query.trim();
    if (q.length < 2) return;
    const key = q.toLowerCase() + "|" + results.length;
    if (lastPaletteKey.current === key) return;
    const t = setTimeout(() => {
      lastPaletteKey.current = key;
      trackClientEvent("search", { props: { q, results: results.length, src: "palette" } });
    }, 900);
    return () => clearTimeout(t);
  }, [query, results.length]);


  const load = useCallback(async () => {
    if (rows) return;
    const response = await fetch("/data/tool-index.json", { cache: "force-cache" });
    const data = (await response.json()) as IndexRow[];
    setRows(data);
  }, [rows]);

  const go = useCallback(
    (id: string) => {
      setOpen(false);
      setQuery("");
      setActive(0);
      try {
        const next = [id, ...readRecent().filter((entry) => entry !== id)].slice(0, 8);
        localStorage.setItem(RECENT_KEY, JSON.stringify(next));
        setRecent(next);
      } catch {
        /* storage blocked — navigation still works */
      }
      setUsage(bumpUsage(id));
      router.push(`/tools/${id}`);
    },
    [router],
  );

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      const typingInField =
        /^(INPUT|TEXTAREA|SELECT)$/.test((event.target as HTMLElement)?.tagName ?? "") ||
        (event.target as HTMLElement)?.isContentEditable;
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        setOpen((current) => !current);
        return;
      }
      if (event.key === "/" && !typingInField) {
        event.preventDefault();
        setOpen(true);
        return;
      }
      if (event.key === "Escape") setOpen(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  /** 导航条上的搜索按钮 / 空结果页的「想要新工具」都通过这个事件打开面板。 */
  useEffect(() => {
    const openPalette = () => setOpen(true);
    window.addEventListener("craftisle:open-palette", openPalette);
    return () => window.removeEventListener("craftisle:open-palette", openPalette);
  }, []);

  useEffect(() => {
    if (!open) return;
    setRecent(readRecent());
    setUsage(readUsage());
    void load();
    const timer = window.setTimeout(() => inputRef.current?.focus(), 20);
    return () => window.clearTimeout(timer);
  }, [open, load]);

  if (!open) {
    return (
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="fixed bottom-4 right-4 z-40 flex items-center gap-2 rounded-full border border-slate-200 bg-white/90 px-3 py-2 text-xs text-slate-600 shadow-lg backdrop-blur transition hover:text-slate-900 sm:bottom-5 sm:right-5 sm:px-4 sm:text-sm"
        aria-label="Find a tool by intent"
      >
        <Search className="h-4 w-4" />
        Find a tool
        <kbd className="hidden rounded border border-slate-200 bg-slate-50 px-1.5 py-0.5 font-mono text-[10px] sm:inline">⌘K</kbd>
      </button>
    );
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center bg-slate-900/40 p-4 pt-[12vh] backdrop-blur-sm"
      onClick={() => setOpen(false)}
      role="presentation"
    >
      <div
        className="w-full max-w-xl overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl"
        onClick={(event) => event.stopPropagation()}
        role="dialog"
        aria-modal="true"
        aria-label="Find a tool by intent"
      >
        <div className="flex items-center gap-2 border-b border-slate-100 px-4 py-3">
          <Search className="h-4 w-4 shrink-0 text-slate-400" />
          <input
            ref={inputRef}
            value={query}
            onChange={(event) => {
              setQuery(event.target.value);
              setActive(0);
            }}
            onKeyDown={(event) => {
              if (event.key === "ArrowDown") {
                event.preventDefault();
                setActive((current) => Math.min(current + 1, results.length - 1));
              } else if (event.key === "ArrowUp") {
                event.preventDefault();
                setActive((current) => Math.max(current - 1, 0));
              } else if (event.key === "Enter" && results[active]) {
                event.preventDefault();
                go(results[active].id);
              }
            }}
            placeholder="What do you want to do? e.g. make my pdf smaller, heic to jpg"
            className="w-full bg-transparent text-sm outline-none placeholder:text-slate-400"
            aria-label="Search tools by intent"
          />
        </div>

        <div className="max-h-[52vh] overflow-y-auto">
          {!rows ? (
            <p className="px-4 py-6 text-sm text-slate-500">Loading tools…</p>
          ) : results.length === 0 ? (
            <div className="px-4 py-5">
              <p className="text-sm text-slate-500">
                Nothing matched “{query.trim()}”. Try saying it differently, e.g.
              </p>
              <div className="mt-2 flex flex-wrap gap-1.5">
                {STARTER_INTENTS.slice(0, 6).map((intent) => (
                  <button
                    key={intent}
                    type="button"
                    onClick={() => {
                      setQuery(intent);
                      setActive(0);
                    }}
                    className="rounded-full border border-slate-200 px-2.5 py-1 text-xs text-slate-600 hover:border-slate-300 hover:text-slate-900"
                  >
                    {intent}
                  </button>
                ))}
              </div>
              <div className="mt-3 space-y-2">
                <RequestToolForm source="palette" prefill={query.trim()} compact />
                <a href="/tools" className="inline-block text-xs text-blue-600 underline">
                  Or browse all tools by category →
                </a>
              </div>
            </div>
          ) : (
            <ul>
              {!query.trim() && heldKinds.length > 0 ? (
                <li className="px-4 pt-3 text-xs font-semibold uppercase tracking-wide text-slate-400">
                  Works with the {heldKinds.join(" / ")} you have open
                </li>
              ) : null}
              {!query.trim() && heldKinds.length > 0 ? (
                <li className="px-4 pb-1">
                  <Link
                    href={`/tools/input/${heldKinds[0].toLowerCase()}`}
                    className="text-xs text-blue-600 underline underline-offset-2"
                  >
                    See all {rows.filter((row) => (row.kinds ?? []).includes(heldKinds[0] as string)).length}{" "}
                    {heldKinds[0]} tools →
                  </Link>
                </li>
              ) : null}
              {!query.trim() ? (
                <li className="px-4 pb-1 pt-3 text-xs font-semibold uppercase tracking-wide text-slate-400">
                  {recent.length > 0 ? "Try one of these" : "Start here"}
                </li>
              ) : null}
              {!query.trim() ? (
                <li className="flex flex-wrap gap-1.5 px-4 pb-2">
                  {STARTER_INTENTS.map((intent) => (
                    <button
                      key={intent}
                      type="button"
                      onClick={() => {
                        setQuery(intent);
                        setActive(0);
                        inputRef.current?.focus();
                      }}
                      className="rounded-full border border-slate-200 px-2.5 py-1 text-xs text-slate-600 transition hover:border-slate-300 hover:text-slate-900"
                    >
                      {intent}
                    </button>
                  ))}
                </li>
              ) : null}
              {results.map((row, position) => (
                <li key={row.id}>
                  <button
                    type="button"
                    onMouseEnter={() => setActive(position)}
                    onClick={() => go(row.id)}
                    className={`flex w-full items-center gap-3 px-4 py-2.5 text-left ${
                      position === active ? "bg-slate-50" : ""
                    }`}
                  >
                    <ToolIcon toolId={row.id} category={row.category} size="xs" />
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-sm font-medium text-slate-900">{row.title}</span>
                      <span className="block truncate text-xs text-slate-500">{row.desc}</span>
                    </span>
                    <span className="shrink-0 text-[11px] text-slate-400">{row.category}</span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>

        {rows && heldKinds.length > 0 ? (
          <div className="border-t border-slate-100 px-4 py-1.5 text-[11px]">
            <Link
              href={`/tools/input/${heldKinds[0].toLowerCase()}`}
              className="text-blue-600 underline underline-offset-2"
            >
              All tools that take {heldKinds[0]} files →
            </Link>
          </div>
        ) : null}

        <div className="flex items-center justify-between border-t border-slate-100 px-4 py-2 text-[11px] text-slate-400">
          <span className="flex items-center gap-3">
            <span className="flex items-center gap-1">
              <ArrowUp className="h-3 w-3" />
              <ArrowDown className="h-3 w-3" />
              select
            </span>
            <span className="flex items-center gap-1">
              <CornerDownLeft className="h-3 w-3" />open
            </span>
          </span>
          <span>esc to close</span>
        </div>
      </div>
    </div>
  );
}
