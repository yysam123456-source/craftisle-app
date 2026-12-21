/**
 * XML/HTML helpers for the B4 web tools. Uses the `fast-xml-parser` package
 * already in the repo (no new dependency), with a static import shared by
 * several tool chunks.
 *
 * Nothing here fetches a URL: hreflang, sitemap, OPML and feed checks only read
 * the text the user pasted or selected. That limitation is repeated in every
 * page's FAQ.
 */

import { XMLParser } from "fast-xml-parser";
import { fail, ok, type ToolOutcome } from "./types";
import { base64ToBytes } from "./text-encoding";

const parser = new XMLParser({
  ignoreAttributes: false,
  attributeNamePrefix: "@_",
  parseTagValue: false,
  parseAttributeValue: false,
  trimValues: true,
  removeNSPrefix: true,
  processEntities: true,
});

/** Parse XML into a plain object, with a readable error. */
export function parseXmlSafe(text: string): ToolOutcome<Record<string, unknown>> {
  const source = (text || "").trim();
  if (!source) return fail("Paste some XML first.");

  // fast-xml-parser is tolerant of unclosed tags on purpose, which is great for
  // partial feeds but bad for a validator. Check tag balance first.
  const opens = [...source.matchAll(/<([A-Za-z_][\w:.-]*)(?:\s[^>]*?)?(\/?)>/g)].filter(
    (match) => match[2] !== "/" && !source.slice(Math.max(0, match.index - 1), match.index + 1).includes("<?")
  ).length;
  const closes = [...source.matchAll(/<\/([A-Za-z_][\w:.-]*)\s*>/g)].length;
  if (opens !== closes) {
    return fail(
      `Malformed XML: found ${opens} opening tag(s) but ${closes} closing tag(s). Check for an unclosed element.`
    );
  }

  try {
    const parsed = parser.parse(source) as Record<string, unknown>;
    if (!parsed || typeof parsed !== "object") return fail("That XML did not produce a usable document.");
    return ok(parsed);
  } catch (error) {
    return fail(error instanceof Error ? error.message : "The XML could not be parsed.");
  }
}

/** Safe object view of a parsed XML node. */
function obj(value: unknown): Record<string, unknown> {
  return value && typeof value === "object" ? (value as Record<string, unknown>) : {};
}

/** fast-xml-parser returns a scalar for a single child — normalise to an array. */
export function asArray<T>(value: T | T[] | undefined | null): T[] {
  if (value === undefined || value === null) return [];
  return Array.isArray(value) ? value : [value];
}

/** Text of an element that may be a string or an object with `#text`. */
export function nodeText(value: unknown): string {
  if (typeof value === "string") return value.trim();
  if (value && typeof value === "object" && "#text" in value) {
    return String((value as { "#text": unknown })["#text"] ?? "").trim();
  }
  return "";
}

// ---------------------------------------------------------------------------
// hreflang
// ---------------------------------------------------------------------------

export interface HreflangEntry {
  lang: string;
  href: string;
  source: "html" | "sitemap";
  self: boolean;
}

export interface HreflangReport {
  entries: HreflangEntry[];
  languages: string[];
  warnings: string[];
}

/** Lightweight BCP47 shape check (structure only, not the IANA registry). */
export function isPlausibleBcp47(lang: string): boolean {
  // `x-default` is not a language tag but is a valid hreflang value that means
  // "use this page for every other language".
  if (lang.toLowerCase() === "x-default") return true;
  return /^[a-zA-Z]{2,3}(?:-[a-zA-Z0-9]{2,8})*$/.test(lang);
}

/** Extract <link rel="alternate" hreflang href> from HTML or an XML sitemap. */
export function extractHreflang(text: string): ToolOutcome<HreflangReport> {
  const source = (text || "").trim();
  if (!source) return fail("Paste the HTML of a page, or an XML sitemap.");

  const entries: HreflangEntry[] = [];
  const warnings: string[] = [];
  const seen = new Set<string>();

  // Regex is intentional: HTML is not necessarily XML, and hreflang annotations
  // can appear both as HTML <link> and as <xhtml:link> inside a sitemap.
  const tagRe = /<link\b([^>]*?)\/?>/gi;
  const attrRe = /([A-Za-z_:][\w:.-]*)\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+))/g;
  let match: RegExpExecArray | null;

  while ((match = tagRe.exec(source)) !== null) {
    const attrs: Record<string, string> = {};
    let attrMatch: RegExpExecArray | null;
    attrRe.lastIndex = 0;
    while ((attrMatch = attrRe.exec(match[1])) !== null) {
      attrs[attrMatch[1].toLowerCase()] = (attrMatch[2] ?? attrMatch[3] ?? attrMatch[4] ?? "").trim();
    }
    const rel = (attrs.rel ?? "").toLowerCase();
    if (!rel.split(/\s+/).includes("alternate")) continue;

    const lang = attrs.hreflang ?? "";
    const href = attrs.href ?? "";
    if (!lang) {
      warnings.push("A rel=alternate link has no hreflang value and was skipped.");
      continue;
    }
    if (!href) {
      warnings.push(`The hreflang "${lang}" link has no href and was skipped.`);
      continue;
    }
    if (!isPlausibleBcp47(lang)) {
      warnings.push(`"${lang}" does not look like a BCP47 language tag (structure check only).`);
    }
    let absolute = true;
    try {
      new URL(href);
    } catch {
      absolute = false;
      warnings.push(`"${href}" is not an absolute URL — hreflang values should be absolute.`);
    }
    const key = `${lang}|${href}`;
    if (seen.has(key)) continue;
    seen.add(key);
    entries.push({ lang, href, source: href.includes("xml") ? "sitemap" : "html", self: absolute });
  }

  if (entries.length === 0) {
    return fail("No rel=alternate hreflang links were found in the text you pasted.");
  }

  return ok({
    entries,
    languages: [...new Set(entries.map((entry) => entry.lang))],
    warnings,
  });
}

