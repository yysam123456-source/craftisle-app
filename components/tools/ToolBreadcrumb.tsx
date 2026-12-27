"use client";

/**
 * Visible breadcrumb for /tools/<slug> pages.
 *
 * 🔴 2026-12-20 (architecture doc §2.9): this used to read `toolMeta[toolId]`
 * and `usePathname()`, which forced the whole toolMeta record into the shared
 * client chunk on every tool page. It now takes the three values it renders
 * from the server page and stays a dumb, dependency-free nav.
 *
 * 🔴 2026-12-27 层级收口：
 * 第三级以前指 `/l/<key>-tools` —— 与左侧菜单的 `/categories/<key>` 是两个 URL，
 * 同一个分类看起来像两个不同位置；对没有落地页的分类（device）还会直接拼出
 * `/l/device-tools` 这个不存在的地址（线上 404，站内 13 处入链）。
 * 现在统一指 `/categories/<key>`，与侧栏完全同源；`other` 仍回落到查询串筛选。
 */

import Link from "next/link";
import { Breadcrumbs } from "@/components/nav/Breadcrumbs";

export function ToolBreadcrumb({
  title,
  categoryLabel,
  categorySlug,
}: {
  title: string;
  categoryLabel: string;
  /** CATEGORIES key, e.g. "utility" — links to /categories/<key>. */
  categorySlug: string;
}) {
  const categoryHref =
    categorySlug === "other" ? `/tools?category=${categorySlug}` : `/categories/${categorySlug}`;

  return (
    <div className="mx-auto max-w-5xl px-4 pt-6">
      <Breadcrumbs
        items={[
          { label: "Home", href: "/" },
          { label: "Tools", href: "/tools" },
          { label: categoryLabel, href: categoryHref },
          { label: title },
        ]}
      />
    </div>
  );
}
