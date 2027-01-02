import Link from "next/link";
import { Search, ArrowRight, Home as HomeIcon } from "lucide-react";
import { toolMeta } from "@/lib/tools";
import { RequestToolForm } from "@/components/feedback/RequestToolForm";

/**
 * 404 视图 —— 不是一句「Page not found」就结束，而是给三条出路：
 *   1) 直接搜（站内搜索框，回车即走 /directory/search）；
 *   2) 8 个最常用的站内工具（大概率用户要找的就在里面）；
 *   3) 回工具首页。
 *
 * 2027-01-01：从 app/(marketing)/not-found.tsx 抽出来共用。
 * 原因：静态导出时未匹配路由走的是「根 not-found」，而不是 (marketing) 组的 not-found；
 * 只写在 (marketing) 组里，线上 404.html 仍是 Next 默认的「404 | This page could not be found」。
 */
const POPULAR_TOOL_IDS = [
  "regex-vis",
  "image-compress",
  "image-convert",
  "id-photo",
  "handwriting-animation",
  "json-formatter",
  "base64",
  "qrcode",
];

export function NotFoundView() {
  const tools = POPULAR_TOOL_IDS.map((id) => ({ id, title: toolMeta[id]?.title ?? id }));

  return (
    <div className="mx-auto flex min-h-[70vh] max-w-3xl flex-col items-center justify-center px-4 py-16 text-center">
      <p className="text-sm font-semibold uppercase tracking-wide text-muted-foreground">Error 404</p>
      <h1 className="mt-2 text-3xl font-bold tracking-tight sm:text-4xl">We couldn&apos;t find that page</h1>
      <p className="mt-3 max-w-lg text-muted-foreground">
        The link may be old or the tool may have moved. Search for what you need, or jump straight to one of the
        most-used tools below.
      </p>

      <form action="/directory/search" method="GET" className="mt-7 w-full max-w-xl">
        <div className="flex items-center gap-2 rounded-2xl border bg-background p-1.5 shadow-sm focus-within:border-primary/50 focus-within:ring-2 focus-within:ring-primary/15">
          <Search className="ml-2 h-5 w-5 shrink-0 text-muted-foreground" aria-hidden="true" />
          <input
            type="search"
            name="q"
            placeholder="Search tools and resources…"
            aria-label="Search tools and resources"
            className="min-w-0 flex-1 bg-transparent py-2.5 text-sm outline-none placeholder:text-muted-foreground"
          />
          <button
            type="submit"
            className="inline-flex h-10 shrink-0 items-center rounded-xl bg-primary px-5 text-sm font-semibold text-primary-foreground hover:bg-primary/90"
          >
            Search
          </button>
        </div>
      </form>

      <div className="mt-8 w-full">
        <p className="mb-3 text-xs font-semibold uppercase tracking-wide text-muted-foreground">Popular tools</p>
        <div className="grid gap-2 sm:grid-cols-2">
          {tools.map((tool) => (
            <Link
              key={tool.id}
              href={`/tools/${tool.id}`}
              className="flex items-center justify-between rounded-xl border bg-card px-4 py-3 text-left text-sm font-medium transition-colors hover:border-primary/40 hover:bg-muted/40"
            >
              <span className="truncate">{tool.title}</span>
              <ArrowRight className="h-4 w-4 shrink-0 text-muted-foreground" aria-hidden="true" />
            </Link>
          ))}
        </div>
      </div>

      <div className="mt-8 w-full max-w-xl text-left">
        <p className="mb-2 text-center text-xs font-semibold uppercase tracking-wide text-muted-foreground">
          Looking for a tool we don&apos;t have?
        </p>
        <RequestToolForm source="not-found" compact />
      </div>

      <div className="mt-8 flex flex-wrap items-center justify-center gap-4 text-sm">
        <Link href="/tools" className="font-medium text-primary hover:underline">
          Browse all tools
        </Link>
        <Link href="/" className="inline-flex items-center gap-1.5 text-muted-foreground hover:text-foreground">
          <HomeIcon className="h-4 w-4" aria-hidden="true" /> Homepage
        </Link>
      </div>
    </div>
  );
}
