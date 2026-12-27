"use client";

import Link from "next/link";
import { ToolIcon } from "@/components/tools/ToolIcon";
import type { ToolMeta } from "@/lib/tools";
import type { RelatedToolCard } from "@/lib/tool-slim";

/** 把 meta 里已有的关键词字段拼成 JellyKit 式「Also useful for」同义词串。 */
function collectSynonyms(meta: ToolMeta): string[] {
  const out = new Set<string>();
  (meta.seoKeywords || []).forEach((k) => out.add(k.toLowerCase().trim()));
  // 标题/描述中出现的核心词也纳入（去掉停用词）
  const stop = new Set(["free", "online", "tool", "the", "and", "for", "with", "your", "no", "in", "of", "to"]);
  `${meta.title} ${meta.desc}`
    .toLowerCase()
    .split(/[^a-z0-9]+/)
    .filter((w) => w.length > 2 && !stop.has(w))
    .forEach((w) => out.add(w));
  return [...out].slice(0, 12);
}

export default function ToolDetailSections({
  toolId,
  meta,
  related,
}: {
  toolId: string;
  /** Supplied by the server page. This component deliberately does NOT import
   *  toolMeta: doing so shipped every tool's FAQ text to every tool page
   *  (485 KB shared chunk, see architecture doc §2.9). */
  meta: ToolMeta;
  /** Related-tool cards resolved on the server by `relatedToolCards()`. */
  related: RelatedToolCard[];
}) {
  if (!meta) {
    return (
      <div className="mx-auto max-w-5xl px-4 sm:px-6 lg:px-8 py-8">
        <p className="text-sm text-muted-foreground italic">Tool information not found.</p>
      </div>
    );
  }

  const synonyms = collectSynonyms(meta);

  // 互链 = meta.relatedTools（精选，优先）∪ RELATED_TOOLS/同分类兜底（补位）。
  // 🔴 2026-10-16：原先这里只读 meta.relatedTools，导致 lib/related-tools.ts 的
  // getRelatedTools() 兜底从未被任何组件调用（同分类 slice 一条内链都没产生），
  // 而那份配置里还藏着 25 条指向不存在 slug 的死链。现在统一走 mergeRelatedTools：
  // 它会去重、剔除自身、过滤掉 toolMeta 里不存在的 slug，并补足到 8 个。
  // 🔴 2026-12-20：合并改在服务端做（lib/tool-slim.ts 的 relatedToolCards），
  // 因为 mergeRelatedTools 依赖 toolMeta —— 在客户端调用会把整包文案重新拖进 chunk。
  const relatedIds = related;

  return (
    <div className="mx-auto max-w-5xl px-4 sm:px-6 lg:px-8 space-y-10 pb-10 mt-10">
      {/* === Also useful for（同义词串，对齐 JellyKit 工具页模板） === */}
      {synonyms.length > 0 && (
        <section className="flex flex-wrap items-center gap-2 rounded-xl border bg-muted/30 p-4">
          <span className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
            Also useful for:
          </span>
          {synonyms.map((word) => (
            <span
              key={word}
              className="rounded-full bg-background px-2.5 py-1 text-xs text-muted-foreground"
            >
              {word}
            </span>
          ))}
        </section>
      )}

      {/* === Description Section === */}
      <section className="space-y-3">
        <h2 className="text-xl font-semibold">About {meta.title} — Free Online Tool</h2>
        {meta.description ? (
          <div
            className="prose prose-sm max-w-none text-muted-foreground"
            dangerouslySetInnerHTML={{ __html: meta.description }}
          />
        ) : (
          <p className="text-sm text-muted-foreground italic">Description coming soon.</p>
        )}
      </section>

      {/* === How To Use === */}
      <section className="space-y-3">
        <h2 className="text-xl font-semibold">How to Use {meta.title} — Step by Step</h2>
        {meta.howToUse && meta.howToUse.length > 0 ? (
          <ol className="space-y-4">
            {meta.howToUse.map((step, i) => (
              <li key={i} className="ml-5 list-decimal">
                <strong>{step.heading}</strong>
                <p className="text-muted-foreground mt-1">{step.text}</p>
              </li>
            ))}
          </ol>
        ) : (
          <p className="text-sm text-muted-foreground italic">Usage guide coming soon.</p>
        )}
      </section>

      {/* === Use Cases === */}
      <section className="space-y-3">
        <h2 className="text-xl font-semibold">Use Cases for {meta.title}</h2>
        {meta.useCases && meta.useCases.length > 0 ? (
          <div className="grid gap-4 sm:grid-cols-3">
            {meta.useCases.map((uc, i) => (
              <div key={i} className="rounded-xl border bg-card p-4">
                <h3 className="font-semibold">{uc.title}</h3>
                <p className="text-sm text-muted-foreground mt-1">{uc.text}</p>
              </div>
            ))}
          </div>
        ) : (
          <p className="text-sm text-muted-foreground italic">Use cases coming soon.</p>
        )}
      </section>

      {/* === FAQ Section === */}
      <section className="space-y-3">
        <h2 className="text-xl font-semibold">FAQ — {meta.title} Free Online Tool</h2>
        {meta.faq && meta.faq.length > 0 ? (
          <div className="space-y-4">
            {meta.faq.map((item, i) => (
              <details key={i} className="rounded-xl border bg-card p-4">
                <summary className="cursor-pointer font-semibold">{item.q}</summary>
                <p className="mt-2 text-sm text-muted-foreground">{item.a}</p>
              </details>
            ))}
          </div>
        ) : (
          <p className="text-sm text-muted-foreground italic">FAQ coming soon.</p>
        )}
      </section>

      {/* === 反向：工具 → 软件目录（JellyKit 无目录，Craftisle 独有） === */}
      <section className="rounded-xl border bg-muted/30 p-4 text-sm text-muted-foreground">
        Looking for desktop software that does the same thing?{" "}
        <Link
          href={`/directory/search?q=${encodeURIComponent(meta.title)}`}
          className="font-medium text-primary underline underline-offset-2 hover:opacity-80"
        >
          Browse free alternatives in our software directory
        </Link>
        .
      </section>

      {/* === Feedback 闭环（对齐 JellyKit：每页可反馈缺失功能/bug） === */}
      <section className="rounded-xl border bg-muted/30 p-4 text-sm text-muted-foreground">
        Missing a feature or found a bug in {meta.title}?{" "}
        <a
          href={`mailto:hello@craftisle.com?subject=${encodeURIComponent(`Craftisle: ${meta.title}`)}`}
          className="font-medium text-primary underline underline-offset-2 hover:opacity-80"
        >
          Tell us by email
        </a>
        . No account needed — we read every message.
      </section>

      {/* === Related Tools === */}
      <section className="space-y-3">
        <h2 className="text-xl font-semibold">Related Free Online Tools</h2>
        {relatedIds.length > 0 ? (
          <div className="grid gap-4 sm:grid-cols-3">
            {relatedIds.map((tool) => {
              if (!tool) return null;
              return (
                <Link
                  key={tool.id}
                  href={`/tools/${tool.id}`}
                  className="block rounded-xl border bg-card p-4 hover:shadow-md transition"
                >
                  <ToolIcon toolId={tool.id} category={tool.category} size="sm" />
                  <div className="font-semibold mt-1">{tool.title}</div>
                  <div className="text-xs text-muted-foreground mt-1">{tool.desc}</div>
                </Link>
              );
            })}
          </div>
        ) : (
          <p className="text-sm text-muted-foreground italic">Related tools coming soon.</p>
        )}
      </section>
    </div>
  );
}
