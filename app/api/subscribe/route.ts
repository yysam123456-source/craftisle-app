import { NextRequest, NextResponse } from "../../../lib/api-compat";
import { subscribeEmail } from "../../../lib/newsletter";

/**
 * POST /api/subscribe —— 站内 Newsletter 订阅（页脚表单 / 工具页等共用）。
 * 幂等：同一邮箱重复提交仍返回成功；不存 IP、不返回邮箱列表。
 */
export const dynamic = "force-dynamic";

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

export async function POST(req: NextRequest) {
  try {
    const body = await req.json().catch(() => ({}));
    const email = String(body?.email ?? "").trim();
    if (!email || email.length > 254 || !EMAIL_RE.test(email)) {
      return NextResponse.json({ error: "Enter a valid email address." }, { status: 400 });
    }
    const source = String(body?.source ?? "");
    const locale = String(body?.locale ?? "en");
    try {
      const result = await subscribeEmail(email, source, locale);
      return NextResponse.json({ success: true, ...result });
    } catch (dbErr) {
      console.error("Subscribe DB write failed:", dbErr);
      return NextResponse.json({ error: "Could not save your subscription. Please try again." }, { status: 503 });
    }
  } catch (err) {
    console.error("Subscribe error:", err);
    return NextResponse.json({ error: "Internal server error." }, { status: 500 });
  }
}
