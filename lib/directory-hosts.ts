import hostsData from "../data/directory-hosts.json";

/**
 * 目录已收录域名索引（2027-01-02）
 * 数据源 data/directory-hosts.json，由 scripts/build-directory-hosts.mjs 生成。
 * 投稿自动预审用它判重：域名已在 16k 工具目录 / 新收录清单里 → 直接拒绝为 duplicate。
 */
const HOSTS = new Set<string>(((hostsData as { hosts?: string[] }).hosts || []).map((h) => h.toLowerCase()));

export function hostOfUrl(raw: string): string | null {
  try {
    const u = new URL(raw.trim().includes("://") ? raw.trim() : `https://${raw.trim()}`);
    if (!/^https?:$/.test(u.protocol)) return null;
    return u.hostname.toLowerCase().replace(/^www\./, "");
  } catch {
    return null;
  }
}

/** 已收录 → 返回 true。完全等于已收录域名（去 www，忽略路径与协议）。 */
export function isHostListed(host: string): boolean {
  const h = host.toLowerCase().replace(/^www\./, "");
  return HOSTS.has(h);
}

export function directoryHostCount(): number {
  return HOSTS.size;
}
