import { NextRequest, NextResponse } from "../../../lib/api-compat";
import { joinProWaitlist, validateWaitlist } from "../../../lib/pro-waitlist";

/** POST /api/pro-waitlist —— Pro 候补名单（P3-1 试水，不收钱）。body { email, useCase? } → { ok, id, existing } */
export const dynamic = "force-dynamic";

export async function POST(req: NextRequest) {
  try {
    const body = await req.json().catch(() => ({}));
    const v = validateWaitlist(body);
    if (!v.ok) return NextResponse.json({ error: v.error }, { status: 400 });
    try {
      const r = await joinProWaitlist(v.email, v.useCase);
      return NextResponse.json({ ok: true, ...r });
    } catch (dbErr) {
      console.error("pro-waitlist DB write failed:", dbErr);
      return NextResponse.json({ error: "Could not save your email. Please try again." }, { status: 503 });
    }
  } catch {
    return NextResponse.json({ error: "Internal server error." }, { status: 500 });
  }
}
