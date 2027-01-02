/**
 * 匿名事件上报（客户端）—— 2027-01-02 B2 统一口径
 *
 * 口径（D2-1）：第一方匿名使用统计 = 站内必要分析（无 PII、不用于广告、尊重 DNT）；
 * 不再等 Cookie 横幅「Accept All」，否则首次访问者的事件全丢（实测 30 天只有个位数）。
 * GA4 / 广告脚本仍然仅同意后加载（components/analytics.tsx 未改）。
 *
 * 字段裁剪：props 最多 8 个键；键名 [a-zA-Z0-9_]；字符串 ≤80；boolean 转 1/0；数字保留。
 * 服务端（app/api/e/route.ts）再裁剪一次并校验事件名白名单。
 */
const ANON_KEY = "craftisle-anon-id";
const MAX_KEYS = 8;
const MAX_STR = 80;

function anonId(): string {
  try {
    let id = localStorage.getItem(ANON_KEY);
    if (!id || !/^[a-z0-9]{8,40}$/.test(id)) {
      const rnd =
        typeof crypto !== "undefined" && crypto.getRandomValues
          ? Array.from(crypto.getRandomValues(new Uint8Array(12)), (b) => b.toString(36).padStart(2, "0")).join("").slice(0, 24)
          : Math.random().toString(36).slice(2) + Date.now().toString(36);
      id = rnd.toLowerCase().replace(/[^a-z0-9]/g, "").slice(0, 24) || "anon00000000";
      localStorage.setItem(ANON_KEY, id);
    }
    return id;
  } catch {
    return "";
  }
}

export function cleanEventProps(props: Record<string, unknown> | undefined): Record<string, string | number> {
  const out: Record<string, string | number> = {};
  if (!props || typeof props !== "object") return out;
  let n = 0;
  for (const [k, v] of Object.entries(props)) {
    if (n >= MAX_KEYS) break;
    if (!/^[a-zA-Z0-9_]{1,32}$/.test(k)) continue;
    if (typeof v === "number" && Number.isFinite(v)) {
      out[k] = Math.round(v * 1000) / 1000;
      n++;
    } else if (typeof v === "boolean") {
      out[k] = v ? 1 : 0;
      n++;
    } else if (typeof v === "string") {
      const s = v.trim();
      if (!s) continue;
      out[k] = s.slice(0, MAX_STR);
      n++;
    }
  }
  return out;
}

export function trackClientEvent(
  name: string,
  opts?: { toolId?: string; props?: Record<string, unknown> },
): void {
  try {
    if (typeof window === "undefined") return;
    if (navigator.doNotTrack === "1") return;
    const body = JSON.stringify({
      n: name,
      t: opts?.toolId ?? "",
      p: window.location.pathname,
      a: anonId(),
      x: cleanEventProps(opts?.props),
    });
    void fetch("/api/e", {
      method: "POST",
      keepalive: true,
      headers: { "Content-Type": "application/json" },
      body,
    }).catch(() => {});
  } catch {
    /* never break the page for analytics */
  }
}
