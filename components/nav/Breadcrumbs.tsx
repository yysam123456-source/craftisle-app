import Link from "next/link";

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
 * 视觉也统一：一个胶囊容器 + 斜杠分隔，末级加粗。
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
      className={`mb-6 inline-flex max-w-full items-center gap-2 overflow-x-auto rounded-full border bg-muted/40 px-4 py-2 text-sm text-muted-foreground ${className}`}
    >
      {items.map((item, i) => {
        const last = i === items.length - 1;
        return (
          <span key={`${item.label}-${i}`} className="flex items-center gap-2 whitespace-nowrap">
            {i > 0 && (
              <span aria-hidden className="text-muted-foreground/50">
                /
              </span>
            )}
            {item.href && !last ? (
              <Link href={item.href} className="transition-colors hover:text-foreground">
                {item.label}
              </Link>
            ) : (
              <span className={last ? "font-medium text-foreground" : undefined}>
                {item.label}
              </span>
            )}
          </span>
        );
      })}
    </nav>
  );
}
