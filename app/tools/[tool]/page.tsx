import { clipTitleSubject } from "@/lib/seo/title";
import { toolMeta } from "@/lib/tools";
import { getToolDefinition } from "@/lib/image-tools/registry";
import { ImageToolPage } from "@/components/tools/image-tool-page";
import { ToolDetailLayout } from "@/components/tools/ToolDetailLayout";
import { ToolBreadcrumb } from "@/components/tools/ToolBreadcrumb";
import ToolDetailSections from "@/components/tools/ToolDetailSections";
import { ToolAlternativeLinks } from "@/components/tools/ToolAlternativeLinks";
import { ToolLoader } from "@/lib/tool-components";
import { relatedToolCards, buildToolTitles } from "@/lib/tool-slim";
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import Link from "next/link";
import { constructMetadata } from "@/lib/utils";
import { getOverrideAsync } from "@/lib/seo/page-meta-db";
import { buildToolJsonLd, getToolCategorySlug, toolUrl } from "@/lib/tool-seo";

interface ToolPageProps {
  params: Promise<{ tool: string }>;
}

/**
 * 构建期预渲染全部工具页。
 *
 * 此前本页没有任何 generateStaticParams / dynamic / revalidate 声明，164 个工具页
 * 全部走动态 SSR —— 每次请求都要在服务器渲染一遍，HTML 也不进 CDN 缓存。
 * 页面数据全部来自构建期的 toolMeta，天然是静态的，没有理由不做预渲染。
 *
 * dynamicParams = false：未列出的 slug 直接 404。
 * 这一点很重要 —— getToolMeta() 带有兜底 stub（`toolMeta[x] || {title: x, ...}`），
 * 永远不返回 undefined，所以旧代码里的 `if (!meta) notFound()` 从来不会触发，
 * 任意 /tools/<乱码> 都会返回一个 200 的桩页面，等于一台软 404 生成器。
 * 已核对：17 个 imageToolIds 全部存在于 toolMeta，故收紧后不会误伤任何正常工具。
 */
export const dynamicParams = false;

/**
 * 🔴 2026-10-15：加 revalidate，否则 page_meta 覆盖层对工具页永久无效。
 *
 * 本段有 generateStaticParams + dynamicParams=false ⇒ 176 个工具页在**构建期**
 * 就把 metadata 烘进静态 HTML。运行时写 DB 覆盖层，页面不会重新生成，
 * 于是 auto-tune 报 `savedToDb: 1` 而线上 title 纹丝不动。
 *
 * revalidate = 7200 让页面进入 ISR：覆盖层写入后最多 2 小时全站生效，
 * 代价是这批页面不再是纯静态（首次请求会走一次再生）。
 * 换来的是「零部署改 meta」这个能力真的存在。
 */
export const revalidate = 86400;

export function generateStaticParams() {
  return Object.keys(toolMeta).map((tool) => ({ tool }));
}

export async function generateMetadata({ params }: ToolPageProps): Promise<Metadata> {
  const { tool } = await params;
  // 直查 toolMeta，理由同下（getToolMeta 永不返回 undefined）
  const meta = toolMeta[tool];
  if (!meta) return {};

  // 叠加自动优化器写入的 DB 覆盖层（长尾词 meta 重写，零部署即时生效）。
  // 覆盖层不存在时回退静态 toolMeta，行为不变。
  const route = `/tools/${tool}`;
  const ov = await getOverrideAsync(route);
  const title = clipTitleSubject(ov?.title ?? String(meta.seoTitle || `${meta.title}`));
  const description = ov?.description ?? String(meta.seoDesc || meta.desc || "Free online tool");

  const md = constructMetadata({
    title,
    description,
    keywords: meta.seoKeywords,
    // canonical 必须显式传入：constructMetadata 里写的是
    //   alternates: canonical ? { canonical } : undefined
    // 不传就完全没有 canonical，而且 openGraph.url 会回退到站点根
    // ⇒ 此前 156 个走本模板的工具页既无 canonical，OG url 又全部指向首页。
    canonical: toolUrl(tool),
  });

  return md;
}

/**
 * 指向工具使用教程的入口。
 *
 * 600 个 /blog/how-to/<tool> 页此前站内零入链（只有 /blog/how-to 一个巨型列表页兜着），
 * 等于每个教程页都缺少来自工具详情页的上下文传递。这里按工具一一对应地补一条。
 */
function ToolHowToGuide({ tool, title }: { tool: string; title: string }) {
  return (
    <section className="mx-auto mt-8 max-w-3xl px-4 pb-4">
      <Link
        href={`/blog/how-to/${tool}`}
        className="block rounded-lg border p-4 transition-colors hover:border-primary"
      >
        <p className="text-sm font-medium">How to use {title}</p>
        <p className="mt-1 text-sm text-muted-foreground">
          Step-by-step guide, use cases and FAQ — no signup required. →
        </p>
      </Link>
    </section>
  );
}

export default async function ToolPage({ params }: ToolPageProps) {
  const { tool } = await params;
  const definition = getToolDefinition(tool);
  // 必须直查 toolMeta —— getToolMeta() 带兜底 stub（永不返回 undefined），
  // 会让下面这个 notFound() 永远不触发，任意 slug 都渲染成 200 的桩页面。
  const meta = toolMeta[tool];

  if (!meta) {
    notFound();
  }

  const jsonLd = buildToolJsonLd(tool, meta);
  const categorySlug = getToolCategorySlug(meta.category);
  // 互链在服务端解析（lib/tool-slim.ts 的 relatedToolCards）：客户端组件只吃
  // 已经算好的卡片数组，避免把 500 KB 的 toolMeta 拖回客户端 chunk（§2.9）。
  const related = relatedToolCards(tool, 8);

  // Image tools: use ImageToolPage
  if (definition) {
    const clientDef = {
      id: definition.id,
      acceptTypes: definition.acceptTypes,
      maxFileSize: definition.maxFileSize,
    };
    return (
      <>
        <ToolBreadcrumb title={meta.title} categoryLabel={meta.category} categorySlug={categorySlug} />
        <ToolDetailLayout toolId={tool} categorySlug={categorySlug} meta={meta} jsonLd={jsonLd} externalUrl={meta.url} author="Craftisle Team">
          <ImageToolPage toolId={tool} definition={clientDef} toolTitles={buildToolTitles(Object.keys(toolMeta))} />
          <ToolDetailSections toolId={tool} meta={meta} related={related} />
          <ToolAlternativeLinks toolId={tool} meta={meta} />
          <ToolHowToGuide tool={tool} title={meta.title} />
        </ToolDetailLayout>
      </>
    );
  }

  // Non-image tools: try ToolLoader first, fallback to ToolDetailSections
  return (
    <>
      <ToolBreadcrumb title={meta.title} categoryLabel={meta.category} categorySlug={categorySlug} />
      <ToolDetailLayout toolId={tool} categorySlug={categorySlug} meta={meta} jsonLd={jsonLd} externalUrl={meta.url} author="Craftisle Team">
        <ToolLoader toolId={tool} />
        <ToolDetailSections toolId={tool} meta={meta} related={related} />
        <ToolAlternativeLinks toolId={tool} meta={meta} />
        <ToolHowToGuide tool={tool} title={meta.title} />
      </ToolDetailLayout>
    </>
  );
}
