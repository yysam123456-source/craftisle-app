/**
 * 匿名事件上报（客户端）—— 只有点了「Accept All」才发；
 * 拒绝/未选择、DoNotTrack 时一律 no-op。失败静默，绝不影响工具使用。
 * 事件表与查询口径见 lib/events.ts。
 */
const CONSENT_KEY = "craftisle-cookie-consent";
const ANON_KEY = "craftisle-anon-id";

function consentAccepted(): boolean {
  try {
    const m = document.cookie.match(/(?:^|; )craftisle-cookie-consent=([^;]*)/);
    const v = m ? decodeURIComponent(m[1]) : localStorage.getItem(CONSENT_KEY);
    return v === "accepted";
  } catch {
    return false;
  }
}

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

export function trackClientEvent(
  name: string,
  opts?: { toolId?: string; props?: Record<string, string | number | boolean> },
): void {
  try {
    if (typeof window === "undefined") return;
    if (navigator.doNotTrack === "1") return;
    if (!consentAccepted()) return;
    const body = JSON.stringify({
      n: name,
      t: opts?.toolId ?? "",
      p: window.location.pathname,
      a: anonId(),
      x: opts?.props ?? {},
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
