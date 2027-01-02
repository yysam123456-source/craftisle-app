/**
 * Worker 运行时环境注入
 *
 * 为什么需要这层：app/api/**\/route.ts 的签名是 `(req, ctx)`，拿不到 Cloudflare 的
 * `c.env`（那里才有 AUTH_SECRET / GOOGLE_CLIENT_ID 等机密）。而这些 route 的代码
 * 是原样复用的，不想为了拿 env 去改每个函数的签名。
 *
 * 做法：入口中间件在处理请求前把 env 挂到 globalThis 上，业务代码按需取。
 * 同一个 isolate 内并发请求的 env 是相同的（同一份绑定），所以这样做没有竞争问题。
 */
export interface RuntimeEnv {
  AUTH_SECRET?: string;
  GOOGLE_CLIENT_ID?: string;
  GOOGLE_CLIENT_SECRET?: string;
  DATABASE_URL?: string;
  CRON_SECRET?: string;
  STRIPE_API_KEY?: string;
  STRIPE_WEBHOOK_SECRET?: string;
  RESEND_API_KEY?: string;
  EMAIL_FROM?: string;
  MAIL_FROM?: string;
  // Creem 支付通道（2027-01-02，见 lib/creem.ts）
  CREEM_API_KEY?: string;
  CREEM_WEBHOOK_SECRET?: string;
  CREEM_PRODUCT_PRO_MONTHLY?: string;
  CREEM_PRODUCT_PRO_YEARLY?: string;
  CREEM_API_BASE?: string;
  PRO_PRICE_MONTHLY?: string;
  PRO_PRICE_YEARLY?: string;
}

declare global {
  // eslint-disable-next-line no-var
  var __runtimeEnv: RuntimeEnv | undefined;
}

export function setRuntimeEnv(env: RuntimeEnv) {
  globalThis.__runtimeEnv = env;
}

export function getRuntimeEnv(): RuntimeEnv {
  return globalThis.__runtimeEnv ?? {};
}

/**
 * 读配置：优先 Worker 绑定，其次 process.env（本地 next dev / Node 侧）。
 * Workers 里 process.env 由 nodejs_compat 提供但只有构建期注入的少量变量，
 * 真正的机密必须走绑定。
 */
export function readEnv(key: keyof RuntimeEnv): string | undefined {
  const fromBinding = getRuntimeEnv()[key];
  if (fromBinding) return fromBinding;
  try {
    return (globalThis as any).process?.env?.[key];
  } catch {
    return undefined;
  }
}
