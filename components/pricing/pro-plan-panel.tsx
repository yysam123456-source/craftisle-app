"use client";

import { useCallback, useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import { Check, Loader2 } from "lucide-react";

import { ProWaitlistForm } from "@/components/forms/pro-waitlist-form";

/**
 * 定价页 Pro 卡片右侧：Creem 结账（2027-01-02）。
 *  - /api/billing/plans 说 checkoutAvailable=false（Creem 环境变量未配齐）→ 显示原候补名单表单；
 *  - 可用 → 月付/年付按钮（POST /api/billing/checkout 拿托管支付页 URL 并跳转）；
 *  - 已登录 → 顺带显示订阅状态，可进客户门户 / 周期末取消 / 恢复续费；
 *  - 从 Creem 付款成功跳回 ?billing=success&checkout_id=… → 调 /api/billing/me 做即时确认。
 */

interface PlanInfo {
  id: string;
  name: string;
  monthly: { price: number; productConfigured: boolean };
  yearly: { price: number; productConfigured: boolean };
}
interface PlansResponse {
  checkoutAvailable: boolean;
  currency: string;
  plans: PlanInfo[];
}
interface MeResponse {
  ok: boolean;
  plan: "pro" | "free";
  subscription: {
    plan: string;
    cycle: string;
    status: string;
    currentPeriodEnd: string | null;
    cancelAtPeriodEnd: boolean;
    hasCustomer: boolean;
  } | null;
  portalAvailable: boolean;
  sync?: { paid?: boolean; applied?: boolean; checkoutStatus?: string } | null;
}

export function ProPlanPanel() {
  const searchParams = useSearchParams();
  const [plans, setPlans] = useState<PlansResponse | null>(null);
  const [me, setMe] = useState<MeResponse | null>(null);
  const [busy, setBusy] = useState<string>("");
  const [message, setMessage] = useState<string>("");
  const [error, setError] = useState<string>("");

  const loadMe = useCallback(async (checkoutId?: string) => {
    try {
      const url = checkoutId ? `/api/billing/me?checkout_id=${encodeURIComponent(checkoutId)}` : "/api/billing/me";
      const res = await fetch(url, { cache: "no-store" });
      if (res.ok) setMe(await res.json());
    } catch {
      /* 未登录或网络失败都按客人处理 */
    }
  }, []);

  useEffect(() => {
    let alive = true;
    fetch("/api/billing/plans", { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (alive && d?.ok) setPlans(d);
      })
      .catch(() => {});
    const checkoutId = searchParams?.get("checkout_id") || "";
    const billing = searchParams?.get("billing") || "";
    void loadMe(checkoutId || undefined).then(() => {
      if (billing === "success" && alive) setMessage("Payment received — confirming your subscription…");
    });
    return () => {
      alive = false;
    };
  }, [loadMe, searchParams]);

  useEffect(() => {
    if (!message || !me) return;
    if (me.plan === "pro") setMessage("You're on Pro — thank you! Your subscription is active.");
    else if (me.sync?.paid === false) setMessage("Payment is still processing. Pro activates as soon as Creem confirms it (usually a few seconds).");
    else if (me.sync?.paid) setMessage("Payment received — Pro activates as soon as Creem confirms it.");
  }, [me, message]);

  async function post(path: string, body?: unknown): Promise<any> {
    const res = await fetch(path, {
      method: "POST",
      headers: body ? { "Content-Type": "application/json" } : undefined,
      body: body ? JSON.stringify(body) : undefined,
    });
    const data = await res.json().catch(() => ({}));
    return { status: res.status, data };
  }

  async function startCheckout(cycle: "monthly" | "yearly") {
    if (busy) return;
    setError("");
    setBusy(cycle);
    try {
      const { status, data } = await post("/api/billing/checkout", { cycle });
      if (status === 401) {
        window.location.href = "/login?from=/pricing";
        return;
      }
      if (data?.url) {
        window.location.href = data.url;
        return;
      }
      setError(data?.message || "Could not start checkout. Please try again.");
    } catch {
      setError("Could not start checkout. Please check your connection and try again.");
    } finally {
      setBusy("");
    }
  }

  async function openPortal() {
    if (busy) return;
    setBusy("portal");
    setError("");
    try {
      const { data } = await post("/api/billing/portal");
      if (data?.url) window.location.href = data.url;
      else setError(data?.message || "Could not open the billing portal.");
    } finally {
      setBusy("");
    }
  }

  async function cancelPlan() {
    if (busy) return;
    setBusy("cancel");
    setError("");
    try {
      const { data } = await post("/api/billing/cancel");
      if (data?.ok) {
        setMessage("Subscription cancelled — Pro stays active until the end of the current period.");
        await loadMe();
      } else setError(data?.message || "Could not cancel right now. Please try again.");
    } finally {
      setBusy("");
    }
  }

  async function resumePlan() {
    if (busy) return;
    setBusy("resume");
    setError("");
    try {
      const { data } = await post("/api/billing/resume");
      if (data?.ok) {
        setMessage("Subscription resumed — you will be renewed as usual.");
        await loadMe();
      } else setError(data?.message || "Could not resume right now. Please try again.");
    } finally {
      setBusy("");
    }
  }

  // 还没拿到 plans（或 Creem 未配置）：保持原来的候补名单
  if (!plans || !plans.checkoutAvailable) {
    return (
      <div className="mt-5 rounded-xl border bg-muted/30 p-4">
        <div className="mb-2 flex items-center justify-between gap-2">
          <span className="text-sm font-semibold">Pro</span>
          <span className="rounded-full border px-2 py-0.5 text-xs font-medium text-muted-foreground">
            {plans && !plans.checkoutAvailable ? "Payments opening soon" : "Planned"}
          </span>
        </div>
        <ProWaitlistForm />
      </div>
    );
  }

  const plan = plans.plans[0];
  const isPro = me?.plan === "pro";
  const sub = me?.subscription;
  const periodEnd = sub?.currentPeriodEnd ? new Date(sub.currentPeriodEnd).toLocaleDateString("en-US", { year: "numeric", month: "short", day: "numeric" }) : "";

  return (
    <div className="mt-5 rounded-xl border bg-muted/30 p-4">
      <div className="flex items-center justify-between gap-2">
        <span className="text-sm font-semibold">{plan.name}</span>
        {isPro ? (
          <span className="rounded-full border border-emerald-300 bg-emerald-50 px-2 py-0.5 text-xs font-medium text-emerald-700">Active</span>
        ) : (
          <span className="text-xs text-muted-foreground">Cancel anytime · billed by Creem</span>
        )}
      </div>

      {isPro ? (
        <div className="mt-3 space-y-2 text-sm">
          <p>
            {sub?.cancelAtPeriodEnd
              ? `Cancelled — Pro stays active until ${periodEnd || "the end of this period"}.`
              : `Your subscription is active${sub?.cycle ? ` (${sub.cycle})` : ""}${periodEnd ? ` · renews ${periodEnd}` : ""}.`}
          </p>
          <div className="flex flex-wrap gap-2">
            {me?.portalAvailable && (
              <button onClick={openPortal} disabled={!!busy} className="inline-flex h-9 items-center gap-1.5 rounded-lg border px-3 text-sm font-medium hover:border-primary/50 disabled:opacity-60">
                {busy === "portal" && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                Manage billing
              </button>
            )}
            {sub?.cancelAtPeriodEnd ? (
              <button onClick={resumePlan} disabled={!!busy} className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-primary px-3 text-sm font-medium text-primary-foreground disabled:opacity-60">
                {busy === "resume" && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                Resume subscription
              </button>
            ) : (
              sub?.status && ["active", "trialing", "past_due", "paid"].includes(sub.status) && (
                <button onClick={cancelPlan} disabled={!!busy} className="inline-flex h-9 items-center gap-1.5 rounded-lg border px-3 text-sm font-medium text-muted-foreground hover:border-red-300 hover:text-red-600 disabled:opacity-60">
                  {busy === "cancel" && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                  Cancel subscription
                </button>
              )
            )}
          </div>
        </div>
      ) : (
        <div className="mt-3 space-y-2">
          <div className="flex flex-wrap gap-2">
            <button onClick={() => startCheckout("monthly")} disabled={!!busy} className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-primary px-4 text-sm font-medium text-primary-foreground disabled:opacity-60">
              {busy === "monthly" && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
              Go Pro — ${plan.monthly.price}/month
            </button>
            <button onClick={() => startCheckout("yearly")} disabled={!!busy} className="inline-flex h-9 items-center gap-1.5 rounded-lg border px-4 text-sm font-medium hover:border-primary/50 disabled:opacity-60">
              {busy === "yearly" && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
              ${plan.yearly.price}/year
            </button>
          </div>
          <p className="text-xs text-muted-foreground">
            Secure checkout on Creem (cards, PayPal, Apple Pay / Google Pay where available). Taxes included. Nothing on the Free tier moves behind Pro.
          </p>
          {me && sub && sub.status !== "none" && sub.status !== "free" && (
            <p className="text-xs text-muted-foreground">
              Previous subscription: {sub.status}{periodEnd ? ` · ended ${periodEnd}` : ""}.
            </p>
          )}
        </div>
      )}

      {message && <p className="mt-2 flex items-center gap-1.5 text-sm text-emerald-700"><Check className="h-4 w-4" />{message}</p>}
      {error && <p className="mt-2 text-xs text-red-600">{error}</p>}
    </div>
  );
}