// ---------------------------------------------------------------------------
// sitemap
// ---------------------------------------------------------------------------

/** Pull every <loc> value out of a sitemap (regex keeps this namespace-agnostic). */
export function extractSitemapUrls(text: string): ToolOutcome<string[]> {
  const source = (text || "").trim();
  if (!source) return fail("Paste a sitemap first.");
  const urls = [...source.matchAll(/<loc>\s*([\s\S]*?)\s*<\/loc>/gi)]
    .map((match) => match[1].replace(/<!\[CDATA\[|\]\]>/g, "").trim())
    .filter(Boolean);
  if (urls.length === 0) return fail("No <loc> elements were found — is this a sitemap?");
  return ok(urls);
}

// ---------------------------------------------------------------------------
// OPML
// ---------------------------------------------------------------------------

export interface OpmlOutline {
  text: string;
  title?: string;
  type?: string;
  xmlUrl?: string;
  htmlUrl?: string;
  children?: OpmlOutline[];
}

function outlineFromNode(value: unknown): OpmlOutline {
  const record = value as Record<string, unknown>;
  const children = asArray(record.outline).map(outlineFromNode);
  return {
    text: String(record["@_text"] ?? ""),
    title: record["@_title"] === undefined ? undefined : String(record["@_title"]),
    type: record["@_type"] === undefined ? undefined : String(record["@_type"]),
    xmlUrl: record["@_xmlUrl"] === undefined ? undefined : String(record["@_xmlUrl"]),
    htmlUrl: record["@_htmlUrl"] === undefined ? undefined : String(record["@_htmlUrl"]),
    ...(children.length ? { children } : {}),
  };
}

export function parseOpml(text: string): ToolOutcome<OpmlOutline[]> {
  const parsed = parseXmlSafe(text);
  if (!parsed.ok) return parsed;
  const root = parsed.value.opml as Record<string, unknown> | undefined;
  if (!root) return fail("No <opml> element was found.");
  const body = root.body as Record<string, unknown> | undefined;
  if (!body) return fail("The OPML file has no <body> element.");
  return ok(asArray(body.outline).map(outlineFromNode));
}

