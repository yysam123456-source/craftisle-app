import { PrismaClient } from "@prisma/client"

declare global {
  // eslint-disable-next-line no-var
  var cachedPrisma: PrismaClient | undefined
  // Worker 运行时由 functions/lib/prisma-edge.ts 注入的实例
  // eslint-disable-next-line no-var
  var __injectedPrisma: PrismaClient | undefined
}

/**
 * 注入一个已构造好的 Prisma 客户端。
 *
 * 为什么需要：Node 侧 Prisma 走 TCP 连 Neon；Cloudflare Workers 没有 net module，
 * 必须用 @prisma/adapter-neon 的 HTTP driver 自己造一个 client。
 * 而所有 route.ts 共用这里的 prisma 单例，所以在 Worker 入口先注入，
 * 之后业务代码完全不用感知运行环境。
 */
export function setPrismaInstance(client: PrismaClient | undefined) {
  globalThis.__injectedPrisma = client
}

function createPrismaClient(): PrismaClient {
  const url = process.env.DATABASE_URL

  // Detect missing or placeholder DATABASE_URL
  if (!url || url.length < 20 || url.includes("placeholder") || url.includes("localhost")) {
    if (process.env.NODE_ENV === "production") {
      console.warn(
        "⚠️  DATABASE_URL is not configured or uses a placeholder. " +
        "Database features (auth persistence, user data) will be degraded. " +
        "Set DATABASE_URL in your environment variables to enable full functionality."
      )
    }
    return new PrismaClient({
      datasourceUrl: "postgresql://placeholder@localhost:5432/placeholder",
    })
  }

  const client = process.env.NODE_ENV === "production"
    ? new PrismaClient()
    : !global.cachedPrisma
      ? (global.cachedPrisma = new PrismaClient())
      : global.cachedPrisma

  return client
}

// Lazy singleton: only created on first access to `prisma`.
// Module loads fine even without DATABASE_URL; error only surfaces on actual DB access.
let _prisma: PrismaClient | undefined

function resolveClient(): PrismaClient {
  // Workers 侧优先用注入的实例（HTTP adapter）
  if (globalThis.__injectedPrisma) return globalThis.__injectedPrisma
  if (!_prisma) _prisma = createPrismaClient()
  return _prisma
}

// 注意：这里刻意不再 import "server-only"。
// 它会在非 React 服务端环境（Cloudflare Workers）导入时直接 throw，
// 而本项目是 output: "export" 静态导出，服务端代码本就不会进客户端包，
// 这层保护是多余的，去掉后同一份 route.ts 才能在 Workers 里复用。
export const prisma: PrismaClient = new Proxy({} as PrismaClient, {
  get(target, prop) {
    return (resolveClient() as any)[prop]
  },
  set(target, prop, value) {
    ;(resolveClient() as any)[prop] = value
    return true
  },
})
