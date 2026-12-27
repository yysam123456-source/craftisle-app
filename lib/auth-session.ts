/**
 * 会话读取（Workers 与 Node 通用）
 *
 * 为什么不用 next-auth 的 auth()：
 *   next-auth v5 的 auth() 走 next/headers 的 cookies()，依赖 Next 的请求上下文，
 *   在 Cloudflare Workers 里直接不可用（而且会把整个 next-auth 打进 Worker）。
 *   但会话本身并不神秘 —— JWT 策略下就是一个 JWE 加密的 cookie，
 *   @auth/core/jwt 的 decode() 是纯 WebCrypto 实现，Workers 原生支持。
 *
 * cookie 名沿用 auth.ts 里自定义的 next-auth.session-token（不是默认的 authjs.*），
 * salt 必须与 cookie 名一致，否则解密失败。
 */
import { decode } from "@auth/core/jwt";

import { readEnv } from "./runtime-env";

export const SESSION_COOKIE = "next-auth.session-token";

/** 从 Cookie 头里取指定 cookie 的值。 */
function readCookie(header: string | null, name: string): string | null {
  if (!header) return null;
  for (const part of header.split(";")) {
    const idx = part.indexOf("=");
    if (idx === -1) continue;
    const key = part.slice(0, idx).trim();
    if (key === name) return decodeURIComponent(part.slice(idx + 1).trim());
  }
  return null;
}

export interface SessionUser {
  id: string;
  email?: string | null;
  name?: string | null;
  image?: string | null;
}

/** 解出当前登录用户 id；未登录或 token 无效返回 null。 */
export async function getSessionUserId(request: Request): Promise<string | null> {
  const raw = readCookie(request.headers.get("cookie"), SESSION_COOKIE);
  if (!raw) return null;
  const secret = readEnv("AUTH_SECRET");
  if (!secret) return null;
  try {
    const token = await decode({ token: raw, secret, salt: SESSION_COOKIE });
    return typeof token?.sub === "string" ? token.sub : null;
  } catch {
    return null;
  }
}

/** 解出完整会话载荷（不含数据库查询）。 */
export async function getSessionToken(request: Request) {
  const raw = readCookie(request.headers.get("cookie"), SESSION_COOKIE);
  if (!raw) return null;
  const secret = readEnv("AUTH_SECRET");
  if (!secret) return null;
  try {
    return await decode({ token: raw, secret, salt: SESSION_COOKIE });
  } catch {
    return null;
  }
}
