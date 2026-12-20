/**
 * UTM campaign URL builder.
 *
 * Rules that matter in practice:
 *  - Existing `utm_*` parameters are replaced, never duplicated. Duplicate
 *    utm_source is the single most common reason a campaign report is wrong.
 *  - Every other query parameter is preserved in its original order.
 *  - Relative paths are accepted ("/pricing") and returned as paths.
 *  - Spaces are encoded as %20 (not "+"), because some analytics tools do not
 *    decode "+" the way forms do.
 */

import { fail, ok, type ToolOutcome } from "./types";

export interface UtmParams {
  source: string;
  medium: string;
  campaign: string;
  term: string;
  content: string;
}

export interface UtmOptions {
  /** Percent-encode the values (recommended). */
  encode?: boolean;
  /** Append 1..N to utm_content for each URL in bulk mode. */
  indexContent?: boolean;
}

const UTM_KEYS: (keyof UtmParams)[] = ["source", "medium", "campaign", "term", "content"];

/** Placeholder origin used to parse relative inputs without a real host. */
const PLACEHOLDER_ORIGIN = "https://craftisle-placeholder.invalid";

interface ParsedBase {
  /** `https://example.com` when the input was absolute, otherwise "". */
  origin: string;
  pathname: string;
  hash: string;
  params: [string, string][];
}

function parseBase(raw: string): ParsedBase | null {
  const text = raw.trim();
  if (!text) return null;
  const isAbsolute = /^[a-z][a-z0-9+.-]*:\/\//i.test(text);
  let url: URL;
  try {
    url = new URL(isAbsolute ? text : `${PLACEHOLDER_ORIGIN}${text.startsWith("/") ? "" : "/"}${text}`);
  } catch {
    return null;
  }
  const params: [string, string][] = [];
  url.searchParams.forEach((value, key) => {
    params.push([key, value]);
  });
  return {
    origin: isAbsolute ? url.origin : "",
    pathname: url.pathname,
    hash: url.hash,
    params,
  };
}

/** `encodeURIComponent` already writes spaces as %20 (not the form-style "+"). */
function encodeValue(value: string, encode: boolean): string {
  return encode ? encodeURIComponent(value) : value;
}

/** Build the query string from preserved params plus the UTM block. */
function buildQuery(
  preserved: [string, string][],
  utm: [string, string][],
  encode: boolean
): string {
  return [...preserved, ...utm]
    .map(([key, value]) => `${encodeValue(key, encode)}=${encodeValue(value, encode)}`)
    .join("&");
}

export interface BuildResult {
  urls: string[];
  warnings: string[];
  /** Lines that could not be parsed as a URL or path. */
  skipped: string[];
}

/**
 * Build one UTM URL per input line.
 *
 * @param input one base URL or path per line
 */
export function buildUtmUrls(
  input: string,
  params: UtmParams,
  options: UtmOptions = {}
): ToolOutcome<BuildResult> {
  const lines = (input || "")
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean);

  if (lines.length === 0) {
    return fail("Paste at least one URL or path (one per line) to tag.");
  }

  const encode = options.encode !== false;
  const warnings: string[] = [];
  const skipped: string[] = [];
  const urls: string[] = [];

  if (!params.source.trim() || !params.medium.trim() || !params.campaign.trim()) {
    warnings.push(
      "utm_source, utm_medium and utm_campaign are the three parameters analytics tools group by — at least one of them is empty."
    );
  }

  lines.forEach((line, index) => {
    const base = parseBase(line);
    if (!base) {
      skipped.push(line);
      return;
    }

    // Drop existing utm_* so we never emit duplicates.
    const preserved = base.params.filter(([key]) => !UTM_KEYS.some((utm) => `utm_${utm}` === key));

    const utm: [string, string][] = [];
    for (const key of UTM_KEYS) {
      let value = (params[key] || "").trim();
      if (key === "content" && options.indexContent && value) {
        value = `${value}-${index + 1}`;
      }
      if (!value) continue;
      utm.push([`utm_${key}`, value]);
    }

    if (utm.length === 0) {
      warnings.push(`"${line}" has no UTM parameters filled in, so it was returned unchanged.`);
    }

    const query = buildQuery(preserved, utm, encode);
    const search = query ? `?${query}` : "";
    urls.push(`${base.origin}${base.pathname}${search}${base.hash}`);
  });

  if (urls.length === 0) {
    return fail("None of the lines could be read as a URL or path. Example: https://example.com/pricing");
  }

  return ok({ urls, warnings, skipped });
}

/** Parse a pasted UTM URL back into its parameters (handy sanity check). */
export function readUtmParams(url: string): { params: Partial<UtmParams>; other: [string, string][] } | null {
  const base = parseBase(url);
  if (!base) return null;
  const params: Partial<UtmParams> = {};
  const other: [string, string][] = [];
  for (const [key, value] of base.params) {
    if (key === "utm_source") params.source = value;
    else if (key === "utm_medium") params.medium = value;
    else if (key === "utm_campaign") params.campaign = value;
    else if (key === "utm_term") params.term = value;
    else if (key === "utm_content") params.content = value;
    else other.push([key, value]);
  }
  return { params, other };
}

/** Render the result as CSV (`url,utm_source,utm_medium,utm_campaign,utm_term,utm_content`). */
export function urlsToCsv(urls: string[], params: UtmParams): string {
  const escape = (value: string) => (/[",\n]/.test(value) ? `"${value.replace(/"/g, '""')}"` : value);
  const rows = urls.map((url) => {
    const parsed = readUtmParams(url);
    const p = parsed?.params ?? {};
    return [
      url,
      p.source ?? params.source ?? "",
      p.medium ?? params.medium ?? "",
      p.campaign ?? params.campaign ?? "",
      p.term ?? params.term ?? "",
      p.content ?? params.content ?? "",
    ]
      .map(escape)
      .join(",");
  });
  return ["url,utm_source,utm_medium,utm_campaign,utm_term,utm_content", ...rows].join("\n");
}
