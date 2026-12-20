"use client";

import { usePathname } from "next/navigation";
import { ToolActionBar } from "@/components/tools/ToolActionBar";
import { ToolsSidebar } from "@/components/tools/ToolsSidebar";
import { NavBar } from "@/components/layout/navbar";
import { NavMobile } from "@/components/layout/mobile-nav";
import { SiteFooter } from "@/components/layout/site-footer";

/**
 * Tools layout (client — it needs the pathname for the action bar).
 *
 * 🔴 2026-12-20 (architecture doc §2.9): the visible breadcrumb moved from here
 * to the individual pages (app/tools/[tool]/page.tsx + the 8 static tool pages).
 * This layout used `getToolMeta(toolId)` + `CATEGORY_LIST`, which pulled the
 * whole 500 KB toolMeta record into the client bundle of every /tools page.
 * Those pages already hold `meta` on the server, so they render
 * `<ToolBreadcrumb title categoryLabel categorySlug />` themselves.
 */
export default function ToolsLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const pathname = usePathname();

  // Only show the action bar on individual tool pages, not on the /tools list.
  const match = pathname?.match(/^\/tools\/([^/]+)$/);
  // /tools/settings 是静态页，不是工具详情
  const toolId = match?.[1] && match[1] !== "settings" ? match[1] : null;

  return (
    <div className="flex min-h-screen flex-col">
      <NavMobile />
      <NavBar scroll={true} />
      <div className="flex flex-1">
        <ToolsSidebar />
        <main className="min-w-0 flex-1">
          {children}
        </main>
      </div>
      <SiteFooter />
      {toolId && <ToolActionBar toolId={toolId} />}
    </div>
  );
}
