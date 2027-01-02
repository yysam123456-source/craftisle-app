import { NextRequest, NextResponse } from "../../../../lib/api-compat";
import { getSessionToken } from "../../../../lib/auth-session";
import {
  creemApiKey,
  creemConfigured,
  creemErrorMessage,
  creemProductId,
  creemRequest,
  proPrice,
  type BillingCycle,
} from "../../../../lib/creem";
import { ensureBillingTables, getSubscription, recordBillingEvent } from "../../../../lib/billing";

/**
 * POST /api/billing/checkout —— 创建 Creem 订阅结账并返回托管支付页 URL。
 * body: { cycle?: "monthly" | "yearly" }
 * 需登录（next-auth 会话 cookie）；未登录 401，Creem 没配置 503 billing_not_configured。
 */
export const dynamic = "force-dynamic";

const ACTIVE_STATUSES = ["active", "trialing", "past_due", "scheduled_cancel", "paid"];

export async function POST(req: NextRequest) {
  const token = await getSessionToken(req);
  const userId = typeof token?.sub === "string" ? token.sub : null;
  if (!userId) return NextResponse.json({ ok: false, error: "unauthorized" }, { status: 401 });

  const body = await req.json().catch(() => ({}));
  const cycle: BillingCycle = body?.cycle === "yearly" ? "yearly" : "monthly";

  if (!creemConfigured() || !creemApiKey()) {
    return NextResponse.json(
      {
        ok: false,
        error: "billing_not_configured",
        message: "Payments are not open yet — join the waitlist and we will email you when Pro opens.",
      },
      { status: 503 },
    );
  }

  try {
    await ensureBillingTables();
    const existing = await getSubscription(userId);
    if (existing?.subscription_id && ACTIVE_STATUSES.includes(existing.status)) {
      if (existing.plan === "pro" && existing.cycle === cycle) {
        return NextResponse.json({ ok: false, error: "already_subscribed" }, { status: 409 });
      }
      return NextResponse.json(
        {
          ok: false,
          error: "manage_existing_subscription",
          message: "You already have an active subscription — open the billing portal to change your plan.",
        },
        { status: 409 },
      );
    }

    const productId = creemProductId(cycle);
    const origin = new URL(req.url).origin;
    const email = typeof token?.email === "string" ? token.email : "";
    const name = typeof token?.name === "string" ? token.name : "";
    const checkoutBody = {
      request_id: `cs_${crypto.randomUUID()}`,
      product_id: productId,
      units: 1,
      customer: existing?.customer_id ? { id: existing.customer_id } : { email, ...(name ? { name } : {}) },
      // Creem 会在跳回地址后自动追加 checkout_id（indexguard 实测口径），这里不写占位符
      success_url: `${origin}/pricing?billing=success`,
      metadata: { user_id: userId, plan: "pro", cycle },
    };
    const res = await creemRequest("POST", "/v1/checkouts", checkoutBody);
    if (!res.ok || !res.data?.id || !res.data?.checkout_url) {
      if (res.network) return NextResponse.json({ ok: false, error: "creem_unreachable" }, { status: 502 });
      return NextResponse.json(
        { ok: false, error: "creem_error", message: creemErrorMessage(res.data, "Creem checkout request failed") },
        { status: 502 },
      );
    }
    await recordBillingEvent({
      userId,
      eventType: "checkout.created",
      plan: "pro",
      amountCents: Math.round(proPrice(cycle) * 100),
      currency: "usd",
      externalId: res.data.id,
      meta: { cycle, productId },
    });
    return NextResponse.json({ ok: true, url: res.data.checkout_url, id: res.data.id, plan: "pro", cycle });
  } catch (err) {
    console.error("billing checkout failed:", err);
    return NextResponse.json({ ok: false, error: "internal_error" }, { status: 500 });
  }
}
