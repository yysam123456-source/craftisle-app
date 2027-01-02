"use client";

/**
 * 2027-01-02：替代 next/link 的默认导出（next.config.js 的 webpack alias 指向本文件）。
 *
 * 背景：静态导出体量受 Cloudflare Pages 20,000 文件上限约束，scripts/build-static.mjs 的
 * trimSegmentPrefetch() 会删掉全部 `__next.*.txt` 分段预取片段。但 Next 16 App Router 的
 * <Link> 默认 prefetch 仍会去请求 `/route/__next._tree.txt?_rsc=...`，线上逐个 404，
 * 每个页面刷出好几条控制台红字（IndexGuard 实测 R-RUN-007 控制台错误）。
 *
 * 处理：统一把 prefetch 置为 false —— 不再提前请求这些片段；点击跳转仍走 RSC 文本载荷，功能不变。
 * 若以后 CF Pages 文件上限不再裁剪这些片段，删掉 alias 即可恢复默认预取。
 */
import * as React from "react";
import LinkImpl from "next/dist/client/link";

type LinkProps = React.ComponentProps<typeof LinkImpl>;

const LinkNoPrefetch = React.forwardRef<HTMLAnchorElement, LinkProps>(function LinkNoPrefetch(props, ref) {
  return <LinkImpl ref={ref} {...props} prefetch={false} />;
});

export default LinkNoPrefetch;
