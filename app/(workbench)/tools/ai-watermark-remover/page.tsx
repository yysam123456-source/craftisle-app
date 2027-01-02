import { getOverrideAsync } from "@/lib/seo/page-meta-db";
import type { Metadata } from "next";
import WatermarkRemoverClient from "./client";
import ToolDetailSections from "@/components/tools/ToolDetailSections";
import { ToolBreadcrumb } from "@/components/tools/ToolBreadcrumb";
import { relatedToolCards } from "@/lib/tool-slim";
import { ToolJsonLd } from "@/components/tools/ToolJsonLd";
import { constructMetadata } from "@/lib/utils";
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
  // 🔴 单一数据源：title/description 改读 lib/tools.ts 的 toolMeta
  //（与 app/tools/[tool] 动态段一致）。本页是静态段、在 Next.js 中优先于 [tool]，
  // 此前把文案硬编码在本文件 ⇒ 同一工具两个 meta 来源，改 lib/tools.ts 对本页不生效。
  // 原硬编码文案已回填进 toolMeta（措辞与覆盖面不缩水）。
  // 注意：keywords 与 openGraph 仍保留本页专属值（与 toolMeta 通用值不同，属有意为之）。
  const meta = toolMeta["ai-watermark-remover"];
  const ov = await getOverrideAsync(`/tools/ai-watermark-remover`);
  // 优先级：DB 覆盖层 > toolMeta
  const title =
    ov?.title ?? String(meta?.seoTitle || meta?.title || "AI Watermark Remover");
  const description =
    ov?.description ??
    String(meta?.seoDesc || meta?.desc || "Remove AI watermarks online for free.");
  return {
    title,
    description,
    keywords: [
      "remove Gemini watermark free",
      "Gemini AI watermark remover online",
      "remove AI image watermark free",
      "Gemini watermark removal tool",
      "AI image watermark eraser",
      "remove Gemini star logo online",
      "client side watermark remover",
      "Gemini image watermark remover free",
      "AI generated image watermark removal",
      "remove AI watermark from image free",
      "Gemini AI logo remover online",
      "free watermark remover no signup",
      "browser based AI watermark removal",
      "remove Doubao watermark free",
      "Doubao AI watermark remover online",
      "remove Jimeng watermark",
      "Jimeng AI watermark remover free",
      "remove Tongyi watermark",
      "Tongyi AI watermark remover",
      "remove Wenxin watermark",
      "Wenxin AI watermark remover",
      "remove AI watermark online free",
      "AI image watermark removal tool free",
      "how to remove AI image watermark",
      "best free AI watermark remover",
      "AI watermark eraser free no signup",
      "remove AI generated image watermark free",
      "clean AI image for presentation free",
      "remove AI watermark before printing",
      "lossless AI watermark removal free",
    ],
    openGraph: {
      title: "AI Watermark Remover Free — Remove Gemini/Doubao/Jimeng Watermark",
      description:
        "Remove visible watermarks from Gemini, Doubao, Jimeng AI-generated images online free. 100% browser-based, no upload, no registration.",
      type: "website",
      url: toolUrl("ai-watermark-remover"),
      images: ["https://craftisle.com/og-image.png"],
    },
    alternates: {
      canonical: toolUrl("ai-watermark-remover"),
    },
  };
}

