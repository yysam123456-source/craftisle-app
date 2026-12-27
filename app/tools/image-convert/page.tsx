import { getOverrideAsync } from "@/lib/seo/page-meta-db";
import type { Metadata } from "next";
import ImageConvertClient from "./client";
import { constructMetadata } from "@/lib/utils";
import ToolDetailSections from "@/components/tools/ToolDetailSections";
import { ToolBreadcrumb } from "@/components/tools/ToolBreadcrumb";
import { relatedToolCards } from "@/lib/tool-slim";
import { ToolAlternativeLinks } from "@/components/tools/ToolAlternativeLinks";
import { ToolJsonLd } from "@/components/tools/ToolJsonLd";
import { toolMeta } from "@/lib/tools";
import { toolUrl, getToolCategorySlug } from "@/lib/tool-seo";
import { ToolHowToGuide } from "@/components/tools/ToolHowToGuide";

/**
 * 🔴 2026-10-15：原先是 `export const metadata = ...`（编译期常量），
 * generateMetadata 读不到任何运行时数据 ⇒ page_meta 覆盖层对本页**永久无效**，
 * 自动调优写进去也不会生效。改成函数式并叠加覆盖层，与 app/tools/[tool] 动态段一致。
 */

/**
 * 🔴 2026-10-15：加 revalidate 让本页进入 ISR。
 * 没有它时本页在构建期就把 metadata 烘死，运行时 page_meta 覆盖层写了也不生效
 * （page_meta_override 表里确实有记录，但页面 HTML 是旧的）。
 * 代价：不再是纯静态，首次请求走一次再生。收益：自动调优对本站真的可用。
 */
export const revalidate = 86400;

export async function generateMetadata(): Promise<Metadata> {
  // 🔴 单一数据源：改读 lib/tools.ts 的 toolMeta（与 app/tools/[tool] 动态段一致）。
  // 本页是静态段、在 Next.js 中优先于 [tool]，此前把文案硬编码在本文件
  // ⇒ 同一工具两个 meta 来源，改 lib/tools.ts 对本页不生效。
  // 原硬编码文案已回填进 toolMeta（措辞与覆盖面不缩水）。
  const meta = toolMeta["image-convert"];
  const ov = await getOverrideAsync(`/tools/image-convert`);
  // 优先级：DB 覆盖层 > toolMeta
  const title = ov?.title ?? String(meta?.seoTitle || meta?.title || "Image Converter");
  const description =
    ov?.description ??
    String(meta?.seoDesc || meta?.desc || "Convert images online for free.");
  return constructMetadata({
    title,
    description,
    keywords: meta?.seoKeywords,
    canonical: toolUrl("image-convert"),
  });
}

// 静态段优先于 app/tools/[tool]/ 动态段，故需自行补齐模板提供的正文区块与结构化数据。
// 注：本页与 lib/tools.ts 的 desc/seoTitle/seoDesc 原先都声称支持 AVIF/TIFF，
// 但 app/tools/image-convert/client.tsx 的 Format 类型是 jpeg|png|webp|gif|bmp —— 已按代码对齐。
export default function ImageConvertPage() {
  return (
    <>
      <ToolBreadcrumb
        title={toolMeta["image-convert"].title}
        categoryLabel={toolMeta["image-convert"].category}
        categorySlug={getToolCategorySlug(toolMeta["image-convert"].category)}
      />
    <main className="container mx-auto max-w-4xl px-4 py-12 sm:px-6 lg:px-8">
      <ToolJsonLd toolId="image-convert" />
      <div className="mb-8">
        <h1 className="text-3xl font-bold tracking-tight">
          🔄 Image Converter — Convert JPG, PNG, WebP, AVIF, SVG to JPG/PNG/WebP
        </h1>
        <p className="mt-2 text-muted-foreground">
          Convert between JPG, PNG, WebP, AVIF, SVG, GIF and BMP — including{" "}
          <strong>JFIF to JPG</strong> and <strong>AVIF to JPG</strong> — and hit an exact size
          target such as 100 KB. 100% browser-based: files are never uploaded.
        </p>
        <p className="mt-2 text-sm text-muted-foreground">
          Looking for one specific pair?{" "}
          <a href="/c/heic-to-jpg" className="underline underline-offset-2 hover:no-underline">
            HEIC to JPG
          </a>{" "}
          ·{" "}
          <a href="/c/heic-to-png" className="underline underline-offset-2 hover:no-underline">
            HEIC to PNG
          </a>{" "}
          ·{" "}
          <a href="/c/png-to-jpg" className="underline underline-offset-2 hover:no-underline">
            PNG to JPG
          </a>{" "}
          ·{" "}
          <a href="/c/jpg-to-png" className="underline underline-offset-2 hover:no-underline">
            JPG to PNG
          </a>{" "}
          ·{" "}
          <a href="/c/svg-to-png" className="underline underline-offset-2 hover:no-underline">
            SVG to PNG
          </a>{" "}
          ·{" "}
          <a href="/c/avif-to-jpg" className="underline underline-offset-2 hover:no-underline">
            AVIF to JPG
          </a>{" "}
          ·{" "}
          {/* gif-to-webp 此前只存在于 pairs.ts，无任何页面链到它 ⇒ 孤儿页。
              2026-10-10 补内链；顺带把缺失的 webp-to-png 一并补上（同样无入站）。 */}
          <a href="/c/gif-to-webp" className="underline underline-offset-2 hover:no-underline">
            GIF to WebP
          </a>{" "}
          ·{" "}
          <a href="/c/webp-to-png" className="underline underline-offset-2 hover:no-underline">
            WebP to PNG
          </a>{" "}
          ·{" "}
          {/* PDF 对转（2026-10-10新增，走 pdf.js / pdf-lib 纯客户端通路）*/}
          <a href="/c/pdf-to-jpg" className="underline underline-offset-2 hover:no-underline">
            PDF to JPG
          </a>{" "}
          ·{" "}
          <a href="/c/jpg-to-pdf" className="underline underline-offset-2 hover:no-underline">
            JPG to PDF
          </a>{" "}
          ·{" "}
          {/* png-to-webp / webp-to-jpg 此前同样无入站（孤儿页），一并补上 */}
          <a href="/c/png-to-webp" className="underline underline-offset-2 hover:no-underline">
            PNG to WebP
          </a>{" "}
          ·{" "}
          <a href="/c/webp-to-jpg" className="underline underline-offset-2 hover:no-underline">
            WebP to JPG
          </a>{" "}
          ·{" "}
          <a href="/tools/image-compress" className="underline underline-offset-2 hover:no-underline">
            compress to an exact KB
          </a>
        </p>
      </div>
      <ImageConvertClient />
      <ToolAlternativeLinks toolId="image-convert" meta={toolMeta["image-convert"]} />
      <ToolDetailSections toolId="image-convert" meta={toolMeta["image-convert"]} related={relatedToolCards("image-convert")} />
      <ToolHowToGuide tool="image-convert" title="Image Converter — Convert JPG, PNG, WebP, AVIF, SVG to JPG/PNG/WebP" />
    </main>

    </>
  );
}
