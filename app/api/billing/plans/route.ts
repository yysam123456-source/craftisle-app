import { NextResponse } from "../../../../lib/api-compat";
import { creemConfigured, creemProductId, proPrice } from "../../../../lib/creem";

/**
 * GET /api/billing/plans —— 公开的 Pro 套餐信息（定价页用）。
 * checkoutAvailable=false 表示 Creem 环境变量还没配齐，定价页会退回候补名单。
 */
export const dynamic = "force-dynamic";

export async function GET() {
  return NextResponse.json({
    ok: true,
    provider: "creem",
    currency: "usd",
    checkoutAvailable: creemConfigured(),
    plans: [
      {
        id: "pro",
        name: "Craftisle Pro",
        monthly: { price: proPrice("monthly"), productConfigured: Boolean(creemProductId("monthly")) },
        yearly: { price: proPrice("yearly"), productConfigured: Boolean(creemProductId("yearly")) },
      },
    ],
  });
}
