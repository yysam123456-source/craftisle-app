/**
 * Cloudflare Workers 侧的登录实现（/api/auth/*）
 *
 * 为什么不用 next-auth 的 handlers：
 *   auth.ts 用的是 next-auth v5，它的 handlers 建立在 Next 的 App Router 之上
 *   （内部依赖 next/headers 的 cookies()、next/server 的类型）。
 *   实测把 @/auth 引入 Worker 后产物里多出 51 处 next-auth 引用，
 *   而这些 API 在 Workers 运行时根本不存在。
 *
 * 但 next-auth v5 的底层就是 @auth/core —— 一个框架无关、只吃标准 Request、
 * 只吐标准 Response 的实现（Workers 原生就是这两个类型）。
 * 所以这里直接用 @auth/core 的 Auth()，配置逐项对应 auth.ts：
 *   同样的 Google + Credentials provider、同样的 JWT 策略、同样的 cookie 名与域、
 *   同样的 callbacks 语义。会话 cookie 与现有的 next-auth.session-token 互通，
 *   已有 31 个用户不需要重新登录。
 *
 * 需要注意：PrismaAdapter 用的是 Neon HTTP driver 的 PrismaClient（见 prisma-edge.ts），
 * 只是调用 CRUD 方法，不涉及 TCP。
 */
import { Auth, type AuthConfig } from "@auth/core";
import Credentials from "@auth/core/providers/credentials";
import Google from "@auth/core/providers/google";
import { PrismaAdapter } from "@auth/prisma-adapter";

import { getEdgePrisma, type EdgeEnv } from "./prisma-edge";

const COOKIE_DOMAIN = ".craftisle.com";
const SESSION_COOKIE = "next-auth.session-token";

/** 与 auth.ts 完全一致的 cookie 配置：跨子域共享登录态。 */
const cookieOptions = {
  httpOnly: true,
  sameSite: "lax" as const,
  path: "/",
  domain: COOKIE_DOMAIN,
  secure: true,
};

export function buildAuthConfig(env: EdgeEnv): AuthConfig {
  const prisma = getEdgePrisma(env);

  return {
    secret: env.AUTH_SECRET,
    trustHost: true,
    // 必须显式给出：@auth/core 内部 basePath 默认是 "/auth"，它用
    // `^${basePath}(.+)` 去匹配 pathname 来拆出 action/providerId。
    // 我们的实际路径是 /api/auth/*，不设这一项就匹配失败 → 抛 UnknownAction
    // → toInternalRequest 返回 undefined → 统一回 400 "Bad request."（踩过）
    basePath: "/api/auth",
    session: { strategy: "jwt" },
    adapter: PrismaAdapter(prisma),
    pages: { signIn: "/login", error: "/login" },
    cookies: {
      sessionToken: { name: SESSION_COOKIE, options: cookieOptions },
      callbackUrl: { name: "next-auth.callback-url", options: cookieOptions },
      csrfToken: { name: "next-auth.csrf-token", options: cookieOptions },
      pkceCodeVerifier: {
        name: "next-auth.pkce.code_verifier",
        options: { ...cookieOptions, maxAge: 60 * 15 },
      },
      state: {
        name: "next-auth.state",
        options: { ...cookieOptions, maxAge: 60 * 15 },
      },
      nonce: {
        name: "next-auth.nonce",
        options: { httpOnly: true, sameSite: "lax", path: "/", secure: true },
      },
    },
    providers: [
      Google({
        clientId: env.GOOGLE_CLIENT_ID ?? "",
        clientSecret: env.GOOGLE_CLIENT_SECRET ?? "",
        allowDangerousEmailAccountLinking: true,
      }),
      Credentials({
        name: "credentials",
        credentials: {
          email: { label: "Email", type: "email" },
          password: { label: "Password", type: "password" },
        },
        async authorize(credentials) {
          const email = typeof credentials?.email === "string" ? credentials.email.trim() : "";
          if (!email) return null;

          // 与 auth.ts 一致：邮箱即身份，不存在就建一个（无密码注册）
          try {
            const user = await prisma.user.upsert({
              where: { email },
              create: { email, name: email.split("@")[0] },
              update: {},
              select: { id: true, email: true, name: true, image: true },
            });
            return { id: user.id, email: user.email, name: user.name, image: user.image };
          } catch {
            return null;
          }
        },
      }),
    ],
    callbacks: {
      async signIn({ user, account }) {
        // Google 首次登录时补一行 user（等价 auth.ts 里的 signIn 回调）
        if (account?.provider === "google" && user?.email) {
          try {
            const existing = await prisma.user.findUnique({ where: { email: user.email } });
            if (!existing) {
              await prisma.user.create({
                data: {
                  email: user.email,
                  name: user.name,
                  image: user.image,
                  emailVerified: new Date(),
                },
              });
            }
          } catch {
            // 落库失败不拦截登录：JWT 会话仍然可用
          }
        }
        return true;
      },
      async session({ session, token }) {
        if (session.user) {
          if (token.sub) session.user.id = token.sub;
          if (token.email) session.user.email = token.email;
          session.user.name = (token.name as string) ?? null;
          session.user.image = (token.picture as string) ?? null;
          if (token.role) (session.user as { role?: unknown }).role = token.role;
        }
        return session;
      },
      async jwt({ token }) {
        // 从库里补最新的昵称/头像/角色（对应 auth.ts 里 getUserById 那段）
        if (token.sub) {
          try {
            const dbUser = await prisma.user.findUnique({
              where: { id: token.sub },
              select: { name: true, email: true, image: true, role: true },
            });
            if (dbUser) {
              token.name = dbUser.name;
              token.email = dbUser.email;
              token.picture = dbUser.image;
              token.role = dbUser.role;
            }
          } catch {
            // 查询失败就沿用 token 里已有的值
          }
        }
        return token;
      },
    },
  };
}

/** 处理 /api/auth/* 的任意子路径（signin / callback / signout / session / csrf / providers）。 */
export async function handleAuthRoute(request: Request, env: EdgeEnv): Promise<Response> {
  if (!env.AUTH_SECRET) {
    return Response.json(
      { error: "auth_not_configured", message: "AUTH_SECRET 未在 Workers 中配置" },
      { status: 500 }
    );
  }
  return Auth(request, buildAuthConfig(env));
}
