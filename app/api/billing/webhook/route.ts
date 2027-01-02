import { NextRequest, NextResponse } from "../../../../lib/api-compat";
import { creemWebhookSecret, hmacSha256Hex, timingSafeEqual } from "../../../../lib/creem";
import { handleCreemEvent } from "../../../../lib/billing";

/**
 * POST /api/billing/webhook —— Creem 服务端回调（订阅权益的唯一可信来源）。
 *
 * 验签：请求头 creem-signature = HMAC-SHA256(原始 body, CREEM_WEBHOOK_SECRET) 的 hex，
 * 必须先拿原始文本验签再 JSON.parse（不能先 parse 再 stringify，字段顺序会变）。
 * 事件 id 幂等：同一条事件重复投递直接回 200 duplicate。
 */
export const dynamic = "force-dynamic";

export async function POST(req: NextRequest) {
  const secret = creemWebhookSecret();
  if (!secret) return NextResponse.json({ ok: false, error: "billing_not_configured" }, { status: 503 });

  const payload = await req.text();
  const sig = (req.headers.get("creem-signature") || "").trim().toLowerCase();
  const expected = await hmacSha256Hex(secret, payload);
  if (!sig || !timingSafeEqual(expected, sig)) {
    return NextResponse.json({ ok: false, error: "invalid_signature" }, { status: 400 });
  }

  let evt: any;
  try {
    evt = JSON.parse(payload);
  } catch {
    return NextResponse.json({ ok: false, error: "invalid_json" }, { status: 400 });
  }
  if (!evt?.id) return NextResponse.json({ ok: false, error: "missing_event_id" }, { status: 400 });

  try {
    const r = await handleCreemEvent(evt);
    return NextResponse.json({ ok: true, received: true, ...r });
  } catch (err) {
    console.error("creem webhook failed:", err);
    // 返回 500 让 Creem 重试（事件未落库前失败可以安全重放，处理本身幂等）
    return NextResponse.json({ ok: false, error: "processing_failed" }, { status: 500 });
  }
}
