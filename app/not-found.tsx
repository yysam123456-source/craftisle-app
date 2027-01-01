import { NavBar } from "@/components/layout/navbar";
import { SiteFooter } from "@/components/layout/site-footer";
import { NavMobile } from "@/components/layout/mobile-nav";
import { NotFoundView } from "@/components/marketing/not-found-view";

/**
 * 根级 404 —— 静态导出（output: export）生成 out/404.html 时用的就是这一份，
 * 未匹配的任何 URL 由 Cloudflare Pages 回落到它。
 * （(marketing) 组里的 not-found 只对组内页面显式调用 notFound() 生效。）
 */
export default function RootNotFound() {
  return (
    <div className="flex min-h-screen flex-col">
      <NavMobile />
      <NavBar scroll={true} />
      <main className="flex-1">
        <NotFoundView />
      </main>
      <SiteFooter />
    </div>
  );
}
