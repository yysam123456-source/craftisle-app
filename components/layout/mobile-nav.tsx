"use client";

import { useEffect, useState, type MouseEvent } from "react";
import Link from "next/link";
import { usePathname, useRouter, useSelectedLayoutSegment } from "next/navigation";
import { Menu, X } from "lucide-react";
import { useSession } from "next-auth/react";

import { docsConfig } from "@/config/docs";
import { marketingConfig } from "@/config/marketing";
import { siteConfig } from "@/config/site";
import { cn } from "@/lib/utils";
import { DocsSidebarNav } from "@/components/docs/sidebar-nav";
import { Icons } from "@/components/shared/icons";

import { ModeToggle } from "./mode-toggle";

export function NavMobile() {
  const { data: session } = useSession();
  const [open, setOpen] = useState(false);
  const pathname = usePathname();
  const router = useRouter();
  const selectedLayout = useSelectedLayoutSegment();

  /**
   * 移动菜单里的链接必须走 router.push，而不是交给 <a> 的默认导航。
   *
   * 2026-12-29 第三次修复（前两版都被线上实测推翻）：
   * 只要点击时同步收起面板，面板 display:none，浏览器随后执行 <a> 默认导航时
   * 目标元素已经不在渲染树里，Chrome/iOS Safari 会放弃这次导航 ——
   * 实测 390×844：菜单收起了、URL 不动，正是用户报告的“点了没反应”。
   * 现在：setOpen(false) 与 router.push 都由 JS 完成，导航不依赖元素可见性；
   * 带修饰键（⌘/Ctrl/Shift）或中键点击时保留浏览器原生“新标签打开”。
   */

  useEffect(() => {
    setOpen(false);
  }, [pathname]);

  const closeAndNavigate = (href: string) => (event: MouseEvent<HTMLAnchorElement>) => {
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || event.button !== 0) {
      setOpen(false);
      return; // 交给浏览器原生行为（新标签/新窗口）
    }
    event.preventDefault();
    setOpen(false);
    router.push(href);
  };
  const documentation = selectedLayout === "docs";

  const configMap = {
    docs: docsConfig.mainNav,
  };

  const links =
    (selectedLayout && configMap[selectedLayout]) || marketingConfig.mainNav;

  // 2027-01-02：这些页面此前在移动端没有任何入口（只藏在 lg 以上才显示的工具栏侧栏里）。
  const moreLinks = [
    // 2027-01-02：Curated Tools（原 /directory/new）与投稿页在移动端此前无入口——补齐，与导航下拉保持同三项。
    { title: "Curated tools", href: "/directory/curated" },
    { title: "Request a listing", href: "/directory/submit" },
    { title: "Favorites", href: "/favorites" },
    { title: "Recently used", href: "/recent" },
    { title: "IndexGuard", href: "/indexguard-lite" },
  ];

  // 打开时锁滚动，关闭时“还原”而不是写死 auto：
  // 原实现把 body.style.overflow 直接置 "auto"，会覆盖全站其它地方设的
  // overflow-x: hidden（以及任何 inline 值），且组件卸载时不清理 —— 表现是
  // 从移动菜单进页面后页面能横向晃动。2026-12-29 修正为快照 + 还原。
  useEffect(() => {
    if (!open) return;
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = previous;
    };
  }, [open]);

  return (
    <>
      <button
        onClick={() => setOpen(!open)}
        aria-expanded={open}
        aria-controls="mobile-nav-panel"
        aria-label={open ? "Close menu" : "Open menu"}
        className={cn(
          "fixed right-2 top-2.5 z-[70] rounded-full p-2 transition-colors duration-200 hover:bg-muted focus:outline-none active:bg-muted md:hidden",
          open && "hover:bg-muted active:bg-muted",
        )}
      >
        {open ? (
          <X className="size-5 text-muted-foreground" />
        ) : (
          <Menu className="size-5 text-muted-foreground" />
        )}
      </button>

      {/*
        2026-12-29 修复「点菜单项没反应 / 关了之后整页点不动」：
          1. 面板原本 z-20，而 NavBar header 是 sticky z-50 —— 打开菜单后顶部
             一条（header 高度）压在面板之上，点在那里既不开页也不关菜单，
             用户看到的就是“点了没反应”；
          2. 面板原本只在 lg 隐藏、按钮却在 md 隐藏，md~lg 区间会出现
             “没有按钮但面板还挂着”的悬空状态。
        现在：面板 z-[60]（高于 header 的 z-50，低于关闭按钮的 z-[70]），
        md 以上统一隐藏，与按钮断点保持一致。
      */}
      <nav
        id="mobile-nav-panel"
        aria-hidden={!open}
        className={cn(
          "fixed inset-0 z-[60] hidden w-full overflow-y-auto overscroll-contain bg-background px-5 pb-10 pt-16 md:hidden",
          open && "block",
        )}
      >
        <ul className="grid divide-y divide-muted">
          {links && links.length > 0 && links.map(({ title, href }) => (
            <li key={href} className="py-3">
              <Link
                href={href}
                onClick={closeAndNavigate(href)}
                // 🔴 2026-12-17：该文件此前完全没有「当前项」指示，顺手补 a11y 缺口。
                aria-current={href === `/${selectedLayout}` ? "page" : undefined}
                className={cn(
                  "flex w-full font-medium capitalize",
                  href === `/${selectedLayout}` && "text-primary",
                )}
              >
                {title}
              </Link>
            </li>
          ))}

          {moreLinks.map((item) => (
            <li key={item.href} className="py-3">
              <Link
                href={item.href}
                onClick={closeAndNavigate(item.href)}
                className="flex w-full text-sm text-foreground/80"
              >
                {item.title}
              </Link>
            </li>
          ))}

          {session ? (
            <>
              {session.user.role === "ADMIN" && process.env.NEXT_PUBLIC_STATIC_EXPORT !== "1" ? (
                <li className="py-3">
                  <Link
                    href="/admin"
                    onClick={closeAndNavigate("/admin")}
                    className="flex w-full font-medium capitalize"
                  >
                    Admin
                  </Link>
                </li>
              ) : null}

              <li className="py-3">
                <Link
                  href="/my"
                  onClick={closeAndNavigate("/my")}
                  className="flex w-full font-medium"
                >
                  My Craftisle
                </Link>
              </li>
            </>
          ) : (
            <>
              <li className="py-3">
                <Link
                  href="/login"
                  onClick={closeAndNavigate("/login")}
                  className="flex w-full font-medium capitalize"
                >
                  Log in
                </Link>
              </li>

              <li className="py-3">
                <Link
                  href="/register"
                  onClick={closeAndNavigate("/register")}
                  className="flex w-full font-medium capitalize"
                >
                  Sign up
                </Link>
              </li>
            </>
          )}
        </ul>

        {documentation ? (
          <div className="mt-8 block md:hidden">
            <DocsSidebarNav setOpen={setOpen} />
          </div>
        ) : null}

        <div className="mt-5 flex items-center justify-end space-x-4">
          <Link href={siteConfig.links.github} target="_blank" rel="noreferrer">
            <Icons.gitHub className="size-6" />
            <span className="sr-only">GitHub</span>
          </Link>
          <ModeToggle />
        </div>
      </nav>
    </>
  );
}
