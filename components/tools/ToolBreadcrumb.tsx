"use client";

/**
 * Visible breadcrumb for /tools/<slug> pages.
 *
 * 🔴 2026-12-20 (architecture doc §2.9): this used to read `toolMeta[toolId]`
 * and `usePathname()`, which forced the whole toolMeta record into the shared
 * client chunk on every tool page. It now takes the three values it renders
 * from the server page and stays a dumb, dependency-free nav.
 */

import Link from "next/link";
import { ChevronRight } from "lucide-react";

export function ToolBreadcrumb({
  title,
  categoryLabel,
  categorySlug,
}: {
  title: string;
  categoryLabel: string;
  /** CATEGORIES key, e.g. "utility" — used to build /l/<key>-tools. */
  categorySlug: string;
}) {
  // Real category landing pages exist at /l/<key>-tools for the 11 usable keys;
  // "other" has no landing page, so it falls back to the query-string filter.
  const categoryHref =
    categorySlug === "other" ? `/tools?category=${categorySlug}` : `/l/${categorySlug}-tools`;

  return (
    <nav className="flex items-center gap-1 text-sm text-muted-foreground px-4 pt-6 max-w-5xl mx-auto">
      <Link href="/" className="hover:text-foreground">
        Home
      </Link>
      <ChevronRight className="h-3 w-3" />
      <Link href="/tools" className="hover:text-foreground">
        Tools
      </Link>
      <ChevronRight className="h-3 w-3" />
      <Link href={categoryHref} className="hover:text-foreground">
        {categoryLabel}
      </Link>
      <ChevronRight className="h-3 w-3" />
      <span className="text-foreground font-medium">{title}</span>
    </nav>
  );
}
