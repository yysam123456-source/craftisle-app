"use client";

import { useEffect, useRef } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";

interface GiscusCommentsProps {
  term?: string;
}

/**
 * Giscus comments component powered by GitHub Discussions.
 * Free, privacy-friendly, and SEO-compatible.
 * 
 * Setup: Enable Discussions on the GitHub repo, install Giscus app,
 * then set NEXT_PUBLIC_GISCUS_REPO and NEXT_PUBLIC_GISCUS_REPO_ID env vars.
 */
export function GiscusComments({ term }: GiscusCommentsProps) {
  const ref = useRef<HTMLDivElement>(null);
  const pathname = usePathname() || "/";

  const repo = process.env.NEXT_PUBLIC_GISCUS_REPO;
  const repoId = process.env.NEXT_PUBLIC_GISCUS_REPO_ID;
  const category = process.env.NEXT_PUBLIC_GISCUS_CATEGORY || "General";
  const categoryId = process.env.NEXT_PUBLIC_GISCUS_CATEGORY_ID;

  useEffect(() => {
    if (!repo || !repoId || !categoryId) return;

    // Avoid duplicate script injection
    if (ref.current?.querySelector("iframe")) return;

    const script = document.createElement("script");
    script.src = "https://giscus.app/client.js";
    script.setAttribute("data-repo", repo);
    script.setAttribute("data-repo-id", repoId);
    script.setAttribute("data-category", category);
    script.setAttribute("data-category-id", categoryId);
    script.setAttribute("data-mapping", term ? "specific" : "pathname");
    script.setAttribute("data-term", term || "");
    script.setAttribute("data-strict", "0");
    script.setAttribute("data-reactions-enabled", "1");
    script.setAttribute("data-emit-metadata", "0");
    script.setAttribute("data-input-position", "bottom");
    script.setAttribute("data-theme", "preferred_color_scheme");
    script.setAttribute("data-lang", "en");
    script.setAttribute("data-loading", "lazy");
    script.setAttribute("crossorigin", "anonymous");
    script.async = true;

    ref.current?.appendChild(script);

    return () => {
      // Cleanup handled by React unmount
    };
  }, [repo, repoId, categoryId, term, category]);

  if (!repo || !repoId || !categoryId) {
    // B4（2027-01-03）：Giscus App 未安装前不再显示「not yet configured」占位，
    // 改为反馈引导卡：指向 /contact?topic=article-feedback（带当前页）与 /directory/submit。
    const href = `/contact?topic=article-feedback&page=${encodeURIComponent(pathname)}`;
    return (
      <div className="mt-12 pt-8 border-t">
        <div className="rounded-xl border bg-muted/30 px-5 py-4">
          <p className="text-sm font-medium">Found a problem or a better way?</p>
          <p className="mt-1 text-sm text-muted-foreground">
            Tell us and we will fix it — or{" "}
            <Link href="/directory/submit" className="underline underline-offset-2">
              submit a tool
            </Link>{" "}
            we should list.
          </p>
          <p className="mt-2 text-sm">
            <Link href={href} className="font-medium underline underline-offset-2">
              Send feedback on this page →
            </Link>
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="mt-12 pt-8 border-t">
      <h2 className="text-xl font-bold mb-6">Comments</h2>
      <div ref={ref} className="giscus" />
    </div>
  );
}
