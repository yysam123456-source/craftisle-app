import { NextRequest, NextResponse } from "../../../lib/api-compat";
import { createPromotionLead, validateLead } from "../../../lib/promotion-leads";

/**
 * POST /api/promote —— 付费推广意向单（P2-4，无 Stripe，人工回信报价）。
 * body { package, name, url, email, message? } → { ok: true, id }
 * 只入库意向，不扣款、不保证收录；写入失败返回 503，不发邮件（避免无发信通道时的假成功）。
 */
export const dynamic = "force-dynamic";

export async function POST(req: NextRequest) {
  try {
    const body = await req.json().catch(() => ({}));
    const v = validateLead(body);
    if (!v.ok) return NextResponse.json({ error: v.error }, { status: 400 });
    try {
      const { id } = await createPromotionLead(v.value);
      return NextResponse.json({ ok: true, id });
    } catch (dbErr) {
      console.error("promote DB write failed:", dbErr);
      return NextResponse.json({ error: "Could not record your request. Please try again." }, { status: 503 });
    }
  } catch {
    return NextResponse.json({ error: "Internal server error." }, { status: 500 });
  }
}
