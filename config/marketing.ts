import { MarketingConfig } from "types"

export const marketingConfig: MarketingConfig = {
  mainNav: [
    {
      title: "Home",
      href: "/",
    },
    {
      title: "Tools",
      href: "/tools",
    },
    // ★ 2026-12-17：Free AI API Finder 升为顶层独立路由，导航栏单独一项（第 7 项）。
    //   高亮逻辑零改动即可命中：NavBar 判 href.startsWith('/'+selectedLayout)，
    //   /api-finder 上 selectedLayout === "api-finder"，只有本项匹配。
    {
      title: "API Finder",
      href: "/api-finder",
    },
    {
      title: "Directory",
      href: "/directory",
    },
    {
      title: "Blog",
      href: "/blog",
    },
    {
      title: "About",
      href: "/about",
    },
    {
      title: "Contact",
      href: "/contact",
    },
  ],
}
