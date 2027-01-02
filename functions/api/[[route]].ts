/**
 * Cloudflare Pages Functions —— /api/* 的唯一入口
 *
 * 为什么用 catch-all 而不是一个路由一个文件：
 *   现有 route.ts 的路径是多段嵌套（/api/resources/[id]/favorite、
 *   /api/analytics/network/recommendations…），映射成 Pages Functions 目录会非常碎；
 *   而且它们的业务逻辑几乎全是「解析 request → 查 Prisma → 返回 JSON」，
 *   跟 Next 框架强耦合的只有 NextRequest / NextResponse 这两个包装。
 *
 * 复用策略（2026-12-27）：
 *   业务逻辑一行都没重写。lib/api-compat.ts 用标准 Request/Response 复刻了那两个薄壳，
 *   所以 app/api/**\/route.ts 原样被 workers 打包器吃进来（靠 wrangler.toml 的 [alias]
 *   解决 @/ 别名）。剩下唯一的运行时差异是数据库连接：Node 侧 prisma 走 TCP，
 *   Workers 没有 net module，必须换成 Neon HTTP adapter —— 由下面这层中间件在
 *   每次请求前把 edge 版本注入 @/lib/db 的单例。
 *
 * 未接入的路径（目前只剩 /api/auth/*）返回 501 + 原路径，而不是 404，
 * 让前端和监控能区分「还没搬」与「接口不存在」。
 */
import { Hono } from "hono";
import { attachNextUrl } from "../../lib/api-compat";
import { setRuntimeEnv } from "../../lib/runtime-env";
import { handleAuthRoute } from "../lib/auth-edge";
import { setPrismaInstance } from "../../lib/db";
import { getEdgePrisma, type EdgeEnv } from "../lib/prisma-edge";

type Bindings = EdgeEnv;

const app = new Hono<{ Bindings: Bindings }>().basePath("/api");

/**
 * 数据库适配：把 Workers 侧的 Prisma（Neon HTTP driver）注入到业务代码共用的单例里。
 * 每个 isolate 内 getEdgePrisma 是缓存过的，这里只是替换引用，开销可忽略。
 */
app.use("*", async (c, next) => {
  // Next 的 route handler 用 req.nextUrl.searchParams 取查询参数，
  // 标准 Request 没有这个属性 —— 这里补上，业务代码才不用改。
  attachNextUrl(c.req.raw);
  // 业务代码（如 getSessionUserId）需要 AUTH_SECRET 等机密，
  // 但 route handler 签名里拿不到 c.env，这里挂到 globalThis 供其按需读取。
  setRuntimeEnv(c.env);
  if (c.env.DATABASE_URL) {
    setPrismaInstance(getEdgePrisma(c.env));
  }
  await next();
});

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
    creem_checkout:
      env.CREEM_API_KEY && env.CREEM_PRODUCT_PRO_MONTHLY && env.CREEM_PRODUCT_PRO_YEARLY
        ? "configured"
        : "missing",
    creem_webhook: env.CREEM_WEBHOOK_SECRET ? "configured" : "missing",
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

