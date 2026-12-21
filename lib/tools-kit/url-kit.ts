/**
 * URL hygiene helpers for the B4 web tools. No network access anywhere: URLs
 * are parsed as strings and rewritten locally.
 */

import { fail, ok, type ToolOutcome } from "./types";

/** Parameters removed by the cleaner. Fixed list, documented in the page FAQ. */
export const TRACKING_PARAMS: string[] = [
  "utm_source",
  "utm_medium",
  "utm_campaign",
  "utm_term",
  "utm_content",
  "utm_id",
  "utm_name",
  "utm_reader",
  "utm_brand",
  "gclid",
  "gclsrc",
  "dclid",
  "fbclid",
  "msclkid",
  "igshid",
  "ref",
  "ref_src",
  "mc_cid",
  "mc_eid",
  "vero_id",
  "_ga",
  "_gl",
  "yclid",
  "twclid",
];

/** Split a pasted list of URLs into non-empty lines. */
export function parseUrlList(text: string): string[] {
  return text
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean);
}

export interface CleanTrackingResult {
  url: string;
  removed: string[];
  preserved: number;
}

/**
 * Remove known tracking parameters. The URL is parsed via `new URL` when it is
 * absolute; relative URLs with no origin are handled with a placeholder and
 * rewritten back to a relative form.
 */
export function cleanTracking(
  rawUrl: string,
  rules: string[] = TRACKING_PARAMS
): ToolOutcome<CleanTrackingResult> {
  const value = (rawUrl || "").trim();
  if (!value) return fail("Paste a URL first.");

  const isAbsolute = /^[a-z][a-z0-9+.-]*:\/\//i.test(value);
  let url: URL;
  try {
    url = new URL(isAbsolute ? value : `https://placeholder.invalid${value.startsWith("/") ? "" : "/"}${value}`);
  } catch {
    return fail(`"${value}" is not a URL this tool can parse.`);
  }

  const removed: string[] = [];
  const lower = new Set(rules.map((rule) => rule.toLowerCase()));
  for (const key of [...url.searchParams.keys()]) {
    if (lower.has(key.toLowerCase())) {
      url.searchParams.delete(key);
      removed.push(key);
    }
  }

  const rebuilt = url.toString();
  const urlOut = isAbsolute
    ? rebuilt
    : rebuilt.replace(/^https:\/\/placeholder\.invalid/, "") || "/";

  return ok({ url: urlOut, removed, preserved: url.searchParams.size });
}

export interface RobotsRules {
  groups?: { userAgents: string[]; allow?: string[]; disallow?: string[]; crawlDelay?: number }[];
  sitemaps?: string[];
}

/** Build a robots.txt from grouped rules. */
export function buildRobots(rules: RobotsRules): string {
  const lines: string[] = ["# Generated locally in your browser — no site was crawled."];
  const groups = rules.groups?.length
    ? rules.groups
    : [{ userAgents: ["*"], allow: [], disallow: [], crawlDelay: undefined }];

  for (const group of groups) {
    const agents = group.userAgents.length ? group.userAgents : ["*"];
    for (const agent of agents) lines.push(`User-agent: ${agent}`);
    if (group.crawlDelay !== undefined && Number.isFinite(group.crawlDelay)) {
      lines.push(`Crawl-delay: ${Math.max(0, group.crawlDelay)}`);
    }
    for (const path of group.disallow ?? []) lines.push(`Disallow: ${path}`);
    for (const path of group.allow ?? []) lines.push(`Allow: ${path}`);
    lines.push("");
  }

  for (const sitemap of rules.sitemaps ?? []) {
    if (sitemap.trim()) lines.push(`Sitemap: ${sitemap.trim()}`);
  }
  return `${lines.join("\n").trim()}\n`;
}

export interface SitemapOptions {
  lastmod?: string;
  changefreq?: "always" | "hourly" | "daily" | "weekly" | "monthly" | "yearly" | "never";
  priority?: number;
  /** Generate a sitemap index whose <loc> entries point at other sitemap files. */
  index?: boolean;
}

const XML_ESCAPE: Record<string, string> = {
  "&": "&amp;",
  "<": "&lt;",
  ">": "&gt;",
  '"': "&quot;",
  "'": "&apos;",
};

function escapeXml(value: string): string {
  return value.replace(/[&<>"']/g, (char) => XML_ESCAPE[char]);
}

/** Build a sitemap.xml or sitemap index. Never invents a lastmod. */
export function buildSitemap(urls: string[], options: SitemapOptions = {}): ToolOutcome<string> {
  const clean = urls.map((url) => url.trim()).filter(Boolean);
  if (clean.length === 0) return fail("Add at least one URL.");
  if (clean.length > 50000) {
    return fail("A single sitemap is limited to 50,000 URLs by sitemaps.org. Split it into an index.");
  }

  const tag = options.index ? "sitemapindex" : "urlset";
  const child = options.index ? "sitemap" : "url";
  const ns = options.index
    ? "http://www.sitemaps.org/schemas/sitemap/0.9"
    : "http://www.sitemaps.org/schemas/sitemap/0.9";

  const extra: string[] = [];
  if (!options.index && options.lastmod) extra.push(`    <lastmod>${escapeXml(options.lastmod)}</lastmod>`);
  if (!options.index && options.changefreq) extra.push(`    <changefreq>${options.changefreq}</changefreq>`);
  if (!options.index && options.priority !== undefined) {
    const priority = Math.min(1, Math.max(0, options.priority));
    extra.push(`    <priority>${priority.toFixed(1)}</priority>`);
  }

  const body = clean
    .map((url) => `  <${child}>\n    <loc>${escapeXml(url)}</loc>\n${extra.join("\n")}${extra.length ? "\n" : ""}  </${child}>`)
    .join("\n");

  const xml = `<?xml version="1.0" encoding="UTF-8"?>\n<${tag} xmlns="${ns}">\n${body}\n</${tag}>\n`;

  if (new TextEncoder().encode(xml).length > 50 * 1024 * 1024) {
    return fail("The generated sitemap would exceed the 50 MB uncompressed limit. Split it into several files.");
  }
  return ok(xml);
}
