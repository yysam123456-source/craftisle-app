import { clipTitleSubject } from "@/lib/seo/title";
import { Metadata } from "next";
import { clsx, type ClassValue } from "clsx";
import ms from "ms";
import { twMerge } from "tailwind-merge";

import { env } from "@/env.mjs";
import { siteConfig } from "@/config/site";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export function constructMetadata({
  title = siteConfig.name,
  description = siteConfig.description,
  image = siteConfig.ogImage,
  icons = "/favicon.ico",
  noIndex = false,
  keywords: customKeywords,
  authors: customAuthors,
  publisher: customPublisher,
  canonical,
  path,
  languages,
  locale,
}: {
  title?: string;
  description?: string;
  image?: string;
  icons?: string;
  noIndex?: boolean;
  keywords?: string[];
  authors?: { name: string; url?: string }[];
  publisher?: string;
  canonical?: string;
  /** Relative route path (e.g. "/tools"). When `canonical` is omitted, a self-canonical is derived from it. Prevents the previous bug where pages without an explicit canonical emitted NO canonical tag and an og:url pointing to the homepage. */
  path?: string;
  /**
   * hreflang alternates, keyed by BCP47 code (see lib/content-seo/config.ts LOCALE_MAP).
   * 🔴 不传时输出与历史版本逐字节一致：只在传入时给 alternates 加 languages 字段。
   */
  languages?: Record<string, string>;
  /** OpenGraph locale override (e.g. "zh_CN"). Not passed ⇒ keeps the historical "en_US". */
  locale?: string;
} = {}): Metadata {
  const defaultKeywords = [
    "free online games",
    "online tools",
    "web games",
    "developer tools",
    "Craftisle",
    "free utilities",
    "browser games",
    "productivity tools",
    "QR code generator",
    "JSON formatter",
    "Base64 encoder",
    "regex tester",
  ];
  
  // 自规范链接：显式 canonical 优先；否则用 path 推导出自规范，避免「无 canonical 标签 + og:url 指向首页」的重复内容缺陷。
  const canonicalUrl =
    canonical ?? (path ? `${siteConfig.url.replace(/\/$/, "")}${path.startsWith("/") ? path : `/${path}`}` : undefined);

  const seoTitle = clipTitleSubject(title);

  return {
    title: seoTitle,
    description,
    keywords: customKeywords || defaultKeywords,
    authors: customAuthors || [
      {
        name: "Craftisle",
      },
    ],
    creator: customPublisher || "Craftisle",
    publisher: customPublisher || "Craftisle",
    metadataBase: new URL(siteConfig.url),
    alternates: canonicalUrl
      ? {
          canonical: canonicalUrl,
          ...(languages && Object.keys(languages).length > 0 ? { languages } : {}),
        }
      : undefined,
    openGraph: {
      type: "website",
      locale: locale ?? "en_US",
      url: canonicalUrl ?? siteConfig.url,
      title: seoTitle,
      description,
      siteName: siteConfig.name,
      images: [image],
    },
    twitter: {
      card: "summary_large_image",
      title: seoTitle,
      description,
      images: [image],
      creator: "@craftisle",
    },
    icons,
    manifest: `${siteConfig.url}/site.webmanifest`,
    ...(noIndex && {
      robots: {
        index: false,
        follow: false,
      },
    }),
  };
}

export function formatDate(input: string | number): string {
  const date = new Date(input);
  return date.toLocaleDateString("en-US", {
    month: "long",
    day: "numeric",
    year: "numeric",
  });
}

export function absoluteUrl(path: string) {
  return `${env.NEXT_PUBLIC_APP_URL}${path}`;
}

// Utils from precedent.dev
export const timeAgo = (timestamp: Date, timeOnly?: boolean): string => {
  if (!timestamp) return "never";
  return `${ms(Date.now() - new Date(timestamp).getTime())}${
    timeOnly ? "" : " ago"
  }`;
};

export async function fetcher<JSON = any>(
  input: RequestInfo,
  init?: RequestInit,
): Promise<JSON> {
  const res = await fetch(input, init);

  if (!res.ok) {
    const json = await res.json();
    if (json.error) {
      const error = new Error(json.error) as Error & {
        status: number;
      };
      error.status = res.status;
      throw error;
    } else {
      throw new Error("An unexpected error occurred");
    }
  }

  return res.json();
}

export function nFormatter(num: number, digits?: number) {
  if (!num) return "0";
  const lookup = [
    { value: 1, symbol: "" },
    { value: 1e3, symbol: "K" },
    { value: 1e6, symbol: "M" },
    { value: 1e9, symbol: "G" },
    { value: 1e12, symbol: "T" },
    { value: 1e15, symbol: "P" },
    { value: 1e18, symbol: "E" },
  ];
  const rx = /\.0+$|(\.[0-9]*[1-9])0+$/;
  var item = lookup
    .slice()
    .reverse()
    .find(function (item) {
      return num >= item.value;
    });
  return item
    ? (num / item.value).toFixed(digits || 1).replace(rx, "$1") + item.symbol
    : "0";
}

export function capitalize(str: string) {
  if (!str || typeof str !== "string") return str;
  return str.charAt(0).toUpperCase() + str.slice(1);
}

export const truncate = (str: string, length: number) => {
  if (!str || str.length <= length) return str;
  return `${str.slice(0, length)}...`;
};

export const getBlurDataURL = async (url: string | null) => {
  if (!url) {
    return "data:image/webp;base64,AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA=";
  }

  if (url.startsWith("/_static/")) {
    url = `${siteConfig.url}${url}`;
  }

  try {
    const response = await fetch(
      `https://wsrv.nl/?url=${url}&w=50&h=50&blur=5`,
    );
    const buffer = await response.arrayBuffer();
    const base64 = Buffer.from(buffer).toString("base64");

    return `data:image/png;base64,${base64}`;
  } catch (error) {
    return "data:image/webp;base64,AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA=";
  }
};

export const placeholderBlurhash =
  "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAACAAAAAgCAYAAABzenr0AAAAAXNSR0IArs4c6QAAAoJJREFUWEfFl4lu4zAMRO3cx/9/au6reMaOdkxTTl0grQFCRoqaT+SQotq2bV9N8rRt28xms87m83l553eZ/9vr9Wpkz+ezkT0ej+6dv1X81AFw7M4FBACPVn2c1Z3zLgDeJwHgeLFYdAARYioAEAKJEG2WAjl3gCwNYymQQ9b7/V4spmIAwO6Wy2VnAMikBWlDURBELf8CuN1uHQSrPwMAHK5WqwFELQ01AIXdAa7XawfAb3p6AOwK5+v1ugAoEq4FRSFLgavfQ49jAGQpAE5wjgGCeRrGdBArwHOPcwFcLpcGU1X0IsBuN5tNgYhaiFFwHTiAwq8I+O5xfj6fOz38K+X/fYAdb7fbAgFAjIJ6Aav3AYlQ6nfnDoDz0+lUxNiLALvf7XaDNGQ6GANQBKR85V27B4D3QQRw7hGIYlQKWGM79hSweyCUe1blXhEAogfABwHAXAcqSYkxCtHLUK3XBajSc4Dj8dilAeIaG0rQhNqyhpHBcayTTSXH6vcDL7/sdqRK8LkwTsU499E8vRcAojHcZ4AxABdilgrp4lsXk8oVqgwh7+6H3phqd8J0Kk4vbx/+sZqCD/vNLyA/5dT9fAH8g1WdNGgwbQAAAABJRU5ErkJggg==";
