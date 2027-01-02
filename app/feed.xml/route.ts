import { allPosts } from "contentlayer/generated";

/**
 * /feed.xml —— RSS 2.0（B8，2027-01-03）
 *
 * 为什么不依赖算法：搜索/推荐流量之外，RSS 是读者主动订阅、平台改动也拿不走的回访入口。
 * 只收 contentlayer 已发布（published !== false）的博客文章，按 date 倒序最多 50 条；
 * 所有链接必须是 https://craftisle.com 绝对地址（不出现相对路径 / http://）。
 */
export const dynamic = "force-static";
export const revalidate = 3600;

const BASE = "https://craftisle.com";

function esc(s: string): string {
  return String(s || "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

function rfc822(d: string | Date): string {
  const t = new Date(d);
  return isNaN(t.getTime()) ? new Date().toUTCString() : t.toUTCString();
}

export async function GET() {
  const posts = [...allPosts]
    .filter((p) => (p as { published?: boolean }).published !== false)
    .sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime())
    .slice(0, 50);

  const items = posts
    .map((p) => {
      const url = `${BASE}/blog/${p.slugAsParams}`;
      const desc = String(p.description || p.title || "").slice(0, 300);
      return [
        "    <item>",
        `      <title>${esc(p.title)}</title>`,
        `      <link>${esc(url)}</link>`,
        `      <guid isPermaLink="true">${esc(url)}</guid>`,
        `      <pubDate>${esc(rfc822(p.date))}</pubDate>`,
        `      <description>${esc(desc)}</description>`,
        "    </item>",
      ].join("\n");
    })
    .join("\n");

  const lastBuild = posts.length ? rfc822(posts[0].date) : new Date().toUTCString();

  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom">
  <channel>
    <title>Craftisle Blog</title>
    <link>${BASE}/blog</link>
    <atom:link href="${BASE}/feed.xml" rel="self" type="application/rss+xml" />
    <description>Guides, tool tutorials and ecosystem updates from Craftisle.</description>
    <language>en</language>
    <lastBuildDate>${esc(lastBuild)}</lastBuildDate>
${items}
  </channel>
</rss>
`;

  return new Response(xml, {
    headers: {
      "Content-Type": "application/xml; charset=utf-8",
      "Cache-Control": "public, max-age=3600, s-maxage=3600",
    },
  });
}
