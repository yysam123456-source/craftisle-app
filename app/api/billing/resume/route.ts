import { NextRequest, NextResponse } from "../../../../lib/api-compat";
import { getSessionUserId } from "../../../../lib/auth-session";
import { creemApiKey, creemErrorMessage, creemRequest, isoFromTime } from "../../../../lib/creem";
import { getSubscription, recordBillingEvent, upsertSubscription } from "../../../../lib/billing";

/** POST /api/billing/resume —— 撤销「周期末取消」，恢复自动续费。 */
export const dynamic = "force-dynamic";

export async function POST(req: NextRequest) {
  const userId = await getSessionUserId(req);
  if (!userId) return NextResponse.json({ ok: false, error: "unauthorized" }, { status: 401 });
  if (!creemApiKey()) return NextResponse.json({ ok: false, error: "billing_not_configured" }, { status: 503 });
  try {
    const sub = await getSubscription(userId);
    if (!sub?.subscription_id) return NextResponse.json({ ok: false, error: "no_subscription" }, { status: 404 });
    if (!["scheduled_cancel", "paused"].includes(sub.status)) {
      return NextResponse.json({ ok: false, error: "subscription_not_canceled" }, { status: 409 });
    }
    const res = await creemRequest(
      "POST",
      `/v1/subscriptions/${encodeURIComponent(sub.subscription_id)}/resume`,
      {},
    );
    if (!res.ok) {
      return NextResponse.json(
        { ok: false, error: "creem_error", message: creemErrorMessage(res.data, "Creem resume request failed") },
        { status: 502 },
      );
    }
    const periodEnd = isoFromTime(res.data?.current_period_end_date) || sub.current_period_end || null;
    const updated = await upsertSubscription({
      user_id: userId,
      status: String(res.data?.status || "active").toLowerCase(),
      cancel_at_period_end: false,
      current_period_end: periodEnd,
    });
    await recordBillingEvent({
      userId,
      eventType: "subscription.resumed",
      plan: sub.plan,
      externalId: sub.subscription_id,
    });
    return NextResponse.json({ ok: true, cancelAtPeriodEnd: false, subscription: updated });
  } catch (err) {
    console.error("billing resume failed:", err);
    return NextResponse.json({ ok: false, error: "internal_error" }, { status: 500 });
  }
}
