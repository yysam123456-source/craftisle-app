import { SidebarNavItem, SiteConfig } from "@/types";
import { env } from "@/env.mjs";

/**
 * 站点根 URL 必须永远是生产域名。
 *
 * 2026-12-29：体检发现 10 个页面输出了 `<link rel="canonical" href="http://localhost:3000/...">`
 * —— /tools、/directory、/blog、/presets、/l、/c 以及 api-finder 详情族。
 * 原因是构建环境的 NEXT_PUBLIC_APP_URL 被本机开发值污染，而这里直接采信了它，
 * 于是 canonical、og:url、JSON-LD 的 item 全部写成 localhost，等于对搜索引擎
 * 声明"这些页面的正本是本机"。这类错误的代价是整批页面被判重复内容。
 *
 * 处理：只要环境变量不是公网 http(s) 地址（空值、localhost、127.0.0.1、
 * 0.0.0.0、内网 IP 一律视为污染），就回落生产域名。开发时想要本机绝对
 * 地址的场景由 next dev 的 metadataBase 相对解析覆盖，不靠这个变量。
 */
function resolveSiteUrl(raw: string | undefined): string {
  const fallback = "https://craftisle.com";
  if (!raw) return fallback;

  let parsed: URL;
  try {
    parsed = new URL(raw);
  } catch {
    return fallback;
  }

  const host = parsed.hostname;
  const isPrivate =
    host === "localhost" ||
    host === "127.0.0.1" ||
    host === "0.0.0.0" ||
    host === "::1" ||
    /^10\./.test(host) ||
    /^192\.168\./.test(host) ||
    /^172\.(1[6-9]|2\d|3[01])\./.test(host) ||
    host.endsWith(".local");

  if (isPrivate || !/^https?:$/.test(parsed.protocol)) return fallback;
  return raw.replace(/\/$/, "");
}

const site_url = resolveSiteUrl(env.NEXT_PUBLIC_APP_URL);

export const siteConfig: SiteConfig = {
  name: "Craftisle",
  description:
    "Free online games, tools, and resources. Play games, use free tools, browse directory, read articles.",
  url: site_url,
  ogImage: `${site_url}/og-image.png`,
  links: {
    twitter: "https://twitter.com/craftisle",
    github: "https://github.com/yysam123456-source/craftisle",
  },
  mailSupport: "support@craftisle.com",
};

export const footerLinks: SidebarNavItem[] = [
  {
    title: "Company",
    items: [
      { title: "About", href: "/about" },
      { title: "Terms", href: "/terms" },
      { title: "Privacy", href: "/privacy" },
    ],
  },
  {
    title: "Resources",
    items: [
      { title: "Games", href: "https://game.craftisle.com" },
      { title: "Tools", href: "/tools" },
      { title: "Categories", href: "/categories" },
      { title: "Things you can do", href: "/use" },
      { title: "Compare", href: "/compare" },
      { title: "Directory", href: "/directory" },
      { title: "Curated tools", href: "/directory/curated" },
      { title: "Request a listing", href: "/directory/submit" },
      { title: "Topics", href: "/l" },
      { title: "Converters", href: "/c" },
      { title: "Blog", href: "/blog" },
    ],
  },
  {
    // 2027-01-02：原来 /my /favorites /recent /indexguard-lite /directory/badge /newsletter
    // 在桌面全站几乎无入口（只在工具页侧栏或互相链接里）；收到页脚做常驻入口。
    title: "Tools & account",
    items: [
      { title: "My Craftisle", href: "/my" },
      { title: "Favorites", href: "/favorites" },
      { title: "Recently used", href: "/recent" },
      { title: "IndexGuard", href: "/indexguard-lite" },
      { title: "Directory badge", href: "/directory/badge" },
    ],
  },
];
