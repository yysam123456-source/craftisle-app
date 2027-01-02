import { NextRequest, NextResponse } from "../../../lib/api-compat";
import { insertClientEvent } from "../../../lib/events";

/**
 * POST /api/e —— 匿名事件上报（配合 lib/client-track.ts）
 * body: { n: name, t?: toolId, p?: path, a?: anonId, x?: props }
 * 只接受白名单事件名；只存匿名 id，不存 IP / UA / 文件内容。永远 200（除非法事件名 400），不阻塞前端。
 *
 * 2027-01-02（B2）：白名单扩到全站 trackEvent 实际用到的所有事件名，
 * lib/ga-events.ts 的 trackEvent 会统一转发到这里（GA4 不再是依赖）。
 */
export const dynamic = "force-dynamic";

const NAME_RE = /^(tool_view|tool_start|tool_complete|tool_rating|save_collect|save_remove|search|subscribe|kit_create|submit_start|ai_referral|web_vital|file_download|outbound_click|contact_click|resource_click|external_link|favorite_toggle|category_view|blog_view|tool_use|game_start|copy_result|source_switch)$/;
const ID_RE = /^[a-z0-9-]{1,80}$/;
const ANON_RE = /^[a-z0-9]{8,40}$/;
const KEY_RE = /^[a-zA-Z0-9_]{1,32}$/;

function cleanProps(raw: unknown): Record<string, string | number> {
  const out: Record<string, string | number> = {};
  if (!raw || typeof raw !== "object") return out;
  let n = 0;
  for (const [k, v] of Object.entries(raw as Record<string, unknown>)) {
    if (n >= 8) break;
    if (!KEY_RE.test(k)) continue;
    if (typeof v === "number" && Number.isFinite(v)) {
      out[k] = Math.round(v * 1000) / 1000;
      n++;
    } else if (typeof v === "boolean") {
      out[k] = v ? 1 : 0;
      n++;
    } else if (typeof v === "string") {
      const s = v.trim();
      if (!s) continue;
      out[k] = s.slice(0, 80);
      n++;
    }
  }
  return out;
}

export async function POST(req: NextRequest) {
  try {
    const b = await req.json().catch(() => ({}));
    const name = String(b?.n ?? "");
    if (!NAME_RE.test(name)) return NextResponse.json({ ok: false }, { status: 400 });
    const toolId = String(b?.t ?? "");
    const anonId = String(b?.a ?? "");
    const props = cleanProps(b?.x);
    try {
      await insertClientEvent({
        name,
        toolId: ID_RE.test(toolId) ? toolId : "",
        path: String(b?.p ?? "").slice(0, 200),
        anonId: ANON_RE.test(anonId) ? anonId : "",
        props,
      });
    } catch (err) {
      console.error("client_event insert failed:", err);
    }
    return NextResponse.json({ ok: true });
  } catch {
    return NextResponse.json({ ok: false }, { status: 200 });
  }
}
