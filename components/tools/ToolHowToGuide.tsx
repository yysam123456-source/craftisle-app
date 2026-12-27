import Link from "next/link";

/**
 * 指向工具使用教程（/blog/how-to/<tool>）的入口卡片。
 *
 * 全站 600 个 how-to 页此前只有 /blog/how-to 一个巨型列表页兜着，等于每个教程页
 * 都缺少来自对应工具页的上下文入链。动态工具模板（app/tools/[tool]）与静态工具页
 * 共用这一张卡片，避免两处各写一份导致样式与文案漂移。
 */
export function ToolHowToGuide({ tool, title }: { tool: string; title: string }) {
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
