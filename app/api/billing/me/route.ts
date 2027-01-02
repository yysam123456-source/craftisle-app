import { NextRequest, NextResponse } from "../../../../lib/api-compat";
import { getSessionUserId } from "../../../../lib/auth-session";
import { creemApiKey } from "../../../../lib/creem";
import {
  effectivePlan,
  getSubscription,
  listBillingEvents,
  syncCheckoutForUser,
} from "../../../../lib/billing";

/**
 * GET /api/billing/me —— 当前账号的订阅状态、权益与最近流水。
 * 带 ?checkout_id= 时向 Creem 拉一次该笔 checkout 做即时确认（webhook 之外的兜底，幂等）。
 */
export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  const userId = await getSessionUserId(req);
  if (!userId) return NextResponse.json({ ok: false, error: "unauthorized" }, { status: 401 });
  try {
    const checkoutId = req.nextUrl.searchParams.get("checkout_id") || "";
    let sync: Record<string, unknown> | null = null;
    if (checkoutId && creemApiKey()) sync = await syncCheckoutForUser(userId, checkoutId);
    const sub = await getSubscription(userId);
    const plan = sub ? effectivePlan(sub.status, sub.current_period_end) : "free";
    const events = await listBillingEvents(userId, 20);
    return NextResponse.json({
      ok: true,
      plan,
      subscription: sub
        ? {
            plan: sub.plan,
            cycle: sub.cycle,
            status: sub.status,
            currentPeriodEnd: sub.current_period_end,
            cancelAtPeriodEnd: sub.cancel_at_period_end,
            hasCustomer: Boolean(sub.customer_id),
            updatedAt: sub.updated_at,
          }
        : null,
      portalAvailable: Boolean(creemApiKey() && sub?.customer_id),
      billingEvents: events,
      sync,
    });
  } catch (err) {
    console.error("billing me failed:", err);
    return NextResponse.json({ ok: false, error: "internal_error" }, { status: 500 });
  }
}
