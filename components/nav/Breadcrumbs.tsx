import Link from "next/link";
import { ChevronRight } from "lucide-react";

/**
 * 全站唯一的面包屑。
 *
 * 为什么要有这个组件（2026-12-27）：
 * 此前站内至少有 4 套手写面包屑 —— 斜杠分隔的、ChevronRight 分隔的、
 * `opacity-50` 斜杠的，层级还各不相同：工具详情页第三级指向 `/l/<key>-tools`，
 * 侧栏的 Categories 却指向 `/categories/<key>`，于是「面包屑里的分类」和
 * 「菜单里的分类」是两个不同的 URL，同一个分类看起来像两处不同位置。
 *
 * 现在统一成一条链路，且与侧栏完全同源：
 *
 *   /tools                     Home / Tools
 *   /categories/<key>          Home / Tools / <Category>
 *   /tools/<slug>              Home / Tools / <Category> / <Tool>
 *   /tools/input/<type>        Home / Tools / <Type> files
 *   /favorites | /recent | …   Home / Tools / <Page>
 *   /blog/how-to/<slug>        Home / Tools / <Tool> / How-to
 *   /l 与 /l/<slug>            Home / Topics / <Guide>
 *
 * 2027-01-01 交互修复（用户反馈「api-finder 面包屑点不动」）：
 *   - 改成语义化 <ol>/<li> + aria-current="page"（读屏能识别当前页）；
 *   - 每个可点项都是真实 <a href>，带内边距与 hover 下划线，命中区 ≥ 28px 高；
 *   - 容器显式 `relative z-10`，避免被页面装饰层/广告容器盖住点击区；
 *   - 横向可滚动且每项 `shrink-0`，窄屏不会把文字挤成两行。
 */

export type Crumb = { label: string; href?: string };

export function Breadcrumbs({
  items,
  className = "",
}: {
  items: Crumb[];
  className?: string;
}) {
  return (
    <nav
      aria-label="breadcrumb"
      className={`relative z-10 mb-6 flex w-fit max-w-full items-center overflow-x-auto rounded-full border bg-muted/40 px-2 py-1 text-sm text-muted-foreground ${className}`}
    >
      <ol className="flex items-center gap-0.5">
        {items.map((item, i) => {
          const last = i === items.length - 1;
          return (
            <li
              key={`${item.label}-${i}`}
              className="flex shrink-0 items-center gap-0.5 whitespace-nowrap"
            >
              {i > 0 && (
                <ChevronRight
                  aria-hidden="true"
                  className="h-3.5 w-3.5 shrink-0 text-muted-foreground/50"
                />
              )}
              {item.href && !last ? (
                <Link
                  href={item.href}
                  className="inline-flex min-h-7 items-center rounded-full px-2 py-1 leading-none transition-colors hover:bg-background hover:text-foreground hover:underline underline-offset-4"
                >
                  {item.label}
                </Link>
              ) : (
                <span
                  aria-current={last ? "page" : undefined}
                  className="inline-flex min-h-7 items-center px-2 py-1 font-medium leading-none text-foreground"
                >
                  {item.label}
                </span>
              )}
            </li>
          );
        })}
      </ol>
    </nav>
  );
}
