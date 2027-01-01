"use client";

import { usePathname } from "next/navigation";
import { ToolActionBar } from "@/components/tools/ToolActionBar";
import { ToolFeedbackBar } from "@/components/tools/ToolFeedbackBar";
import { ToolUsageTracker } from "@/components/tools/ToolUsageTracker";
import { ToolNewsletterStrip } from "@/components/tools/ToolNewsletterStrip";
import { FavoritesSync } from "@/components/tools/favorites-sync";
import { ToolsSidebar } from "@/components/tools/ToolsSidebar";
import { NavBar } from "@/components/layout/navbar";
import { NavMobile } from "@/components/layout/mobile-nav";
import { SiteFooter } from "@/components/layout/site-footer";

/**
 * 工具工作台外壳 —— 「左侧菜单常驻、右侧只换内容」的唯一实现。
 *
 * 为什么要有这个 route group（2026-12-27）：
 * 此前 `/tools/*` 有自己的 layout（带侧栏），而 `/categories/*`、`/l/*`、
 * `/favorites`、`/recent`、`/presets` 都在 `(marketing)` 组里（只有导航条、没有侧栏）。
 * 结果是从侧栏点「Categories 里任一项」会**整页跳走并丢掉侧栏**——用户看到的就是
 * 「菜单没了、右边一片白」，再点一次侧栏还得重新找位置。
 *
 * route group 不改 URL：`app/(workbench)/categories/<key>` 仍然对外是 `/categories/<key>`。
 * 现在这些页面共享同一个外壳，侧栏与滚动位置都不再被重建。
 *
 * 顺带修掉：`/l/*` 之前挂在顶级 app/l 下，没有 NavBar 也没有 Footer（裸页面）。
 */

export default function WorkbenchLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const pathname = usePathname();

  // 只有单个工具详情页才需要底部操作条，列表/分类/落地页不需要。
  const match = pathname?.match(/^\/tools\/([^/]+)$/);
  const toolId = match?.[1] && match[1] !== "settings" ? match[1] : null;

  return (
    <div className="flex min-h-screen flex-col">
      <NavMobile />
      <NavBar scroll={true} />
      <div className="flex flex-1">
        <FavoritesSync />
        <ToolsSidebar />
        <main className="min-w-0 flex-1">
          {toolId && <ToolUsageTracker key={`track-${toolId}`} toolId={toolId} />}
          {children}
          {/* 反馈条（👍/👎）+ tool_view 埋点：挂在布局层，[tool] 模板页和 image-compress 这类
              独立页都能拿到（此前只在 ToolDetailLayout 里，独立工具页全都没有）。 */}
          {toolId && (
            <div className="mx-auto max-w-5xl px-4 pb-10 sm:px-6 lg:px-8">
              <ToolNewsletterStrip key={`news-${toolId}`} toolId={toolId} />
              <ToolFeedbackBar key={toolId} toolId={toolId} />
            </div>
          )}
        </main>
      </div>
      {/* 工具操作条贴在内容区底部（在页脚之上），并自身 sticky —— 用户不用滚到整页最底才看到收藏按钮 */}
      {toolId && (
        <div className="pointer-events-none sticky bottom-3 z-30 flex justify-center px-4">
          <div className="pointer-events-auto">
            <ToolActionBar toolId={toolId} />
          </div>
        </div>
      )}
      <SiteFooter />
    </div>
  );
}
