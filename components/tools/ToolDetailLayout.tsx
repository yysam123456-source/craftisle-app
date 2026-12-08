"use client";

import { Button } from "@/components/ui/button";
import { imageToolIds } from "@/lib/image-tools/ids";

/**
 * imageToolIds 中的工具都由 `POST /api/tools/[tool]` 在服务端处理（sharp），
 * 文件会被上传。例外是 image-compress / image-convert —— 它们有同名静态页
 * （canvas 客户端版），静态段优先于 [tool] 动态段，所以实际上不上传。
 */
const SHADOWED_BY_STATIC_PAGE = new Set(["image-compress", "image-convert"]);
import { Badge } from "@/components/ui/badge";
import { ExternalLink } from "lucide-react";
import Link from "next/link";
import type { ToolMeta } from "@/lib/tools";
import { toolMeta } from "@/lib/tools";

interface ToolDetailLayoutProps {
  toolId: string;
  categorySlug: string;
  meta: ToolMeta;
  children?: React.ReactNode;
  /** JsonLD structured data (inject as <script type="application/ld+json">) */
  jsonLd?: Record<string, unknown>;
  /** External URL — when set, show "Open Tool ↗" button below description */
  externalUrl?: string;
  /** Author name to display below description (optional, defaults to "Craftisle Team") */
  author?: string;
}

export function ToolDetailLayout({
  toolId,
  categorySlug,
  meta,
  children,
  jsonLd,
  externalUrl,
  author,
}: ToolDetailLayoutProps) {
  // 该工具的图片是否会被上传到服务端处理。用于下方的 Quick Answer 区块 ——
  // 那里原先对所有工具硬编码「100% client-side processing」，而那 13 个走
  // 服务端 sharp 的工具其实会上传文件，等于在隐私这个点上给了用户错误答案。
  const uploadsToServer =
    imageToolIds.includes(toolId) && !SHADOWED_BY_STATIC_PAGE.has(toolId);

  return (
    <div className="mx-auto max-w-5xl px-4 py-8 space-y-10">
      {/* === JsonLD === */}
      {jsonLd && (
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
        />
      )}

      {/* === FAQPage JSON-LD (SEO optimization) === */}
      {meta.faq && meta.faq.length > 0 && (
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{
            __html: JSON.stringify({
              "@context": "https://schema.org",
              "@type": "FAQPage",
              mainEntity: meta.faq.map(item => ({
                "@type": "Question",
                name: item.q,
                acceptedAnswer: {
                  "@type": "Answer",
                  text: item.a,
                },
              })),
            }),
          }}
        />
      )}

      {/* === Tool Header === */}
      <div className="space-y-3">
        <div className="flex items-center gap-2 flex-wrap">
          <span className="text-2xl">{meta.icon}</span>
          <h1 className="text-2xl font-bold">{meta.title}</h1>
          {meta.badge && (
            <Badge variant="secondary" className="text-xs">
              {meta.badge}
            </Badge>
          )}
        </div>
        {/* Quick Answer Box (GEO optimization) */}
        <div className="quick-answer bg-blue-50 border-l-4 border-blue-400 p-4 rounded-r-lg">
          <h2 className="text-base font-semibold text-blue-900 mb-1">
            What is {meta.title}? (Quick Answer)
          </h2>
          <p className="text-sm text-blue-800 leading-relaxed">
            {meta.desc}{" "}
            {uploadsToServer
              ? "Free online tool, no registration required. Files are uploaded to our servers for processing and are not stored afterwards."
              : "Free online tool, no registration required, 100% client-side processing — your files never leave your device."}
          </p>
        </div>
        <p className="text-muted-foreground max-w-2xl">{meta.desc}</p>
        {author && (
          <p className="text-sm text-muted-foreground">
            By {author}
          </p>
        )}
        {externalUrl && (
          <div className="pt-2">
            <a href={externalUrl} target="_blank" rel="noopener noreferrer">
              <Button size="lg" className="gap-2 text-base px-6">
                Open Tool <ExternalLink className="h-4 w-4" />
              </Button>
            </a>
          </div>
        )}
        {/* === Tool guide link (data-driven via toolMeta.guideSlug) === */}
        {meta.guideSlug && (
          <p className="text-sm text-muted-foreground">
            New to this tool?{" "}
            <Link
              href={`/blog/tools/${meta.guideSlug}`}
              className="text-primary font-medium underline underline-offset-4 hover:opacity-80"
            >
              Read the {meta.title} guide
            </Link>{" "}
            for what it does, when to use it, and the common mistakes to avoid.
          </p>
        )}
      </div>

      {/* === 输入区信任提示（对齐 JellyKit：文件不离开设备 + 三种输入方式） === */}
      <div className="flex flex-wrap items-center gap-x-4 gap-y-1 rounded-lg border border-dashed bg-muted/20 px-4 py-2 text-xs text-muted-foreground">
        <span className="inline-flex items-center gap-1.5">
          <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
          {uploadsToServer
            ? "Files are processed on our servers and not stored"
            : "Your files stay on this device"}
        </span>
        <span>Free, no sign-up, no watermark</span>
        <span>Drop / choose file or paste Ctrl+V</span>
      </div>

      {/* === Content (children) === */}
      <div>{children}</div>
    </div>
  );
}