export default function AIWatermarkRemoverPage() {
  // 此前本页手写了 faqSchema + howToSchema，既缺 SoftwareApplication，又与其余工具页各写各的
  // —— 这种分叉正是那 8 个静态页结构失控的根因。统一改用共享 ToolJsonLd：
  // 一次产出 SoftwareApplication + FAQPage + HowTo，与 app/tools/[tool]/ 模板同源。
  return (
    <>
      <ToolBreadcrumb
        title={toolMeta["ai-watermark-remover"].title}
        categoryLabel={toolMeta["ai-watermark-remover"].category}
        categorySlug={getToolCategorySlug(toolMeta["ai-watermark-remover"].category)}
      />
      <ToolJsonLd toolId="ai-watermark-remover" />
      <main className="container mx-auto max-w-4xl px-4 py-12 sm:px-6 lg:px-8">
        <div className="mb-8">
          <h1 className="text-3xl font-bold tracking-tight">
            🧹 AI Watermark Remover Free Online
          </h1>
          <p className="mt-2 text-muted-foreground">
            Remove visible watermarks from AI-generated images (Gemini, Doubao,
            Jimeng, Tongyi, Wenxin, Leonardo.ai). Uses reverse alpha blending.
            100% browser-based, no signup, completely free.
          </p>
        </div>

        <div className="rounded-lg border bg-card p-6">
          <WatermarkRemoverClient />
        </div>

        <div className="mt-10 space-y-8">
          <section>
            <h2 className="mb-2 text-xl font-semibold">
              How to Remove AI Image Watermark Free Online
            </h2>
            <ol className="ml-5 list-decimal space-y-1 text-sm text-muted-foreground">
              <li>
                <strong>Upload your AI image</strong> — Drag and drop a JPG, PNG,
                or WebP image generated by AI, or click to browse and select your
                file.
              </li>
              <li>
                <strong>Select the AI platform</strong> — Choose Gemini, Doubao,
                Jimeng, Tongyi, Wenxin, Leonardo.ai, or use "Auto Detect" to
                let the tool identify the platform automatically.
              </li>
              <li>
                <strong>Click "Remove Watermark"</strong> — The tool uses
                reverse alpha blending to mathematically restore the original pixels
                behind the watermark.
              </li>
              <li>
                <strong>Preview and download</strong> — Compare the before and
                after images, then click "Download" to save the cleaned image to
                your device.
              </li>
            </ol>
          </section>

          <section>
            <h2 className="mb-2 text-xl font-semibold">
              Supported AI Platforms
            </h2>
            <p className="mb-3 text-sm text-muted-foreground">
              Our free AI watermark remover supports visible watermark removal
              from the following AI image generation platforms:
            </p>
            <ul className="ml-5 list-disc space-y-1 text-sm text-muted-foreground">
              <li>
                <strong>Gemini (Google AI)</strong> — ⭐ Star logo watermark,
                bottom-right corner. <em>Best support</em> with precise alpha map
                for lossless removal.
              </li>
              <li>
                <strong>Doubao (ByteDance)</strong> — Text watermark. Uses
                estimated alpha map for near-lossless removal.
              </li>
              <li>
                <strong>Jimeng (ByteDance)</strong> — Text/logo watermark.
                Uses estimated alpha map.
              </li>
              <li>
                <strong>Tongyi (Alibaba)</strong> — Text watermark. Uses
                estimated alpha map.
              </li>
              <li>
                <strong>Wenxin (Baidu)</strong> — Text watermark. Uses
                estimated alpha map.
              </li>
              <li>
                <strong>Leonardo.ai</strong> — Logo watermark. Uses estimated
                alpha map.
              </li>
              <li>
                <strong>Auto Detect</strong> — Automatically identifies the AI
                platform by analyzing the watermark position and pattern.
              </li>
            </ul>
          </section>

          <section>
            <h2 className="mb-2 text-xl font-semibold">
              Why Choose Our Free AI Watermark Remover?
            </h2>
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="rounded-lg border p-4">
                <h3 className="font-semibold">100% Free, No Signup</h3>
                <p className="mt-1 text-sm text-muted-foreground">
                  No registration, no payment, no limits. Completely free AI
                  watermark remover online.
                </p>
              </div>
              <div className="rounded-lg border p-4">
                <h3 className="font-semibold">Browser-Based, Private</h3>
                <p className="mt-1 text-sm text-muted-foreground">
                  All processing happens in your browser. Your images are not
                  uploaded to our servers.
                </p>
              </div>
              <div className="rounded-lg border p-4">
                <h3 className="font-semibold">Lossless for Gemini</h3>
                <p className="mt-1 text-sm text-muted-foreground">
                  Uses the exact alpha map from Gemini's official watermark for
                  mathematically lossless removal.
                </p>
              </div>
              <div className="rounded-lg border p-4">
                <h3 className="font-semibold">Fast Processing</h3>
                <p className="mt-1 text-sm text-muted-foreground">
                  No server upload wait time. Process images instantly in your
                  browser with reverse alpha blending.
                </p>
              </div>
            </div>
          </section>

          <section>
            <h2 className="mb-2 text-xl font-semibold">
              Frequently Asked Questions
            </h2>
            <div className="space-y-4">
              <details className="rounded-lg border p-4">
                <summary className="cursor-pointer font-semibold">
                  What AI watermarks can this tool remove?
                </summary>
                <p className="mt-2 text-sm text-muted-foreground">
                  This tool removes <strong>visible watermarks</strong> from
                  Gemini (Google), Doubao (ByteDance), Jimeng (ByteDance),
                  Tongyi (Alibaba), Wenxin (Baidu), and Leonardo.ai. It uses
                  reverse alpha blending to mathematically restore the original
                  pixels behind semi-transparent watermarks.
                </p>
              </details>
              <details className="rounded-lg border p-4">
                <summary className="cursor-pointer font-semibold">
                  Is the watermark removal lossless?
                </summary>
                <p className="mt-2 text-sm text-muted-foreground">
                  For <strong>Gemini images</strong>, the removal is
                  mathematically <strong>lossless</strong> because we use the
                  exact alpha map from the official Gemini watermark. For other
                  platforms (Doubao, Jimeng, etc.), the result is{" "}
                  <strong>near-lossless</strong> using an estimated alpha map.
                </p>
              </details>
              <details className="rounded-lg border p-4">
                <summary className="cursor-pointer font-semibold">
                  Is this tool really free? No signup required?
                </summary>
                <p className="mt-2 text-sm text-muted-foreground">
                  Yes, <strong>completely free</strong>. No signup, no
                  registration, no payment, no hidden fees. All processing
                  happens in your browser. No account needed.
                </p>
              </details>
              <details className="rounded-lg border p-4">
                <summary className="cursor-pointer font-semibold">
                  Are my images uploaded to a server?
                </summary>
                <p className="mt-2 text-sm text-muted-foreground">
                  <strong>No.</strong> All processing happens entirely in your
                  browser. Your images <strong>never leave your device</strong>.
                  This is the most private way to remove AI watermarks.
                </p>
              </details>
              <details className="rounded-lg border p-4">
                <summary className="cursor-pointer font-semibold">
                  Can I remove invisible watermarks like SynthID?
                </summary>
                <p className="mt-2 text-sm text-muted-foreground">
                  No. This tool only removes <strong>visible watermarks</strong>{" "}
                  (semi-transparent logos or text). Invisible watermarks like
                  SynthID, StableSignature, or TreeRing require AI model
                  inference and cannot be removed by this tool.
                </p>
              </details>
              <details className="rounded-lg border p-4">
                <summary className="cursor-pointer font-semibold">
                  How do I remove a Gemini AI watermark?
                </summary>
                <p className="mt-2 text-sm text-muted-foreground">
                  Simply upload your Gemini-generated image (with the ⭐ star logo
                  in the bottom-right corner), select "Gemini" platform, and
                  click "Remove Watermark". The tool will automatically detect and
                  remove the watermark with lossless quality.
                </p>
              </details>
              <details className="rounded-lg border p-4">
                <summary className="cursor-pointer font-semibold">
                  What image formats are supported?
                </summary>
                <p className="mt-2 text-sm text-muted-foreground">
                  JPG/JPEG, PNG, and WebP formats are all supported. The output
                  image will be in PNG format by default for best quality.
                </p>
              </details>
              <details className="rounded-lg border p-4">
                <summary className="cursor-pointer font-semibold">
                  Does removing AI watermarks violate Terms of Service?
                </summary>
                <p className="mt-2 text-sm text-muted-foreground">
                  Removing watermarks may violate the AI platform's Terms of
                  Service. This tool is provided for{" "}
                  <strong>educational and personal use only</strong>. Do not use
                  watermark-removed images for commercial purposes without
                  permission.
                </p>
              </details>
            </div>
          </section>

          <section>
            <h2 className="mb-2 text-xl font-semibold">
              Important Notes
            </h2>
            <ul className="ml-5 list-disc space-y-1 text-sm text-muted-foreground">
              <li>
                This tool only removes <strong>visible</strong> watermarks
                (semi-transparent logos/text). It does not remove invisible
                watermarks (SynthID, StableSignature) or watermarks from
                unsupported tools (DALL-E, Midjourney).
              </li>
              <li>
                Removal quality depends on the watermark type. Gemini has the
                best support (precise alpha map). Other platforms use an
                estimated alpha map.
              </li>
              <li>
                Removing watermarks may violate the AI platform's Terms of
                Service. For personal/educational use only.
              </li>
              <li>
                All processing happens in your browser — no images are uploaded
                to any server.
              </li>
            </ul>
          </section>
        </div>

        {/* 补齐模板提供的正文区块：About / How-to / Use Cases / FAQ / Related Tools */}
        <ToolDetailSections toolId="ai-watermark-remover" meta={toolMeta["ai-watermark-remover"]} related={relatedToolCards("ai-watermark-remover")} />
        <ToolHowToGuide tool="ai-watermark-remover" title="AI Watermark Remover Free Online" />
      </main>
    </>
  );
}