function escapeXml(value: string): string {
  return value.replace(/[&<>"']/g, (char) =>
    ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&apos;" })[char] as string
  );
}

function outlineToXml(outline: OpmlOutline): string {
  const attrs = [
    `text="${escapeXml(outline.text)}"`,
    outline.title ? `title="${escapeXml(outline.title)}"` : "",
    outline.type ? `type="${escapeXml(outline.type)}"` : "",
    outline.xmlUrl ? `xmlUrl="${escapeXml(outline.xmlUrl)}"` : "",
    outline.htmlUrl ? `htmlUrl="${escapeXml(outline.htmlUrl)}"` : "",
  ]
    .filter(Boolean)
    .join(" ");
  const children = outline.children?.map(outlineToXml).join("\n") ?? "";
  return children ? `<outline ${attrs}>\n${children}\n</outline>` : `<outline ${attrs}/>`;
}

/** Serialise OPML 1.0. Unknown extension nodes are intentionally not preserved. */
export function serializeOpml(outlines: OpmlOutline[]): string {
  const body = outlines.map(outlineToXml).join("\n");
  return `<?xml version="1.0" encoding="UTF-8"?>\n<opml version="1.0">\n<head>\n  <title>Craftisle OPML</title>\n</head>\n<body>\n${body}\n</body>\n</opml>\n`;
}

// ---------------------------------------------------------------------------
// SAML
// ---------------------------------------------------------------------------

export interface SamlInfo {
  status: string;
  issuer: string;
  audience: string;
  recipient: string;
  notBefore: string;
  notOnOrAfter: string;
  attributes: { name: string; value: string }[];
}

/** Decode a Base64 SAML response and list its fields. NEVER verifies the signature. */
export function parseSaml(text: string): ToolOutcome<SamlInfo> {
  const raw = (text || "").trim();
  if (!raw) return fail("Paste a Base64 SAML response or the XML itself.");

  let xml = raw;
  if (!raw.startsWith("<")) {
    const decoded = base64ToBytes(raw);
    if (!decoded.ok) return decoded;
    xml = new TextDecoder("utf-8", { fatal: false }).decode(decoded.value);
  }

  const parsed = parseXmlSafe(xml);
  if (!parsed.ok) return parsed;
  const response = (parsed.value.Response ?? parsed.value.response) as Record<string, unknown> | undefined;
  if (!response) return fail("No <Response> element was found in the decoded XML.");

  const statusRecord = obj(obj(response.Status).StatusCode);
  const status = String(statusRecord["@_Value"] ?? "");
  const assertion = (response.Assertion ?? response.EncryptedAssertion) as Record<string, unknown> | undefined;
  const conditions = assertion?.Conditions as Record<string, unknown> | undefined;
  const audience =
    nodeText(obj(obj(conditions).AudienceRestriction).Audience) ||
    nodeText(obj(obj(assertion).AudienceRestriction).Audience);

  const subject = assertion?.Subject as Record<string, unknown> | undefined;
  const confirmation = subject?.SubjectConfirmation as Record<string, unknown> | undefined;
  const confirmationData = confirmation?.SubjectConfirmationData as Record<string, unknown> | undefined;

  const attributeNodes = asArray(obj(assertion?.AttributeStatement).Attribute as unknown[]);
  const attributes = attributeNodes.map((node) => {
    const record = node as Record<string, unknown>;
    return {
      name: String(record["@_Name"] ?? ""),
      value: nodeText(record.AttributeValue) || nodeText(record["#text"]),
    };
  });

  return ok({
    status: String(status),
    issuer: nodeText(response.Issuer),
    audience,
    recipient: String(confirmationData?.["@_Recipient"] ?? ""),
    notBefore: String(conditions?.["@_NotBefore"] ?? ""),
    notOnOrAfter: String(conditions?.["@_NotOnOrAfter"] ?? ""),
    attributes,
  });
}

// ---------------------------------------------------------------------------
// Shopping feed
// ---------------------------------------------------------------------------

/** Static field rules snapshot, 2026-12-20. Not a Merchant Center call. */
export const FEED_RULES = {
  asOf: "2026-12-20",
  required: ["id", "title", "description", "link", "image_link", "price", "availability", "brand"],
  availability: ["in stock", "out of stock", "preorder", "backorder"],
} as const;

export interface FeedIssue {
  row: number;
  field: string;
  message: string;
}

/** Validate a product feed from XML or CSV/TSV text. Static checks only. */
export function validateFeed(text: string): ToolOutcome<FeedIssue[]> {
  const source = (text || "").trim();
  if (!source) return fail("Paste an XML, CSV or TSV product feed first.");

  const rows: Record<string, string>[] = [];

  if (source.startsWith("<")) {
    const parsed = parseXmlSafe(source);
    if (!parsed.ok) return parsed;
    const root = (parsed.value.rss ?? parsed.value.feed ?? parsed.value) as Record<string, unknown>;
    const items = asArray((root.channel as Record<string, unknown>)?.item ?? root.item ?? root.entry);
    items.forEach((item) => {
      const record = item as Record<string, unknown>;
      const row: Record<string, string> = {};
      for (const [key, value] of Object.entries(record)) {
        if (key.startsWith("@_")) continue;
        row[key] = nodeText(value);
      }
      rows.push(row);
    });
  } else {
    const delimiter = source.includes("\t") ? "\t" : ",";
    const lines = source.split(/\r?\n/).filter((line) => line.trim());
    if (lines.length < 2) return fail("The feed needs a header row and at least one product row.");
    const headers = lines[0].split(delimiter).map((header) => header.trim());
    for (const line of lines.slice(1)) {
      const cells = line.split(delimiter);
      const row: Record<string, string> = {};
      headers.forEach((header, index) => {
        row[header] = (cells[index] ?? "").trim();
      });
      rows.push(row);
    }
  }

  if (rows.length === 0) return fail("No products were found in this feed.");

  const issues: FeedIssue[] = [];
  rows.forEach((row, index) => {
    const rowNumber = index + 1;
    for (const field of FEED_RULES.required) {
      if (!row[field]) {
        issues.push({ row: rowNumber, field, message: `Missing required field "${field}".` });
      }
    }
    if (row.price && !/^\d+(?:\.\d{1,2})?\s+[A-Z]{3}$/.test(row.price)) {
      issues.push({
        row: rowNumber,
        field: "price",
        message: `Price "${row.price}" should look like "12.34 USD" (number + ISO currency).`,
      });
    }
    if (row.availability && !FEED_RULES.availability.includes(row.availability.toLowerCase() as never)) {
      issues.push({
        row: rowNumber,
        field: "availability",
        message: `Availability "${row.availability}" is not one of: ${FEED_RULES.availability.join(", ")}.`,
      });
    }
    for (const field of ["link", "image_link"]) {
      if (row[field]) {
        try {
          new URL(row[field]);
        } catch {
          issues.push({ row: rowNumber, field, message: `"${row[field]}" is not an absolute URL.` });
        }
      }
    }
  });

  return ok(issues);
}
