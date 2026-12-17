import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowRight, Star } from "lucide-react";
import { CATEGORIES, CATEGORY_LIST, toolMeta, type ToolMeta } from "@/lib/tools";
import { getFeatured } from "@/lib/tool-featured";
import { STANDALONE_TOOL_PATHS } from "@/lib/tool-seo";
import { constructMetadata } from "@/lib/utils";

interface PageProps {
  params: Promise<{ key: string }>;
}

/** 12 个类目页全部静态预渲染。 */
export function generateStaticParams() {
  return CATEGORY_LIST.map(({ key }) => ({ key }));
}

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { key } = await params;
  const label = CATEGORIES[key as keyof typeof CATEGORIES];
  if (!label) return {};
  return constructMetadata({
    title: `${label} — Free Online Tools`,
    description: `Browse free ${label.toLowerCase()} that run in your browser. No signup, no upload.`,
    path: `/categories/${key}`,
  });
}

export default async function CategoryPage({ params }: PageProps) {
  const { key } = await params;
  const label = CATEGORIES[key as keyof typeof CATEGORIES];
  if (!label) notFound();

  // 该类目下全部工具（tools.ts 中 category 可能是 CATEGORIES.x 常量或硬编码 label）
  //
  // 🔴 2026-12-17（v2 收口）：排除已升为顶层独立页的工具（free-ai-api-finder →
  //    /api-finder），否则 /categories/dev 的 Featured / Popular / All 三张榜和
  //    「N tools」文案仍把它当一个 Developer Tool 展示。与 app/tools/page.tsx
  //    共用同一事实源（lib/tool-seo.ts 的 STANDALONE_TOOL_PATHS），不另立名单。
  const standaloneToolIds = new Set(Object.keys(STANDALONE_TOOL_PATHS));
  const ids = Object.keys(toolMeta).filter((id) => {
    if (standaloneToolIds.has(id)) return false;
    const c = toolMeta[id].category;
    return c === label || c === key;
  });
  const isValid = (slug: string) => ids.includes(slug);
  const featured = getFeatured(label, isValid);
  const popular = [...ids]
    .sort((a, b) => (toolMeta[b].stars || 0) - (toolMeta[a].stars || 0))
    .slice(0, 8);
  const all = [...ids].sort((a, b) => a.localeCompare(b));

  return (
    <main className="mx-auto max-w-5xl px-4 py-12 sm:px-6 lg:px-8">
      <nav aria-label="breadcrumb" className="mb-6 flex items-center gap-2 text-sm text-muted-foreground">
        <Link href="/" className="hover:text-foreground">Home</Link>
        <span>/</span>
        <Link href="/tools" className="hover:text-foreground">Tools</Link>
        <span>/</span>
        <span className="text-foreground font-medium">{label}</span>
      </nav>

      <h1 className="text-3xl font-bold tracking-tight sm:text-4xl">{label}</h1>
      <p className="mt-3 text-lg text-muted-foreground">
        Edit, convert and explore {label.toLowerCase()} locally in your browser. {ids.length} tools, everything runs locally.
      </p>

      {featured.length > 0 && (
        <section className="mt-10">
          <h2 className="text-xl font-semibold">Featured</h2>
          <div className="mt-4 grid gap-4 sm:grid-cols-3">
            {featured.map((id) => {
              const m: ToolMeta = toolMeta[id];
              return (
                <Link
                  key={id}
                  href={`/tools/${id}`}
                  className="group rounded-xl border bg-card p-5 transition hover:shadow-md"
                >
                  <div className="text-2xl">{m.icon}</div>
                  <h3 className="mt-2 font-semibold group-hover:underline">{m.title}</h3>
                  <p className="mt-1 text-sm text-muted-foreground">{m.desc}</p>
                  <span className="mt-3 inline-flex items-center gap-1 text-sm font-medium text-primary">
                    Open <ArrowRight className="h-3.5 w-3.5" />
                  </span>
                </Link>
              );
            })}
          </div>
        </section>
      )}

      {popular.length > 0 && (
        <section className="mt-10">
          <h2 className="text-xl font-semibold">Popular</h2>
          <ul className="mt-4 grid gap-2 sm:grid-cols-2">
            {popular.map((id) => (
              <li key={id}>
                <Link
                  href={`/tools/${id}`}
                  className="flex items-center justify-between gap-2 rounded-lg border bg-card px-4 py-3 text-sm hover:bg-accent"
                >
                  <span className="min-w-0">
                    <span className="font-medium">{toolMeta[id].title}</span>
                    <span className="ml-2 text-muted-foreground">{toolMeta[id].desc}</span>
                  </span>
                  {toolMeta[id].stars && (
                    <span className="inline-flex shrink-0 items-center gap-1 text-xs text-amber-500">
                      <Star className="h-3 w-3 fill-current" />
                      {toolMeta[id].stars}
                    </span>
                  )}
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}

      <section className="mt-10">
        <div className="flex items-center justify-between gap-4">
          <h2 className="text-xl font-semibold">All {label} tools ({all.length})</h2>
          <Link
            href={`/tools?category=${encodeURIComponent(label)}`}
            className="inline-flex items-center gap-1 text-sm font-medium text-primary hover:underline"
          >
            Sort &amp; filter in Tools <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </div>
        <ul className="mt-4 grid gap-2 sm:grid-cols-2">
          {all.map((id) => (
            <li key={id}>
              <Link
                href={`/tools/${id}`}
                className="block rounded-lg border bg-card px-4 py-3 text-sm hover:bg-accent"
              >
                <span className="font-medium">{toolMeta[id].title}</span>
                <span className="ml-2 text-muted-foreground">{toolMeta[id].desc}</span>
              </Link>
            </li>
          ))}
        </ul>
      </section>
    </main>
  );
}
