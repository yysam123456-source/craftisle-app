"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/utils";

/**
 * 目录二级导航（2027-01-02，替代原来藏在导航 hover 下拉里的入口）
 *
 * 旧实现的问题：Directory 的入口只在桌面端 hover 下拉里，鼠标斜着移向菜单就消失，
 * 手机上更是完全点不到。现在改成：顶部导航 Directory 直接进 /directory，所有目录页面
 * 顶部常驻一条可横滑的二级导航（Browse / Curated tools · N / Request a listing / Self-hosted），
 * 任何设备一眼可见、一键可达，并随滚动吸顶。
 */
const ITEMS: Array<{ title: string; href: string; countKey?: "curated" }> = [
  { title: "Browse directory", href: "/directory" },
  { title: "Curated tools", href: "/directory/curated", countKey: "curated" },
  { title: "Request a listing", href: "/directory/submit" },
  { title: "Self-hosted", href: "/directory/self-hosted" },
];

export function DirectorySubnav({ curatedCount }: { curatedCount: number }) {
  const pathname = usePathname() || "";
  const clean = pathname.replace(/\/+$/, "") || "/";

  const active = (href: string) => {
    if (href === "/directory") return clean === "/directory";
    if (href === "/directory/self-hosted") return clean === "/directory/self-hosted" || clean.includes("/directory/self-hosted/");
    return clean === href || clean.startsWith(href + "/");
  };

  return (
    <div className="sticky top-14 z-30 border-b border-border/50 bg-background/90 backdrop-blur">
      <nav aria-label="Directory sections" className="mx-auto max-w-6xl px-4 py-2 sm:px-6 lg:px-8">
        <div className="flex items-center gap-1.5 overflow-x-auto whitespace-nowrap text-sm [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
          {ITEMS.map((item) => {
            const on = active(item.href);
            const label = item.countKey === "curated" ? `${item.title} · ${curatedCount}` : item.title;
            return (
              <Link
                key={item.href}
                href={item.href}
                aria-current={on ? "page" : undefined}
                className={cn(
                  "shrink-0 rounded-full px-3.5 py-1.5 font-medium transition-colors",
                  on
                    ? "bg-primary text-primary-foreground"
                    : "border border-border text-foreground/80 hover:border-primary hover:text-foreground",
                )}
              >
                {label}
              </Link>
            );
          })}
        </div>
      </nav>
    </div>
  );
}
