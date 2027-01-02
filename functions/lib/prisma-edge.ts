/**
 * Workers 侧的 Prisma 客户端（Cloudflare Pages Functions 专用）
 *
 * 为什么不能复用 lib/db.ts：
 *   1. lib/db.ts 顶部 import "server-only"，在 Workers 里会直接炸；
 *   2. Node 侧 Prisma 走 TCP 连 Neon，Workers 运行时没有 net module，
 *      只能用 Neon 的 HTTP driver（@neondatabase/serverless）；
 *   3. Workers 每次请求可能落在不同 isolate，模块级单例只能「每个 isolate 一份」，
 *      不能像 Node 那样跨请求共享连接池 —— 但 HTTP driver 无状态，
 *      每 isolate 复用一个 PrismaClient 实例即可。
 *
 * 放在 functions/ 下而不是 lib/ 下：Next 的 tsconfig include 是 **\/*.ts，
 * 它会把这些 Node 不可用的代码一起做类型检查并在 build 时报错；
 * functions/ 已在 Next 的 exclude 里，自成一套 tsconfig（见 functions/tsconfig.json）。
 *
 * 注意：本库与 craftisle-draw 共用同一个 Neon 实例，schema 变更必须极其谨慎，
 * 严禁 `prisma db push`（会把 draw 的 boards 表当孤儿表 DROP）。
 */
import { PrismaClient } from "@prisma/client";
import { PrismaNeon } from "@prisma/adapter-neon";
import { Pool, neonConfig } from "@neondatabase/serverless";

declare global {
  // eslint-disable-next-line no-var
  var __craftisleEdgePrisma: PrismaClient | undefined;
}

export interface EdgeEnv {
  DATABASE_URL: string;
  AUTH_SECRET?: string;
  GOOGLE_CLIENT_ID?: string;
  GOOGLE_CLIENT_SECRET?: string;
  STRIPE_API_KEY?: string;
  STRIPE_WEBHOOK_SECRET?: string;
  RESEND_API_KEY?: string;
  EMAIL_FROM?: string;
  CRON_SECRET?: string;
  // Creem 支付通道（2027-01-02）
  CREEM_API_KEY?: string;
  CREEM_WEBHOOK_SECRET?: string;
  CREEM_PRODUCT_PRO_MONTHLY?: string;
  CREEM_PRODUCT_PRO_YEARLY?: string;
  CREEM_API_BASE?: string;
  PRO_PRICE_MONTHLY?: string;
  PRO_PRICE_YEARLY?: string;
}

/**
 * 取 Workers 环境的 Prisma 客户端。
 * env 必须显式传入（Workers 里 process.env 不可靠，secrets 只挂在 env 上）。
 */
export function getEdgePrisma(env: EdgeEnv): PrismaClient {
  if (globalThis.__craftisleEdgePrisma) return globalThis.__craftisleEdgePrisma;

  const url = env.DATABASE_URL;
  if (!url || url.length < 20) {
    throw new Error(
      "DATABASE_URL 未在 Workers 环境变量中配置。请在 Pages 项目 Settings → Variables and Secrets 中添加 Neon 连接串。"
    );
  }

  // Workers 没有 TCP，Pool 必须走 fetch 模式而不是 WebSocket。
  neonConfig.poolQueryViaFetch = true;

  const pool = new Pool({ connectionString: url });
  const adapter = new PrismaNeon(pool);
  const client = new PrismaClient({ adapter });

  globalThis.__craftisleEdgePrisma = client;
  return client;
}
