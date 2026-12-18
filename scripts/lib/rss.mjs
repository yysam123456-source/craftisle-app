/**
 * Tiny RSS/XML helpers shared by the data sync scripts.
 * No dependencies — enough for well-formed RSS 2.0 feeds (title/link/pubDate/category).
 */

/** Decode XML/HTML entities (named + numeric) and unwrap CDATA. */
export function decodeEntities(s) {
  return String(s)
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, "$1")
    .replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(Number(n)))
    .replace(/&#x([0-9a-f]+);/gi, (_, n) => String.fromCodePoint(parseInt(n, 16)))
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&apos;|&#39;/g, "'")
    .replace(/&nbsp;/g, " ");
}

/** Strip tags + collapse whitespace into a single-line plain-text value. */
export function stripTags(s) {
  return decodeEntities(s).replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim();
}

/** First `<tag>…</tag>` content inside a block, or null. */
export function extractTag(block, tag) {
  const m = block.match(new RegExp(`<${tag}[^>]*>([\\s\\S]*?)<\\/${tag}>`, "i"));
  return m ? m[1] : null;
}

/**
 * Minimal RSS item parser.
 * @returns {Array<{title: string, link: string, publishedAt: string|null, category: string}>}
 *          publishedAt is YYYY-MM-DD in UTC (null when the pubDate is missing/unparseable).
 */
export function parseRssItems(xml) {
  const out = [];
  for (const m of String(xml).matchAll(/<item[\s>][\s\S]*?<\/item>/gi)) {
    const block = m[0];
    const title = stripTags(extractTag(block, "title") ?? "");
    const link = stripTags(extractTag(block, "link") ?? "");
    const pubRaw = stripTags(extractTag(block, "pubDate") ?? "");
    const category = stripTags(extractTag(block, "category") ?? "");
    if (!title || !link) continue;
    const d = new Date(pubRaw);
    const publishedAt = Number.isNaN(d.getTime()) ? null : d.toISOString().slice(0, 10);
    out.push({ title, link, publishedAt, category });
  }
  return out;
}
