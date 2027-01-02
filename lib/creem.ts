/**
 * Creem 支付通道（2027-01-02）：Craftisle Pro 订阅的收款渠道。
 *
 * 为什么是 Creem：Merchant of Record，支持订阅/一次性、自动处理税与发票，
 * 面向个人开发者（无需美国公司主体）即可接入；定价页的 Pro 订阅走这里，
 * 替代原先脚手架里的 Stripe 链路（Stripe 从未配置过密钥）。
 *
 * 配置方式（Cloudflare Pages 环境变量，绝不写进仓库）：
 *   CREEM_API_KEY                  Creem API key（x-api-key 头）
 *   CREEM_WEBHOOK_SECRET           后台 Webhook 的签名密钥（creem-signature = HMAC-SHA256 hex）
 *   CREEM_PRODUCT_PRO_MONTHLY      Pro 月付产品 id
 *   CREEM_PRODUCT_PRO_YEARLY       Pro 年付产品 id
 * 可选：
 *   CREEM_API_BASE                 默认 https://api.creem.io（测试时可指向 mock）
 *   PRO_PRICE_MONTHLY/USD 标签     默认 5 / 45，仅用于站内显示，需与 Creem 产品定价一致
 *
 * 没配齐时所有支付接口都返回 503 billing_not_configured，定价页自动退回候补名单，
 * 不会报错；配齐后无需改代码即可直接收款。
 */
import { readEnv } from "./runtime-env";

export type BillingCycle = "monthly" | "yearly";
export const PRO_PLAN_ID = "pro";

function num(v: string | undefined, fallback: number): number {
  const n = Number(v);
  return Number.isFinite(n) && n > 0 ? n : fallback;
}

export function proPrice(cycle: BillingCycle): number {
  return cycle === "yearly"
    ? num(readEnv("PRO_PRICE_YEARLY"), 45)
    : num(readEnv("PRO_PRICE_MONTHLY"), 5);
}

export function creemProductId(cycle: BillingCycle): string {
  return (
    readEnv(cycle === "yearly" ? "CREEM_PRODUCT_PRO_YEARLY" : "CREEM_PRODUCT_PRO_MONTHLY") || ""
  );
}

export function creemApiKey(): string {
  return readEnv("CREEM_API_KEY") || "";
}

export function creemWebhookSecret(): string {
  return readEnv("CREEM_WEBHOOK_SECRET") || "";
}

/** 结账（checkout）可用的条件：有 API key 且月付/年付产品 id 都配了。 */
export function creemConfigured(): boolean {
  return Boolean(creemApiKey() && creemProductId("monthly") && creemProductId("yearly"));
}

export function creemApiBase(): string {
  return (readEnv("CREEM_API_BASE") || "https://api.creem.io").replace(/\/+$/, "");
}

export interface CreemResponse {
  ok: boolean;
  status: number;
  network?: boolean;
  data: any;
}

export async function creemRequest(
  method: "GET" | "POST",
  path: string,
  body?: unknown,
): Promise<CreemResponse> {
  const headers: Record<string, string> = {
    "x-api-key": creemApiKey(),
    accept: "application/json",
  };
  const init: RequestInit = { method, headers };
  if (body !== undefined && body !== null) {
    headers["content-type"] = "application/json";
    init.body = JSON.stringify(body);
  }
  let res: Response;
  try {
    res = await fetch(creemApiBase() + path, init);
  } catch {
    return { ok: false, status: 0, network: true, data: null };
  }
  let data: any = {};
  try {
    data = await res.json();
  } catch {
    /* non-json body */
  }
  return { ok: res.ok, status: res.status, data: data || {} };
}

export function creemErrorMessage(data: any, fallback: string): string {
  const e = data?.error;
  if (typeof e === "string") return e.slice(0, 300);
  if (e && typeof e === "object") return String(e.message || e.code || fallback).slice(0, 300);
  return String(data?.message || fallback).slice(0, 300);
}

function bytesToHex(buf: ArrayBuffer): string {
  return Array.from(new Uint8Array(buf))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

/** HMAC-SHA256 hex（小写）—— Creem webhook 的 creem-signature 算法。 */
export async function hmacSha256Hex(secret: string, payload: string): Promise<string> {
  const enc = new TextEncoder();
  const key = await crypto.subtle.importKey(
    "raw",
    enc.encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"],
  );
  const sig = await crypto.subtle.sign("HMAC", key, enc.encode(payload));
  return bytesToHex(sig);
}

/** 常量时间字符串比较，避免逐字节提前返回的时序泄漏。 */
export function timingSafeEqual(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

export function idOf(v: any): string {
  if (!v) return "";
  if (typeof v === "string") return v;
  return String(v.id || v.product_id || "");
}

export function isoFromTime(v: unknown): string | null {
  if (v === undefined || v === null || v === "") return null;
  if (typeof v === "number") {
    const ms = v > 1e12 ? v : v * 1000;
    return new Date(ms).toISOString();
  }
  const t = Date.parse(String(v));
  return Number.isFinite(t) ? new Date(t).toISOString() : null;
}
