import { NextRequest, NextResponse } from "../../../../lib/api-compat";
import { getKit } from "../../../../lib/kits";

/** GET /api/kit/:slug —— 读取公开只读工具包 */
export const dynamic = "force-dynamic";

const SLUG_RE = /^[a-z0-9]{6,24}$/;

export async function GET(_req: NextRequest, context: { params: { slug: string } }) {
  const slug = context?.params?.slug;
  if (!slug || !SLUG_RE.test(slug)) {
    return NextResponse.json({ error: "Invalid kit id." }, { status: 400 });
  }
  try {
    const kit = await getKit(slug);
    if (!kit) return NextResponse.json({ found: false, error: "Kit not found." }, { status: 404 });
    return NextResponse.json({ found: true, ...kit });
  } catch (err) {
    console.error("Kit lookup failed:", err);
    return NextResponse.json({ error: "Could not load this kit." }, { status: 500 });
  }
}
