import { NextRequest, NextResponse } from "../../../../lib/api-compat";
import { getSessionUserId } from "../../../../lib/auth-session";
import { creemApiKey, creemErrorMessage, creemRequest } from "../../../../lib/creem";
import { getSubscription } from "../../../../lib/billing";

/** POST /api/billing/portal —— 生成 Creem 客户门户链接（改支付方式 / 发票 / 取消订阅）。 */
export const dynamic = "force-dynamic";

export async function POST(req: NextRequest) {
  const userId = await getSessionUserId(req);
  if (!userId) return NextResponse.json({ ok: false, error: "unauthorized" }, { status: 401 });
  if (!creemApiKey()) return NextResponse.json({ ok: false, error: "billing_not_configured" }, { status: 503 });
  try {
    const sub = await getSubscription(userId);
    if (!sub?.customer_id) return NextResponse.json({ ok: false, error: "no_billing_account" }, { status: 404 });
    const body: Record<string, string> = { customer_id: sub.customer_id };
    if (sub.subscription_id) body.subscription_id = sub.subscription_id;
    const res = await creemRequest("POST", "/v1/customers/billing", body);
    if (!res.ok || !res.data?.customer_portal_link) {
      return NextResponse.json(
        { ok: false, error: "creem_error", message: creemErrorMessage(res.data, "Unable to open billing portal") },
        { status: 502 },
      );
    }
    return NextResponse.json({ ok: true, url: res.data.customer_portal_link, expiresAt: res.data.expires_at || null });
  } catch (err) {
    console.error("billing portal failed:", err);
    return NextResponse.json({ ok: false, error: "internal_error" }, { status: 500 });
  }
}
