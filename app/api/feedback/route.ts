import { NextRequest, NextResponse } from "../../../lib/api-compat";
import { parseFeedback, saveFeedback } from "../../../lib/feedback";

/**
 * POST /api/feedback —— 轻反馈（2027-01-02）
 * body { kind: "tool_error" | "tool_request", toolId?, message, email?, query?, source?, path? }
 * → { ok: true, id, kind }；写入 tool_error_report / tool_request 两张新表。
 */
export const dynamic = "force-dynamic";

export async function POST(req: NextRequest) {
  try {
    const body = await req.json().catch(() => ({}));
    const parsed = parseFeedback(body);
    if (!parsed.ok) return NextResponse.json({ error: parsed.error }, { status: 400 });
    try {
      const saved = await saveFeedback(parsed.value);
      return NextResponse.json({ ok: true, ...saved });
    } catch (dbErr) {
      console.error("feedback DB write failed:", dbErr);
      return NextResponse.json({ error: "Could not save your note. Please try again." }, { status: 503 });
    }
  } catch {
    return NextResponse.json({ error: "Internal server error." }, { status: 500 });
  }
}
