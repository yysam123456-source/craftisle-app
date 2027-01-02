"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  ChevronLeft,
  ChevronRight,
  LayoutGrid,
  Star,
  Clock,
  Settings,
  ShieldCheck,
  Wrench,
  Sparkles,
  BookmarkCheck,
} from "lucide-react";
import { CATEGORY_LIST } from "@/lib/tool-categories";
import { cn } from "@/lib/utils";

const STORAGE_KEY = "craftisle-sidebar-collapsed";

/**
 * 工具区侧栏 —— JellyKit L1-3 对齐。
 * 可折叠（状态存本地）、分类直达、Favorites/Recent/Settings/Privacy 入口。
 * 仅在 /tools 布局内渲染，不侵入首页与营销页。
 */
export function ToolsSidebar() {
  const [collapsed, setCollapsed] = useState(false);
  const [ready, setReady] = useState(false);
  const pathname = usePathname();

  useEffect(() => {
    try {
      setCollapsed(localStorage.getItem(STORAGE_KEY) === "1");
    } catch {
      // ignore
    }
    setReady(true);
  }, []);

  const toggle = () => {
    setCollapsed((prev) => {
      const next = !prev;
      try {
        localStorage.setItem(STORAGE_KEY, next ? "1" : "0");
      } catch {
        // ignore
      }
      return next;
    });
  };

  const navItems = [
    { href: "/tools", label: "All tools", icon: LayoutGrid },
    { href: "/presets", label: "Presets", icon: Sparkles },
    { href: "/favorites", label: "Favorites", icon: Star },
    { href: "/recent", label: "Recently used", icon: Clock },
    { href: "/my", label: "My toolkit", icon: BookmarkCheck },
    { href: "/tools/settings", label: "Settings", icon: Settings },
    { href: "/privacy", label: "Privacy", icon: ShieldCheck },
  ];

  return (
    <aside
      className={cn(
        "hidden lg:flex shrink-0 flex-col border-r bg-muted/20 transition-all duration-200",
        collapsed ? "w-14" : "w-56",
      )}
    >
      <div className="flex items-center justify-between px-3 py-3">
        {!collapsed && (
          <span className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
            <Wrench className="h-3.5 w-3.5" /> Tools
          </span>
        )}
        <button
          onClick={toggle}
          className="ml-auto rounded-md p-1.5 text-muted-foreground hover:bg-muted"
          aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
          title={collapsed ? "Expand sidebar" : "Collapse sidebar"}
        >
          {collapsed ? <ChevronRight className="h-4 w-4" /> : <ChevronLeft className="h-4 w-4" />}
        </button>
      </div>

      <nav className="flex-1 space-y-1 px-2 pb-4">
        {navItems.map(({ href, label, icon: Icon }) => {
          const active = pathname === href;
          return (
            <Link
              key={href}
              href={href}
              title={collapsed ? label : undefined}
              className={cn(
                "flex items-center gap-2 rounded-md px-2.5 py-2 text-sm transition-colors",
                active
                  ? "bg-primary/10 font-medium text-primary"
                  : "text-muted-foreground hover:bg-muted hover:text-foreground",
              )}
            >
              <Icon className="h-4 w-4 shrink-0" />
              {!collapsed && <span className="truncate">{label}</span>}
            </Link>
          );
        })}

        {!collapsed && (
          <>
            <p className="px-2.5 pt-4 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
              Categories
            </p>
            {CATEGORY_LIST.filter(({ key }) => key !== "other").map(({ key, label }) => (
              <Link
                key={key}
                href={`/categories/${key}`}
                className="block truncate rounded-md px-2.5 py-1.5 text-xs text-muted-foreground hover:bg-muted hover:text-foreground"
              >
                {label}
              </Link>
            ))}
          </>
        )}
      </nav>

      {!ready && <span className="sr-only">Loading preferences</span>}
    </aside>
  );
}
