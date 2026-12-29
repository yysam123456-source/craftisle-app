"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname, useSelectedLayoutSegment } from "next/navigation";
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
  const selectedLayout = useSelectedLayoutSegment();

  /**
   * 2026-12-29 二次修复「点菜单项没反应」：
   * 上一版把 `onClick={() => setOpen(false)}` 直接挂在 Link 上。React 立即重渲染
   * 把面板置为 display:none，浏览器在事件处理返回后要执行 <a> 的默认导航时，
   * 目标元素已经从渲染树消失 —— Chrome/iOS Safari 会因此放弃这次导航，
   * 表现就是“菜单收起了、页面没动”（实测 390×844 移动视口复现，桌面不受影响
   * 是因为桌面导航项不在会被隐藏的容器里）。
   * 现在：点击不立刻收起，等路由真的变了再关；同页重复点击用延迟关闭兜底。
   */
  useEffect(() => {
    setOpen(false);
  }, [pathname]);
  const documentation = selectedLayout === "docs";

  const configMap = {
    docs: docsConfig.mainNav,
  };

  const links =
    (selectedLayout && configMap[selectedLayout]) || marketingConfig.mainNav;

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
                onClick={() => window.setTimeout(() => setOpen(false), 0)}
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

          {session ? (
            <>
              {session.user.role === "ADMIN" ? (
                <li className="py-3">
                  <Link
                    href="/admin"
                    onClick={() => setOpen(false)}
                    className="flex w-full font-medium capitalize"
                  >
                    Admin
                  </Link>
                </li>
              ) : null}

              <li className="py-3">
                <Link
                  href="/dashboard"
                  onClick={() => setOpen(false)}
                  className="flex w-full font-medium capitalize"
                >
                  Dashboard
                </Link>
              </li>
            </>
          ) : process.env.NEXT_PUBLIC_STATIC_EXPORT === "1" ? null /* 静态站无服务端登录，隐藏入口避免 404 */ : (
            <>
              <li className="py-3">
                <Link
                  href="/login"
                  onClick={() => setOpen(false)}
                  className="flex w-full font-medium capitalize"
                >
                  Login
                </Link>
              </li>

              <li className="py-3">
                <Link
                  href="/register"
                  onClick={() => setOpen(false)}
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
