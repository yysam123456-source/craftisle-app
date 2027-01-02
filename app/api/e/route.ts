import { NextRequest, NextResponse } from "../../../lib/api-compat";
import { insertClientEvent } from "../../../lib/events";

/**
 * POST /api/e —— 匿名事件上报（配合 lib/client-track.ts）
 * body: { n: name, t?: toolId, p?: path, a?: anonId, x?: props }
 * 只接受白名单事件名；只存匿名 id，不存 IP / UA / 文件内容。永远 200，不阻塞前端。
 */
export const dynamic = "force-dynamic";

const NAME_RE = /^(tool_view|tool_start|tool_complete|tool_rating|save_collect|save_remove|search|subscribe|kit_create|submit_start)$/;
const ID_RE = /^[a-z0-9-]{1,80}$/;
const ANON_RE = /^[a-z0-9]{8,40}$/;

export async function POST(req: NextRequest) {
  try {
    const b = await req.json().catch(() => ({}));
    const name = String(b?.n ?? "");
    if (!NAME_RE.test(name)) return NextResponse.json({ ok: false }, { status: 400 });
    const toolId = String(b?.t ?? "");
    const anonId = String(b?.a ?? "");
    const props = b?.x && typeof b.x === "object" ? b.x : {};
    try {
      await insertClientEvent({
        name,
        toolId: ID_RE.test(toolId) ? toolId : "",
        path: String(b?.p ?? "").slice(0, 200),
        anonId: ANON_RE.test(anonId) ? anonId : "",
        props: props as Record<string, unknown>,
      });
    } catch (err) {
      console.error("client_event insert failed:", err);
    }
    return NextResponse.json({ ok: true });
  } catch {
    return NextResponse.json({ ok: false }, { status: 200 });
  }
}
