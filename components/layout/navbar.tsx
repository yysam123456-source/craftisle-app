"use client";

import { useContext } from "react";
import Link from "next/link";
import { useSelectedLayoutSegment } from "next/navigation";
import { useSession } from "next-auth/react";

import { docsConfig } from "@/config/docs";
import { marketingConfig } from "@/config/marketing";
import { siteConfig } from "@/config/site";
import { cn } from "@/lib/utils";
import { useScroll } from "@/hooks/use-scroll";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { DocsSearch } from "@/components/docs/search";
import { ModalContext } from "@/components/modals/providers";
import { LanguageSwitcher } from "@/components/language-switcher";
import { Logo } from "@/components/shared/logo";
import { Icons } from "@/components/shared/icons";
import MaxWidthWrapper from "@/components/shared/max-width-wrapper";

interface NavBarProps {
  scroll?: boolean;
  large?: boolean;
}

export function NavBar({ scroll = false }: NavBarProps) {
  const scrolled = useScroll(50);
  const { data: session, status } = useSession();
  const { setShowSignInModal } = useContext(ModalContext);

  const selectedLayout = useSelectedLayoutSegment();
  const documentation = selectedLayout === "docs";

  const configMap = {
    docs: docsConfig.mainNav,
  };

  const links =
    (selectedLayout && configMap[selectedLayout]) || marketingConfig.mainNav;

  return (
    <header
      className={`sticky top-0 z-50 flex w-full justify-center backdrop-blur-xl bg-background/70 border-b border-border/40 transition-all duration-300 ${
        scroll ? (scrolled ? "shadow-sm border-border/60" : "bg-transparent border-transparent") : "border-border/60 shadow-sm"
      }`}
    >
      <MaxWidthWrapper
        className="flex h-14 items-center justify-between py-4"
        large={documentation}
      >
        <div className="flex gap-6 md:gap-10">
          <Link href="/" className="flex items-center">
            <Logo className="h-8 w-auto" />
          </Link>

          {links && links.length > 0 ? (
            <nav className="hidden md:flex items-center gap-1">
              {links.map((item, index) => {
                const isDirectory = item.title === "Directory";
                const linkEl = (
                <Link
                  key={isDirectory ? undefined : index}
                  href={item.disabled ? "#" : item.href}
                  prefetch={true}
                  // 🔴 2026-12-17：仅补 a11y 语义（读屏/键盘可感知「当前页」），
                  //   **不动**下面 startsWith 的视觉高亮判定 —— 那套公式已被
                  //   190 个工具页依赖，/api-finder 上也天然命中（selectedLayout
                  //   === "api-finder" ⇒ 只有 API Finder 一项匹配）。
                  aria-current={item.href === `/${selectedLayout}` ? "page" : undefined}
                  className={cn(
                    "relative px-3 py-2 text-sm font-medium rounded-lg transition-all duration-300 group",
                    item.href.startsWith(`/${selectedLayout}`)
                      ? "text-primary bg-primary/8"
                      : "text-foreground/70 hover:text-foreground hover:bg-muted/50",
                    item.disabled && "cursor-not-allowed opacity-50",
                  )}
                >
                  <span className="relative z-10">{item.title}</span>
                  {/* Hover 滑条 */}
                  <span
                    className={`absolute bottom-0 left-1/2 h-0.5 w-0 -translate-x-1/2 rounded-full bg-gradient-to-r from-primary to-primary/60 transition-all duration-300 group-hover:w-3/4 ${
                      item.href.startsWith(`/${selectedLayout}`) ? "w-3/4" : ""
                    }`}
                  />
                </Link>
                );
                if (!isDirectory) return linkEl;
                return (
                  <div key={index} className="relative group/dir">
                    {linkEl}
                    <div className="invisible opacity-0 translate-y-1 group-hover/dir:visible group-hover/dir:opacity-100 group-hover/dir:translate-y-0 focus-within:visible focus-within:opacity-100 absolute left-0 top-full pt-1 transition-all duration-150 z-50">
                      <div className="min-w-[200px] rounded-xl border border-border/60 bg-background/95 p-1.5 shadow-lg backdrop-blur">
                        <Link href="/directory" className="block rounded-lg px-3 py-2 text-sm hover:bg-muted/60">Browse directory</Link>
                        <Link href="/directory/curated" className="block rounded-lg px-3 py-2 text-sm hover:bg-muted/60">Curated tools</Link>
                        <Link href="/directory/submit" className="block rounded-lg px-3 py-2 text-sm hover:bg-muted/60">Request a listing</Link>
                      </div>
                    </div>
                  </div>
                );
              })}
            </nav>
          ) : null}
        </div>

        <div className="flex items-center gap-2">
          <div className="rounded-lg px-2 py-1.5 hover:bg-muted/50 transition-colors">
            <LanguageSwitcher />
          </div>

          {/* right header for docs */}
          {documentation ? (
            <div className="hidden flex-1 items-center space-x-4 sm:justify-end lg:flex">
              <div className="hidden lg:flex lg:grow-0">
                <DocsSearch />
              </div>
              <div className="flex lg:hidden">
                <Icons.search className="size-5 text-muted-foreground" />
              </div>
              <div className="flex space-x-4">
                <Link
                  href={siteConfig.links.github}
                  target="_blank"
                  rel="noreferrer"
                  className="rounded-lg p-2 hover:bg-muted/50 transition-colors"
                >
                  <Icons.gitHub className="size-6" />
                  <span className="sr-only">GitHub</span>
                </Link>
              </div>
            </div>
          ) : null}

          {session ? (
            <Link
              // 2027-01-02：静态站没有 /dashboard（被 build-static 排除），登录后落到 /my（我的 Craftisle）。
              href={
                process.env.NEXT_PUBLIC_STATIC_EXPORT === "1"
                  ? "/my"
                  : session.user.role === "ADMIN"
                    ? "/admin"
                    : "/dashboard"
              }
              className="hidden md:block"
            >
              <Button
                className="gap-2 px-5 rounded-full bg-gradient-to-r from-primary to-primary/80 hover:shadow-lg hover:shadow-primary/20 transition-all duration-300"
                variant="default"
                size="sm"
              >
                <span>{process.env.NEXT_PUBLIC_STATIC_EXPORT === "1" ? "My Craftisle" : "Dashboard"}</span>
              </Button>
            </Link>
          ) : status === "unauthenticated" && process.env.NEXT_PUBLIC_STATIC_EXPORT !== "1" ? (
            <Button
              className="hidden gap-2 px-5 md:flex rounded-full bg-gradient-to-r from-primary to-primary/80 hover:shadow-lg hover:shadow-primary/20 transition-all duration-300"
              variant="default"
              size="sm"
              rounded="full"
              onClick={() => setShowSignInModal(true)}
            >
              <span>Sign In</span>
              <Icons.arrowRight className="size-3.5" />
            </Button>
          ) : process.env.NEXT_PUBLIC_STATIC_EXPORT === "1" ? (
            // 🔴 2026-12-30：静态导出（站点无登录服务，status 永为 unauthenticated）
            //   时右侧原本直接落进 Skeleton 分支，导致导航右上角常驻一个
            //   112×36 的空圆角块（用户截图里那块无内容的浅色占位）。
            //   改为真实可用的站内搜索入口：填掉空块，同时多一条进搜索页的路径。
            <div className="flex items-center gap-2">
              <Button
                type="button"
                className="flex gap-2 rounded-full px-3 md:px-4"
                variant="outline"
                size="sm"
                rounded="full"
                aria-label="Search tools (Command K)"
                onClick={() => window.dispatchEvent(new CustomEvent("craftisle:open-palette"))}
              >
                <Icons.search className="size-4" />
                <span className="hidden md:inline">Search tools</span>
                <kbd className="hidden rounded border border-border bg-muted px-1.5 py-0.5 font-mono text-[10px] font-normal text-muted-foreground lg:inline">
                  ⌘K
                </kbd>
              </Button>
              {/* 2027-01-02：/login 已静态化，桌面导航补回登录入口（此前静态站只有搜索按钮，
                  用户找不到登录 → /my /favorites 同步都用不了）。 */}
              <Link href="/login?from=/my" className="hidden md:block">
                <Button
                  className="gap-2 rounded-full bg-gradient-to-r from-primary to-primary/80 px-5 transition-all duration-300 hover:shadow-lg hover:shadow-primary/20"
                  variant="default"
                  size="sm"
                >
                  <span>Sign in</span>
                </Button>
              </Link>
            </div>
          ) : (
            <Skeleton className="hidden h-9 w-28 rounded-full lg:flex" />
          )}
        </div>
      </MaxWidthWrapper>
    </header>
  );
}
