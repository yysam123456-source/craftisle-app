import { NextRequest, NextResponse } from "../../../lib/api-compat";
import { createKit } from "../../../lib/kits";

/** POST /api/kit —— 把本地收藏存成一个只读分享链接（无需登录） */
export const dynamic = "force-dynamic";

const ID_RE = /^[a-z0-9-]{1,80}$/;

export async function POST(req: NextRequest) {
  try {
    const body = await req.json().catch(() => ({}));
    const rawIds: unknown = body?.toolIds;
    const title = String(body?.title ?? "").trim().slice(0, 80);
    if (!Array.isArray(rawIds)) {
      return NextResponse.json({ error: "toolIds must be an array." }, { status: 400 });
    }
    const ids = Array.from(new Set(rawIds.map((x) => String(x)))).filter((id) => ID_RE.test(id)).slice(0, 60);
    if (ids.length === 0) {
      return NextResponse.json({ error: "Add at least one tool before sharing." }, { status: 400 });
    }
    try {
      const slug = await createKit(title, ids);
      return NextResponse.json({ success: true, slug, url: `/kit/${slug}` });
    } catch (dbErr) {
      console.error("Kit create failed:", dbErr);
      return NextResponse.json({ error: "Could not save your kit. Please try again." }, { status: 503 });
    }
  } catch (err) {
    console.error("Kit error:", err);
    return NextResponse.json({ error: "Internal server error." }, { status: 500 });
  }
}
