import { NextRequest, NextResponse } from "../../../lib/api-compat";
import { unsubscribeEmail } from "../../../lib/newsletter";

/** POST /api/unsubscribe —— 一键退订（/unsubscribe 页面提交）。幂等，不暴露邮箱是否存在。 */
export const dynamic = "force-dynamic";

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

export async function POST(req: NextRequest) {
  try {
    const body = await req.json().catch(() => ({}));
    const email = String(body?.email ?? "").trim();
    if (!email || !EMAIL_RE.test(email)) {
      return NextResponse.json({ error: "Enter a valid email address." }, { status: 400 });
    }
    try {
      await unsubscribeEmail(email);
      return NextResponse.json({ success: true });
    } catch (dbErr) {
      console.error("Unsubscribe DB write failed:", dbErr);
      return NextResponse.json({ error: "Could not update. Please try again." }, { status: 503 });
    }
  } catch {
    return NextResponse.json({ error: "Internal server error." }, { status: 500 });
  }
}