// ────────────────────────────────────────────────────────────
// 自动生成：复用 app/api/**/route.ts 的实现（勿手改，改路由后重跑 generate-routes）
//
// 这批 route 的业务逻辑一行都没重写，靠 lib/api-compat.ts 把 Next 的两个
// 薄壳（NextRequest/NextResponse → 标准 Request/Response）替掉，再把
// @/lib/db 的 prisma 单例在入口注入成 Neon HTTP adapter 版本。
//
// 唯一例外是 /api/auth/*：next-auth v5 的 handlers 依赖 Next 运行时，
// 由 functions/lib/auth-edge.ts 用 @auth/core 直接实现，不走这套复用。
// ────────────────────────────────────────────────────────────
import { GET as analytics_ai_briefing_GET } from "../../app/api/analytics/ai-briefing/route";
import { GET as analytics_alerts_GET, PATCH as analytics_alerts_PATCH } from "../../app/api/analytics/alerts/route";
import { GET as analytics_by_type_GET } from "../../app/api/analytics/by-type/route";
import { GET as analytics_index_coverage_GET } from "../../app/api/analytics/index-coverage/route";
import { GET as analytics_network_recommendations_GET } from "../../app/api/analytics/network/recommendations/route";
import { GET as analytics_network_GET } from "../../app/api/analytics/network/route";
import { GET as analytics_opportunities_GET } from "../../app/api/analytics/opportunities/route";
import { GET as analytics_override_probe_GET } from "../../app/api/analytics/override-probe/route";
import { GET as analytics_pages_GET } from "../../app/api/analytics/pages/route";
import { GET as analytics_summary_GET } from "../../app/api/analytics/summary/route";
import { GET as analytics_top_queries_GET } from "../../app/api/analytics/top-queries/route";
import { GET as analytics_topical_gaps_GET } from "../../app/api/analytics/topical-gaps/route";
import { GET as analytics_trends_GET } from "../../app/api/analytics/trends/route";
import { GET as analytics_tune_GET, POST as analytics_tune_POST } from "../../app/api/analytics/tune/route";
import { GET as cron_auto_optimize_GET } from "../../app/api/cron/auto-optimize/route";
import { GET as cron_pull_gsc_data_GET } from "../../app/api/cron/pull-gsc-data/route";
import { GET as cron_pull_trends_GET } from "../../app/api/cron/pull-trends/route";
import { POST as e_POST } from "../../app/api/e/route";
import { POST as kit_POST } from "../../app/api/kit/route";
import { GET as kit_slug_GET } from "../../app/api/kit/[slug]/route";
import { POST as directory_submit_POST } from "../../app/api/directory/submit/route";
import { GET as directory_submission_id_GET } from "../../app/api/directory/submission/[id]/route";
import { POST as directory_pipeline_POST } from "../../app/api/directory/pipeline/route";
import { POST as admin_config_POST } from "../../app/api/admin/config/route";
import { GET as media_downloader_parse_GET, OPTIONS as media_downloader_parse_OPTIONS } from "../../app/api/media-downloader/parse/route";
import { DELETE as resources__id__favorite_DELETE, GET as resources__id__favorite_GET, POST as resources__id__favorite_POST } from "../../app/api/resources/[id]/favorite/route";
import { DELETE as resources__id__ratings_DELETE, GET as resources__id__ratings_GET, POST as resources__id__ratings_POST } from "../../app/api/resources/[id]/ratings/route";
import { POST as subscribe_POST } from "../../app/api/subscribe/route";
import { POST as unsubscribe_POST } from "../../app/api/unsubscribe/route";
import { POST as translate_POST } from "../../app/api/translate/route";
import { DELETE as user_DELETE } from "../../app/api/user/route";
import { GET as users_me_GET, PATCH as users_me_PATCH } from "../../app/api/users/me/route";
import { GET as favorites_GET, POST as favorites_POST } from "../../app/api/favorites/route";
import { GET as stats_usage_GET } from "../../app/api/stats/usage/route";
import { POST as promote_POST } from "../../app/api/promote/route";
import { POST as feedback_POST } from "../../app/api/feedback/route";
import { GET as feedback_summary_GET } from "../../app/api/feedback/summary/route";
import { POST as pro_waitlist_POST } from "../../app/api/pro-waitlist/route";
import { POST as webhooks_stripe_POST } from "../../app/api/webhooks/stripe/route";
import { GET as billing_plans_GET } from "../../app/api/billing/plans/route";
import { POST as billing_checkout_POST } from "../../app/api/billing/checkout/route";
import { GET as billing_me_GET } from "../../app/api/billing/me/route";
import { POST as billing_portal_POST } from "../../app/api/billing/portal/route";
import { POST as billing_cancel_POST } from "../../app/api/billing/cancel/route";
import { POST as billing_resume_POST } from "../../app/api/billing/resume/route";
import { POST as billing_webhook_POST } from "../../app/api/billing/webhook/route";

