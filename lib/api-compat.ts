/**
 * Next.js API 兼容层 —— 让 route.ts 能在 Node 和 Cloudflare Workers 里跑同一份代码
 *
 * 为什么需要它：
 *   33 个 route.ts 全部从 next/server 导入 NextRequest / NextResponse。
 *   next/server 这个模块会拉进 Next 的服务端运行时（依赖 Node 内部模块），
 *   Workers 里打包不过。
 *   但我们实测统计过实际用到的 API 面，小得惊人：
 *     NextResponse.*  → 只有 .json（120 处，无一处用 redirect/next）
 *     NextRequest    → 只有 request.json()、request.headers.get()，
 *                      参数一律走 new URL(request.url).searchParams
 *   也就是说这些路由依赖的其实全是标准 Web API，Next 只提供了一个薄壳。
 *
 *   所以这里用标准 Request/Response 复刻那层壳：
 *     - Node 侧行为不变（Next 的 route handler 接受任何 Request → Response）
 *     - Workers 侧零依赖
 *     - 33 个路由的业务逻辑一行都不用改
 *
 * 另外两个 Next 专属能力在这里退化为 no-op：
 *   revalidatePath —— 静态导出没有 ISR，本来就不会生效；
 *   headers()      —— 静态站没有 request context 隐式传递，调用方应改用 request.headers。
 */

/** Next 的 route handler 签名里 request 就是标准 Request 的扩展，这里等价回去。 */
export type NextRequest = Request;

/**
 * 同名值导出：route.ts 里写的是 `import { NextRequest, NextResponse }`（值导入），
 * 打包器不会因为「只作类型使用」就放行，缺值导出会直接报 No matching export。
 * 类型空间与值空间可以共存，这里补一个值指向全局 Request。
 */
export const NextRequest = globalThis.Request;

/** `NextResponse.json(body, init)` 与 `Response.json(body, init)` 语义一致。 */
export const NextResponse = {
  json(body: unknown, init?: ResponseInit): Response {
    return Response.json(body, init);
  },
  /** 少数路由可能用到，保持与 Next 一致的默认状态码。 */
  redirect(url: string | URL, status = 307): Response {
    return new Response(null, { status, headers: { Location: String(url) } });
  },
};

/**
 * 静态导出站点没有增量再生成，路径失效通知本身就是空操作。
 * 保留函数是为了让原 route.ts 不判断运行环境。
 */
export function revalidatePath(_path?: string, _type?: "page" | "layout"): void {
  // no-op：静态站点不存在 ISR 缓存
}

/** 同上，revalidateTag 也是 no-op。 */
export function revalidateTag(_tag: string): void {
  // no-op
}
