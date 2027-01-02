/**
 * 「Featured on Craftisle」徽章代码（2027-01-01 抽出为共用模块）
 *
 * 之前只写在 /directory/badge 客户端组件里；现在投稿通过后的上线回信也要带
 * 同一段代码，所以提到这里做单一事实源——徽章页与回信不可能出现两份不一样的 HTML。
 */
export const BADGE_IMG_URL = "https://craftisle.com/badges/listed-on-craftisle.svg";

/** B9（2027-01-03）：徽章链接带 utm，点击才能归因到 badge 渠道（第一方 pageview 已采集 us/um）。 */
export const BADGE_UTM = "utm_source=directory_badge&utm_medium=badge";

export function badgeLinkFor(resourceSlug: string): string {
  return `https://craftisle.com/directory/resource/${resourceSlug}?${BADGE_UTM}`;
}

export function badgeHtml(linkUrl: string): string {
  return `<a href="${linkUrl}" target="_blank" rel="nofollow ugc">
  <img
    src="${BADGE_IMG_URL}"
    alt="Listed on Craftisle"
    style="height: 32px;"
  />
</a>`;
}

export function badgeMarkdown(linkUrl: string): string {
  return `[![Listed on Craftisle](${BADGE_IMG_URL})](${linkUrl})`;
}