app.get("/analytics/ai-briefing", (c) => analytics_ai_briefing_GET(c.req.raw));
app.get("/analytics/alerts", (c) => analytics_alerts_GET(c.req.raw));
app.patch("/analytics/alerts", (c) => analytics_alerts_PATCH(c.req.raw));
app.get("/analytics/by-type", (c) => analytics_by_type_GET(c.req.raw));
app.get("/analytics/index-coverage", (c) => analytics_index_coverage_GET(c.req.raw));
app.get("/analytics/network/recommendations", (c) => analytics_network_recommendations_GET(c.req.raw));
app.get("/analytics/network", (c) => analytics_network_GET(c.req.raw));
app.get("/analytics/opportunities", (c) => analytics_opportunities_GET(c.req.raw));
app.get("/analytics/override-probe", (c) => analytics_override_probe_GET(c.req.raw));
app.get("/analytics/pages", (c) => analytics_pages_GET(c.req.raw));
app.get("/analytics/summary", (c) => analytics_summary_GET(c.req.raw));
app.get("/analytics/top-queries", (c) => analytics_top_queries_GET(c.req.raw));
app.get("/analytics/topical-gaps", (c) => analytics_topical_gaps_GET(c.req.raw));
app.get("/analytics/trends", (c) => analytics_trends_GET(c.req.raw));
app.get("/analytics/tune", (c) => analytics_tune_GET(c.req.raw));
app.post("/analytics/tune", (c) => analytics_tune_POST(c.req.raw));
app.get("/cron/auto-optimize", (c) => cron_auto_optimize_GET(c.req.raw));
app.get("/cron/pull-gsc-data", (c) => cron_pull_gsc_data_GET(c.req.raw));
app.get("/cron/pull-trends", (c) => cron_pull_trends_GET(c.req.raw));
app.post("/e", (c) => e_POST(c.req.raw));
app.post("/kit", (c) => kit_POST(c.req.raw));
app.get("/kit/:slug", (c) => kit_slug_GET(c.req.raw, { params: { slug: c.req.param("slug")! } }));
app.post("/directory/submit", (c) => directory_submit_POST(c.req.raw));
app.get("/directory/submission/:id", (c) => directory_submission_id_GET(c.req.raw, { params: { id: c.req.param("id")! } }));
app.post("/directory/pipeline", (c) => directory_pipeline_POST(c.req.raw));
app.post("/admin/config", (c) => admin_config_POST(c.req.raw));
app.get("/media-downloader/parse", (c) => media_downloader_parse_GET(c.req.raw));
app.options("/media-downloader/parse", (c) => media_downloader_parse_OPTIONS(c.req.raw));
app.delete("/resources/:id/favorite", (c) => resources__id__favorite_DELETE(c.req.raw, { params: { id: c.req.param("id")! } }));
app.get("/resources/:id/favorite", (c) => resources__id__favorite_GET(c.req.raw, { params: { id: c.req.param("id")! } }));
app.post("/resources/:id/favorite", (c) => resources__id__favorite_POST(c.req.raw, { params: { id: c.req.param("id")! } }));
app.delete("/resources/:id/ratings", (c) => resources__id__ratings_DELETE(c.req.raw, { params: { id: c.req.param("id")! } }));
app.get("/resources/:id/ratings", (c) => resources__id__ratings_GET(c.req.raw, { params: { id: c.req.param("id")! } }));
app.post("/resources/:id/ratings", (c) => resources__id__ratings_POST(c.req.raw, { params: { id: c.req.param("id")! } }));
app.post("/subscribe", (c) => subscribe_POST(c.req.raw));
app.post("/unsubscribe", (c) => unsubscribe_POST(c.req.raw));
app.post("/translate", (c) => translate_POST(c.req.raw));
app.delete("/user", (c) => user_DELETE(c.req.raw));
app.get("/stats/usage", (c) => stats_usage_GET(c.req.raw));
app.get("/favorites", (c) => favorites_GET(c.req.raw));
app.post("/favorites", (c) => favorites_POST(c.req.raw));
app.post("/promote", (c) => promote_POST(c.req.raw));
app.post("/feedback", (c) => feedback_POST(c.req.raw));
app.get("/feedback/summary", (c) => feedback_summary_GET(c.req.raw));
app.post("/pro-waitlist", (c) => pro_waitlist_POST(c.req.raw));
app.get("/users/me", (c) => users_me_GET(c.req.raw));
app.patch("/users/me", (c) => users_me_PATCH(c.req.raw));
app.post("/webhooks/stripe", (c) => webhooks_stripe_POST(c.req.raw));
// Creem 支付通道（2027-01-02）：Pro 订阅结账 / 状态 / 门户 / 取消恢复 / webhook
app.get("/billing/plans", (c) => billing_plans_GET());
app.post("/billing/checkout", (c) => billing_checkout_POST(c.req.raw));
app.get("/billing/me", (c) => billing_me_GET(c.req.raw));
app.post("/billing/portal", (c) => billing_portal_POST(c.req.raw));
app.post("/billing/cancel", (c) => billing_cancel_POST(c.req.raw));
app.post("/billing/resume", (c) => billing_resume_POST(c.req.raw));
app.post("/billing/webhook", (c) => billing_webhook_POST(c.req.raw));

/** next-auth 的 /api/auth/* 全套（signin / callback / session / signout / csrf / providers）。 */
app.all("/auth/*", (c) => handleAuthRoute(c.req.raw, c.env));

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
