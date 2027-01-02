import { NextRequest, NextResponse } from "../../../../lib/api-compat";
import { getSessionUserId } from "../../../../lib/auth-session";
import { creemApiKey, creemErrorMessage, creemRequest, isoFromTime } from "../../../../lib/creem";
import { getSubscription, recordBillingEvent, upsertSubscription } from "../../../../lib/billing";

/** POST /api/billing/cancel —— 取消订阅（周期结束生效，当前周期内权益保留）。 */
export const dynamic = "force-dynamic";

const CANCELLABLE = ["active", "trialing", "past_due", "paid"];

export async function POST(req: NextRequest) {
  const userId = await getSessionUserId(req);
  if (!userId) return NextResponse.json({ ok: false, error: "unauthorized" }, { status: 401 });
  if (!creemApiKey()) return NextResponse.json({ ok: false, error: "billing_not_configured" }, { status: 503 });
  try {
    const sub = await getSubscription(userId);
    if (!sub?.subscription_id) return NextResponse.json({ ok: false, error: "no_subscription" }, { status: 404 });
    if (sub.status === "scheduled_cancel") {
      return NextResponse.json({ ok: true, cancelAtPeriodEnd: true, subscription: sub });
    }
    if (!CANCELLABLE.includes(sub.status)) {
      return NextResponse.json({ ok: false, error: "subscription_not_active" }, { status: 409 });
    }
    const res = await creemRequest(
      "POST",
      `/v1/subscriptions/${encodeURIComponent(sub.subscription_id)}/cancel`,
      { mode: "scheduled", onExecute: "cancel" },
    );
    if (!res.ok) {
      return NextResponse.json(
        { ok: false, error: "creem_error", message: creemErrorMessage(res.data, "Creem cancel request failed") },
        { status: 502 },
      );
    }
    const periodEnd = isoFromTime(res.data?.current_period_end_date) || sub.current_period_end || null;
    const updated = await upsertSubscription({
      user_id: userId,
      status: "scheduled_cancel",
      cancel_at_period_end: true,
      current_period_end: periodEnd,
    });
    await recordBillingEvent({
      userId,
      eventType: "subscription.cancel_scheduled",
      plan: sub.plan,
      externalId: sub.subscription_id,
    });
    return NextResponse.json({ ok: true, cancelAtPeriodEnd: true, subscription: updated });
  } catch (err) {
    console.error("billing cancel failed:", err);
    return NextResponse.json({ ok: false, error: "internal_error" }, { status: 500 });
  }
}
