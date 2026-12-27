/**
 * Cloudflare Pages Functions —— /api/* 的唯一入口
 *
 * 为什么用 catch-all 而不是一个路由一个文件：
 *   现有 33 个 Next.js route.ts 的路径是多段嵌套（/api/resources/[id]/favorite、
 *   /api/analytics/network/recommendations…），映射成 Pages Functions 目录会非常碎；
 *   而且它们的业务逻辑几乎全是「解析 request → 查 Prisma → 返回 JSON」，
 *   跟 Next 框架强耦合的只有 NextRequest / NextResponse 这两个包装。
 *   用一个 Hono 实例统一接管 /api/*，路由表集中可读，后续逐个把 route.ts 的逻辑
 *   搬过来即可，不需要一层层建目录。
 *
 * 第一批只打通链路（health + 一次真实 Prisma 查询）。其余路由按批次迁移，
 * 未迁移到的路径返回 501 并在 body 里标明，避免前端拿到 404 误判成「接口没了」。
 */
import { Hono } from "hono";
import { getEdgePrisma, type EdgeEnv } from "../lib/prisma-edge";

type Bindings = EdgeEnv;

const app = new Hono<{ Bindings: Bindings }>().basePath("/api");

/** 健康检查：确认 Workers 运行时、secrets 注入、Neon 通路三段都正常。 */
app.get("/health", async (c) => {
  const env = c.env;
  const checks: Record<string, string> = {
    runtime: "ok",
    database_url: env.DATABASE_URL ? "configured" : "missing",
    auth_secret: env.AUTH_SECRET ? "configured" : "missing",
    google_oauth:
      env.GOOGLE_CLIENT_ID && env.GOOGLE_CLIENT_SECRET ? "configured" : "missing",
    stripe: env.STRIPE_API_KEY ? "configured" : "missing",
  };

  let dbLatencyMs: number | null = null;
  let dbStatus = "not_attempted";
  let dbError: string | null = null;
  let sampleRows: number | null = null;

  if (env.DATABASE_URL) {
    const started = Date.now();
    try {
      const prisma = getEdgePrisma(env);
      // 用一张确定存在的只读表做探针；count 不触发行级数据外泄。
      sampleRows = await prisma.site.count();
      dbStatus = "ok";
    } catch (e) {
      dbStatus = "error";
      dbError = e instanceof Error ? e.message.slice(0, 200) : String(e).slice(0, 200);
    } finally {
      dbLatencyMs = Date.now() - started;
    }
  }

  return c.json({
    ok: dbStatus === "ok",
    checks,
    database: { status: dbStatus, latencyMs: dbLatencyMs, sites: sampleRows, error: dbError },
    timestamp: new Date().toISOString(),
  });
});

/**
 * 尚未迁移的路由统一兜底。
 * 显式返回 501 + 原路径，而不是 404 —— 前端和监控能立刻区分
 * 「这个接口还没搬」和「这个接口不存在」。
 */
app.all("*", (c) => {
  return c.json(
    {
      error: "not_migrated",
      message:
        "该 API 尚未迁移到 Cloudflare Workers。当前处于分批迁移过程，见仓库 migrations 记录。",
      path: c.req.path,
      method: c.req.method,
    },
    501
  );
});

export const onRequest: PagesFunction<Bindings> = (context) => app.fetch(context.request, context.env, context);
