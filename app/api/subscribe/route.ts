import { NextRequest, NextResponse } from "../../../lib/api-compat";
import { subscribeEmail } from "../../../lib/newsletter";
import { queueMail, UNSUB_FOOTER } from "../../../lib/mail-outbox";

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
      // 第一次订阅才发欢迎邮件（重复提交不骚扰）
      if (!result.duplicate) {
        queueMail({
          to: email,
          kind: "welcome",
          subject: "Welcome to Craftisle — one short email a week, no spam",
          body:
            "Hi,\n\nThanks for subscribing to Craftisle.\n\n" +
            "What you will get: one short email a week with 2-3 genuinely useful free tools (most of them run fully in your browser, no sign-up, no upload), plus one practical tip.\n\n" +
            "While you wait, two things worth trying:\n" +
            "- Your toolkit (favourites, recent tools, submissions): https://craftisle.com/my\n" +
            "- All free tools: https://craftisle.com/tools\n\n" +
            "Have a tool you want us to build or list? Reply to this email or submit it at https://craftisle.com/directory/submit" +
            UNSUB_FOOTER,
        }).catch((e) => console.error("welcome mail failed:", e));
      }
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
