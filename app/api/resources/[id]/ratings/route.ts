import { NextResponse } from "../../../../../lib/api-compat";
import { getSessionUserId } from "../../../../../lib/auth-session";
import { prisma } from "../../../../../lib/db";

/**
 * POST/DELETE /api/resources/:id/ratings —— 打分（1-5）/ 撤销打分。
 *
 * 2026-12-27：从桩改成真实现。Rating 表同样一直存在但从未被使用。
 * 写分后同步刷新 resource.avgRating 与 reviewCount，避免读侧再算一遍。
 */
async function ensureResource(id: string) {
  await prisma.resource.upsert({
    where: { id },
    create: { id, name: id, url: "", category: "Other", source: "directory" },
    update: {},
    select: { id: true },
  });
}

/** 重算某个资源的平均分与评分人数。 */
async function refreshAggregate(resourceId: string) {
  const agg = await prisma.rating.aggregate({
    where: { resourceId },
    _avg: { value: true },
    _count: true,
  });
  await prisma.resource.update({
    where: { id: resourceId },
    data: {
      avgRating: agg._avg.value ?? 0,
      reviewCount: agg._count,
    },
  });
  return { avgRating: agg._avg.value ?? 0, count: agg._count };
}

export async function POST(
  request: Request,
  context: { params: { id: string } }
) {
  const userId = await getSessionUserId(request);
  if (!userId) {
    return NextResponse.json({ error: "请先登录" }, { status: 401 });
  }

  const resourceId = context.params.id;
  let value: number;
  try {
    const body = (await request.json()) as { value?: unknown };
    value = Number(body.value);
  } catch {
    return NextResponse.json({ error: "请求体不是合法 JSON" }, { status: 400 });
  }

  if (!Number.isInteger(value) || value < 1 || value > 5) {
    return NextResponse.json({ error: "评分必须是 1-5 的整数" }, { status: 400 });
  }

  await ensureResource(resourceId);

  await prisma.rating.upsert({
    where: { userId_resourceId: { userId, resourceId } },
    create: { userId, resourceId, value },
    update: { value },
  });

  const aggregate = await refreshAggregate(resourceId);
  return NextResponse.json({ ok: true, resourceId, value, ...aggregate });
}

export async function DELETE(
  request: Request,
  context: { params: { id: string } }
) {
  const userId = await getSessionUserId(request);
  if (!userId) {
    return NextResponse.json({ error: "请先登录" }, { status: 401 });
  }

  const resourceId = context.params.id;
  try {
    await prisma.rating.delete({
      where: { userId_resourceId: { userId, resourceId } },
    });
  } catch (error) {
    if ((error as { code?: string })?.code !== "P2025") throw error;
  }

  const aggregate = await refreshAggregate(resourceId);
  return NextResponse.json({ ok: true, resourceId, revoked: true, ...aggregate });
}

/** GET 取某个资源的评分分布 + 当前用户的评分。 */
export async function GET(
  request: Request,
  context: { params: { id: string } }
) {
  const resourceId = context.params.id;
  const userId = await getSessionUserId(request);

  const [agg, mine] = await Promise.all([
    prisma.rating.aggregate({ where: { resourceId }, _avg: { value: true }, _count: true }),
    userId
      ? prisma.rating.findUnique({
          where: { userId_resourceId: { userId, resourceId } },
          select: { value: true },
        })
      : Promise.resolve(null),
  ]);

  return NextResponse.json({
    resourceId,
    avgRating: agg._avg.value ?? 0,
    count: agg._count,
    myRating: mine?.value ?? null,
  });
}
