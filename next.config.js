const { withContentlayer } = require("next-contentlayer2");
// Bundle analyzer: lazy-load to avoid missing module error
// const withBundleAnalyzer = require("@next/bundle-analyzer");

// 🔴 2026-12-27：净额超限后 Netlify 暂停全站（300 credits/月，3 天烧 320），
// 转 Cloudflare Pages 静态托管。Workers Free 的 CPU 上限是 10ms/请求，
// 官方文档明确点名 SSR 属 10–20ms 负载 ⇒ 公共页必须构建期预渲染成纯静态，
// 走 Static Assets（不计 CPU、不计请求、带宽无限）。
// EXPORT_STATIC=1 时切换为静态导出；默认仍为 standalone，不影响本地开发与 Workers 构建。
const STATIC_EXPORT = process.env.EXPORT_STATIC === "1";

/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,

  // 🔴🔴 2026-10-21（DEBT-33 根因修复）：Prisma 查询引擎必须保持 external。
  //
  // 病根：下面那组 outputFileTracingIncludes 只给 `/api/**` 追了 `.prisma/client`
  // ⇒ API 路由函数能读到库，而**页面函数**（/tools/[tool]、/l/[slug]、首页等）
  // 的 bundle 里没有 libquery_engine-rhel-openssl-3.0.x.so.node。
  // 运行时 `refreshOverrides()` 抛：
  //   "Prisma Client could not locate the Query Engine for runtime rhel-openssl-3.0.x"
  // 又被 page-meta-db 的 catch 静默吞掉 ⇒ 症状是「写侧/读侧探针全绿、线上 title
  // 纹丝不动」，四轮排查（DEBT-30/31/32/33）全被这个假象带偏。
  //
  // serverExternalPackages 让 @prisma_client 走 node_modules 运行时加载，
  // Vercel 的文件追踪会自动把引擎文件带进部署产物（pris.ly/d/engine-not-found-nextjs）。
  serverExternalPackages: ["@prisma/client", ".prisma/client"],

  // Prisma engine file tracing for standalone output on Vercel
  // （保留：API 路由的额外保险；页面函数现在靠上面的 serverExternalPackages）
  outputFileTracingIncludes: {
    "/api/**/*": ["./node_modules/.prisma/client/**/*"],
    "/api/**": ["./node_modules/.prisma/client/**/*"],
    "/tools/**/*": ["./node_modules/.prisma/client/**/*"],
    "/l/**/*": ["./node_modules/.prisma/client/**/*"],
  },

  // 🔴 2026-12-24：宿主机函数体积限制 250 MB（Netlify）。
  // 下列依赖全是「浏览器端执行 wasm」的包，服务端不需要它们：
  // 客户端实际从 public/wasm 加载复制过的产物，见 scripts/copy-wasm-assets.mjs。
  // 只因它们写在 dependencies 里 + output:'standalone' 全量追踪，才被打进 server function，
  // 单次部署因此 400（@matbee 250M / @ffmpeg/core 62M / onnxruntime-node 288M / onnxruntime-web 93M）。
  outputFileTracingExcludes: {
    "*": [
      "./node_modules/@matbee/**",
      "./node_modules/@ffmpeg/core/**",
      "./node_modules/onnxruntime-node/**",
      "./node_modules/onnxruntime-web/**",
      "./node_modules/onnxruntime-common/**",
    ],
  },
  
  // Disable the Next.js Dev Tools panel (bottom-left overlay in dev mode)
  devIndicators: false,

  // 2027-01-02：静态导出下 __next.*.txt 分段预取片段被 build-static 的 trimSegmentPrefetch 裁掉（CF Pages 20000 文件上限），
  // 但 <Link> 默认 prefetch 仍会请求 /route/__next._tree.txt → 线上 404 → 控制台红字（R-RUN-007）。
  // 这里把 next/link 换成不预取的包装（点击跳转仍走 RSC 文本载荷）。
  webpack(config) {
    const path = require("path");
    config.resolve = config.resolve || {};
    config.resolve.alias = {
      ...(config.resolve.alias || {}),
      "next/link$": path.resolve(__dirname, "components/link-no-prefetch.tsx"),
    };
    return config;
  },

  // Turbopack: enabled (default in Next.js 16)
  // Previously disabled due to GitHub#57709 false-positive "duplicate key" warning
  // Root cause was fixed: deduplicated generateStaticParams in best/[slug]/page.tsx
  turbopack: {},

  images: {
    // 静态导出（output:'export'）没有图片优化服务器，必须关闭优化直接输出原图。
    // Cloudflare Pages 带宽不计费，原图直出可接受。
    unoptimized: STATIC_EXPORT,
    formats: ["image/avif", "image/webp"],
    deviceSizes: [640, 750, 828, 1080, 1200, 1920],
    imageSizes: [16, 32, 48, 64, 96, 128, 256],
    minimumCacheTTL: 31536000, // 1 year for static images
    remotePatterns: [
      {
        protocol: "https",
        hostname: "avatars.githubusercontent.com",
      },
      {
        protocol: "https",
        hostname: "lh3.googleusercontent.com",
      },
      {
        protocol: "https",
        hostname: "randomuser.me",
      },
      // Ghost CMS images (if self-hosted, update hostname)
      {
        protocol: "https",
        hostname: "**.ghost.io",
      },
      // Resource site logos/icons
      {
        protocol: "https",
        hostname: "**.githubusercontent.com",
      },
      {
        protocol: "https",
        hostname: "**.github.com",
      },
    ],
  },

  // ★ 收敛「同组件双 id」重复 URL（2026-10-10）
  // 17 组工具此前各占两个 URL，<title> 完全相同、正文是两套文案 ⇒ 关键词自相残杀。
  // 成因：2026-06-14 同一天两条并行批量导入线（omni-tools port 系列 / Batch 9-11 系列）
  // 各自把同一个组件注册到不同 slug，且都未做跨线去重。
  // 处置：保留完整度更高的一方（A 线 port 系列，17 组全胜），另一方 301 到保留方。
  async redirects() {
    // output:'export' 不支持 redirects，静态导出时交给 Cloudflare 的 _redirects 文件
    if (STATIC_EXPORT) return [];
    return [
    { source: "/tools/string-quote", destination: "/tools/quote", permanent: true },
    { source: "/tools/string-palindrome", destination: "/tools/palindrome", permanent: true },
    { source: "/tools/string-remove-duplicates", destination: "/tools/remove-duplicate-lines", permanent: true },
    { source: "/tools/crontab-guru", destination: "/tools/cron-parser", permanent: true },
    { source: "/tools/list-shuffle", destination: "/tools/shuffle-lines", permanent: true },
    { source: "/tools/list-sort", destination: "/tools/sort-lines", permanent: true },
    { source: "/tools/list-unique", destination: "/tools/unique-lines", permanent: true },
    { source: "/tools/truncate-clock-time", destination: "/tools/truncate-time", permanent: true },
    { source: "/tools/list-duplicate", destination: "/tools/duplicate-lines", permanent: true },
    { source: "/tools/list-reverse", destination: "/tools/reverse-lines", permanent: true },
    { source: "/tools/list-rotate", destination: "/tools/rotate-lines", permanent: true },
    { source: "/tools/list-wrap", destination: "/tools/wrap-lines", permanent: true },
    { source: "/tools/list-truncate", destination: "/tools/truncate-lines", permanent: true },
    { source: "/tools/list-unwrap", destination: "/tools/unwrap-lines", permanent: true },
    { source: "/tools/json-escape", destination: "/tools/escape-json", permanent: true },
    { source: "/tools/json-sort", destination: "/tools/sort-json", permanent: true },
    { source: "/tools/json-stringify", destination: "/tools/stringify-json", permanent: true },

    // ★ 收敛「同功能双实现」（2026-10-15，DEBT-12）
    // 这 6 组与 DEBT-01 的 17 组形态不同：那 17 组是同一组件文件注册双 id（组件哈希可检测），
    // 这 6 组是两条批量线各自实现的不同组件，各自独立成页。
    //
    // 保留方由真实搜索词决定，不按组件行数拍脑袋。Bing Suggest 实测（2026-10-15，8 个扩展 × 6 组）：
    //   days to hours     61 建议  vs convert days to hours     11  → 5.5x
    //   hours to days     62       vs convert hours to days     19     → 3.3x
    //   time to seconds   41       vs convert time to seconds   21     → 2.0x
    //   time to decimal   43       vs convert time to decimal   18     → 2.4x
    //   seconds to time   33       vs convert seconds to time   26     → 1.3x（接近，仍留裸名）
    //   unix to date      41       vs convert unix to date      33     → 1.2x（接近，仍留裸名）
    // 结论：裸名线全胜，convert-* 线 0 胜。此前「B 线 convert-* 组件更长所以更好」的判断
    // 只看了实现完整度、没看需求，方向是错的 —— 组件更长不等于该占这个 URL。
    { source: "/tools/convert-days-to-hours",   destination: "/tools/days-to-hours",   permanent: true },
    { source: "/tools/convert-hours-to-days",   destination: "/tools/hours-to-days",   permanent: true },
    { source: "/tools/convert-seconds-to-time", destination: "/tools/seconds-to-time", permanent: true },
    { source: "/tools/convert-time-to-seconds", destination: "/tools/time-to-seconds", permanent: true },
    { source: "/tools/convert-time-to-decimal", destination: "/tools/time-to-decimal", permanent: true },
    { source: "/tools/convert-unix-to-date",    destination: "/tools/unix-to-date",    permanent: true },

    // ★ 规范化：www → 非 www（2026-11-05，索引覆盖修复）
    // www.craftisle.com 此前与 craftisle.com 同时返回 200，造成每页 4 份重复
    // （http/https × www/非 www），Google 无 canonical 信号易拒收/分散权重。
    // 统一 301 到非 www 主域。
    {
      source: "/:path*",
      has: [{ type: "header", key: "host", value: "www.craftisle.com" }],
      destination: "https://craftisle.com/:path*",
      permanent: true,
    },

    // ★ 修复 404（2026-11-05）：/tools/png-to-jpg 不在 toolMeta（DEBT-12 把裸名判为胜者
    // 但从未建页），GSC 抓取直接 404。真实「png to jpg」入口是格式对转页 /c/png-to-jpg，
    // 故 301 过去；旧变体 /tools/convert-png-to-jpg 一并收口，避免任何悬空链接。
    { source: "/tools/png-to-jpg", destination: "/c/png-to-jpg", permanent: true },
    { source: "/tools/convert-png-to-jpg", destination: "/c/png-to-jpg", permanent: true },

    // ★ 修复 404（2026-11-05）：/tools/background-remover 与 /tools/batch-background-remover
    // 均不在 toolMeta（从未建独立页），但博客 best-free-background-remover-2026.mdx /
    // how-to-remove-background-free.mdx 大量内链指向它们，GSC 抓取 404。
    // 真实「去背景」能力已并入 /tools/ai-image-editor（lib/tools.ts:2675），故 301 收口。
    { source: "/tools/background-remover", destination: "/tools/ai-image-editor", permanent: true },
    { source: "/tools/batch-background-remover", destination: "/tools/ai-image-editor", permanent: true },

    // ★ 2026-12-17：Free AI API Finder 升为顶层独立页 /api-finder（上方导航栏独立一项）。
    //   旧 URL 用 308 收口，避免已索引 / GSC 已抓路径 404。
    //   `permanent: true` 在 Next.js 里输出的是 308（不支持 301）——与上面 18 条一致，
    //   308 与 301 在搜索语义上等价（永久、可传递权重）。请勿「顺手改成 301」。
    //   ⚠️ 不要删 toolMeta["free-ai-api-finder"]：它仍在库里供 /tools 列表、relatedTools
    //   入链与 audit:pages 四方对齐使用；这里只是把「对外 URL」搬走。
    //   ⚠️ 与 lib/tool-seo.ts 的 STANDALONE_TOOL_PATHS 是一对（CJS 无法 import 该模块），
    //   改一处要同步改另一处。
    { source: "/tools/free-ai-api-finder", destination: "/api-finder", permanent: true },
    ];
  },
  // Disable source maps in production to reduce bundle size
  productionBrowserSourceMaps: false,

  // Enable compression for smaller transfer size
  compress: true,

  // Standalone output for smaller deployment size (reduces node_modules)
  // EXPORT_STATIC=1 时为静态站点导出（Cloudflare Pages），否则维持原 standalone。
  output: STATIC_EXPORT ? 'export' : 'standalone',

  // Incremental Static Regeneration (ISR) global config
  // Individual pages can override with their own revalidate
  experimental: {
    optimizeCss: true,
    optimizePackageImports: [
      "lucide-react",
      "@radix-ui/react-icons",
      "date-fns",
      "lodash-es",
    ],
  },

  // Transpile ESM packages for webpack
  // 🔴 2026-10-21（DEBT-33 根因）：@prisma/client 不能进 transpilePackages。
  // 进了 transit 就意味着 webpack 把 Prisma 客户端**打进页面 bundle**，
  // 而查询引擎 libquery_engine-*.so.node 是二进制、打包工具不会复制它
  // ⇒ 页面函数运行时抛「could not locate the Query Engine for runtime
  //   rhel-openssl-3.0.x」，被 page-meta-db 的 catch 静默吞掉。
  // API 路由此前只是靠 outputFileTracingIncludes 的单独追踪才侥幸能读库。
  // 正确做法：Prisma 走 node_modules 运行时加载（见上面 serverExternalPackages）。
  transpilePackages: ["tegaki"],

  // Env vars required for build (Ghost CMS)
  env: {
    GHOST_URL: process.env.GHOST_URL || "",
    GHOST_CONTENT_API_KEY: process.env.GHOST_CONTENT_API_KEY || "",
  },

  // 🔴 COOP/COEP 只作用于文档转换页（2026-12-09）
  //
  // LibreOffice WASM 需要 SharedArrayBuffer ⇒ 必须 crossOriginIsolated。
  // 全站开启会拦截 AdSense(pagead2.googlesyndication.com) 与 Monetag(n6wxm.com)，
  // 所以严格限定到 /tools/universal-converter 单页；该页不渲染广告组件。
  async headers() {
    // output:'export' 不支持 headers，静态导出时交给 Cloudflare 的 _headers 文件
    if (STATIC_EXPORT) return [];
    return [
      // V-01 (2026-12-21): sitemap / robots 是动态生成的，默认每次都回源。
      // Googlebot + 各家 AI 爬虫会反复抓，实测两者都是 x-vercel-cache MISS。
      // 给 1 小时边缘缓存，直接砍掉这部分 Fast Origin Transfer。
      {
        source: "/sitemap.xml",
        headers: [
          { key: "Cache-Control", value: "public, max-age=0, s-maxage=21600, stale-while-revalidate=86400" },
        ],
      },
      {
        source: "/robots.txt",
        headers: [
          { key: "Cache-Control", value: "public, max-age=0, s-maxage=86400, stale-while-revalidate=604800" },
        ],
      },
      {
        source: "/tools/universal-converter",
        headers: [
          { key: "Cross-Origin-Opener-Policy", value: "same-origin" },
          { key: "Cross-Origin-Embedder-Policy", value: "require-corp" },
        ],
      },
      // wasm / data 资产必须有 CORP 头，否则 COEP 页面无法加载（即使同源）
      {
        source: "/wasm/:path*",
        headers: [{ key: "Cross-Origin-Resource-Policy", value: "cross-origin" }],
      },
      // A-03 (2026-12-19): only the four static, personalization-free page types
      // get shared cache. /directory home (favorites/search) and any route with
      // cookies/headers/useSearchParams are deliberately excluded.
      {
        source: "/directory/compare/:slug*",
        headers: [{ key: "Cache-Control", value: "public, s-maxage=86400, stale-while-revalidate=604800" }],
      },
      {
        source: "/directory/alternatives/:slug*",
        headers: [{ key: "Cache-Control", value: "public, s-maxage=86400, stale-while-revalidate=604800" }],
      },
      {
        source: "/tools/:slug*",
        headers: [{ key: "Cache-Control", value: "public, s-maxage=86400, stale-while-revalidate=604800" }],
      },
      {
        source: "/blog/:slug*",
        headers: [{ key: "Cache-Control", value: "public, s-maxage=86400, stale-while-revalidate=604800" }],
      },
    ];
  },
};

// Only enable bundle analyzer if ANALYZE env var is set
// const config = process.env.ANALYZE === "true"
//   ? withBundleAnalyzer(nextConfig)
//   : nextConfig;
const config = nextConfig;

module.exports = withContentlayer(config);
