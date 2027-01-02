/**
 * 匿名事件上报（客户端）—— 只有点了「Accept All」才发；
 * 拒绝时丢弃；还没做选择时先暂存在内存里，等用户点了 Accept All 再补发。
 * 失败静默，绝不影响工具使用。事件表与查询口径见 lib/events.ts。
 *
 * 2027-01-02 修正：此前「未表态」直接 no-op，而 Cookie 横幅要等 800ms 才出现、
 * 首次访问者的 tool_view 在页面挂载瞬间就上报——于是首次访问的 tool_view 永远丢失，
 * 事件表只能记录回头客的浏览（实测 2027-01-01 单日只有 5 条，漏斗不可用）。
 * 现在未表态时事件进内存队列，用户点了 Accept All 立刻补发，点了 Essential Only 清空。
 */
const CONSENT_KEY = "craftisle-cookie-consent";
const ANON_KEY = "craftisle-anon-id";
const MAX_QUEUE = 30;

type ConsentState = "accepted" | "denied" | null;

function readConsent(): ConsentState {
  try {
    const m = document.cookie.match(/(?:^|; )craftisle-cookie-consent=([^;]*)/);
    const v = m ? decodeURIComponent(m[1]) : null;
    const eff =
      v === "accepted" || v === "denied"
        ? v
        : typeof localStorage !== "undefined"
          ? localStorage.getItem(CONSENT_KEY)
          : null;
    if (eff === "accepted" || eff === "denied") return eff;
    return null;
  } catch {
    return null;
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

let pending: string[] = [];
let listenerBound = false;

function send(body: string): void {
  try {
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

function flushPending(): void {
  const queued = pending;
  pending = [];
  for (const body of queued) send(body);
}

function bindConsentListener(): void {
  if (listenerBound || typeof window === "undefined") return;
  listenerBound = true;
  window.addEventListener("cookie-consent-accepted", () => flushPending());
  window.addEventListener("cookie-consent-denied", () => {
    pending = [];
  });
}

export function trackClientEvent(
  name: string,
  opts?: { toolId?: string; props?: Record<string, string | number | boolean> },
): void {
  try {
    if (typeof window === "undefined") return;
    if (navigator.doNotTrack === "1") return;
    const body = JSON.stringify({
      n: name,
      t: opts?.toolId ?? "",
      p: window.location.pathname,
      a: anonId(),
      x: opts?.props ?? {},
    });
    const state = readConsent();
    if (state === "accepted") {
      send(body);
      return;
    }
    if (state === "denied") return;
    // 还没有做选择：先暂存，等 Cookie 横幅的 Accept All
    bindConsentListener();
    if (pending.length >= MAX_QUEUE) pending.shift();
    pending.push(body);
  } catch {
    /* never break the page for analytics */
  }
}
