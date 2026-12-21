import { describe, expect, it } from "vitest";

import {
  ascii85Decode,
  ascii85Encode,
  base16Decode,
  base16Encode,
  basicAuthHeader,
  binaryToText,
  parseBasicAuth,
  textToBinary,
} from "../encoding";
import { buildRobots, buildSitemap, cleanTracking, parseUrlList } from "../url-kit";
import {
  extractHreflang,
  extractSitemapUrls,
  FEED_RULES,
  isPlausibleBcp47,
  parseOpml,
  parseSaml,
  parseXmlSafe,
  serializeOpml,
  validateFeed,
} from "../xml-tools";

const ok = <T,>(r: { ok: true; value: T } | { ok: false; issues: { message: string }[] }): T => {
  if (!r.ok) throw new Error(r.issues[0].message);
  return r.value;
};

describe("encoding: base16", () => {
  it("round-trips UTF-8 text", () => {
    const bytes = new TextEncoder().encode("Hello 世界");
    const hex = base16Encode(bytes);
    expect(hex).toBe(Array.from(bytes).map((b) => b.toString(16).padStart(2, "0")).join(""));
    expect(Array.from(ok(base16Decode(hex)))).toEqual(Array.from(bytes));
  });

  it("tolerates whitespace, colons and 0x but refuses odd lengths", () => {
    expect(Array.from(ok(base16Decode("0x48 65:6c 6c 6f")))).toEqual([72, 101, 108, 108, 111]);
    expect(base16Decode("abc").ok).toBe(false);
    expect(base16Decode("zz").ok).toBe(false);
    expect(base16Decode("").ok).toBe(false);
  });
});

describe("encoding: Ascii85", () => {
  it("matches the Python-verified Adobe vector", () => {
    // Note: the architecture doc quotes <~87cURD]i,"Ebo73~> for "Hello, world!";
    // that string actually decodes to "Hello Worlc\xcf". Python's
    // base64.a85encode(b"Hello, world!", adobe=True) gives the vector below.
    const bytes = new TextEncoder().encode("Hello, world!");
    expect(ascii85Encode(bytes)).toBe("<~87cURD_*#TDfTZ)+T~>");
    expect(new TextDecoder().decode(ok(ascii85Decode('<~87cURD_*#TDfTZ)+T~>')))).toBe("Hello, world!");
  });

  it("round-trips groups of every length and the z shortcut", () => {
    for (const text of ["", "A", "AB", "ABC", "ABCD", "ABCDE", "Hello, world!", "世界 🌍"]) {
      const bytes = new TextEncoder().encode(text);
      const encoded = ascii85Encode(bytes);
      expect(Array.from(ok(ascii85Decode(encoded)))).toEqual(Array.from(bytes));
    }
    expect(ascii85Encode(new Uint8Array([0, 0, 0, 0]))).toBe("<~z~>");
    expect(Array.from(ok(ascii85Decode("<~z~>")))).toEqual([0, 0, 0, 0]);
  });

  it("reports framing and alphabet errors", () => {
    expect(ascii85Decode("<~87cURD").ok).toBe(false);
    expect(ascii85Decode("§").ok).toBe(false);
    expect(ascii85Decode("a").ok).toBe(false); // one char in a partial group
    expect(ascii85Decode("").ok).toBe(false);
  });
});

describe("encoding: Basic auth and binary", () => {
  it("generates and parses a Basic header", () => {
    const header = basicAuthHeader("user", "pass");
    expect(header).toBe("Basic dXNlcjpwYXNz");
    const parsed = ok(parseBasicAuth(header));
    expect(parsed.username).toBe("user");
    expect(parsed.password).toBe("pass");
  });

  it("parses a bare base64 string and rejects bad input", () => {
    expect(ok(parseBasicAuth("dXNlcjpwYXNz")).username).toBe("user");
    expect(parseBasicAuth("!!!").ok).toBe(false);
    expect(parseBasicAuth("bm9jb2xvbg==").ok).toBe(false); // no colon
  });

  it("round-trips text through 8-bit groups", () => {
    expect(textToBinary("A")).toBe("01000001");
    expect(ok(binaryToText("01000001 01000010"))).toBe("AB");
    expect(binaryToText("0100000").ok).toBe(false);
  });
});

describe("url-kit", () => {
  it("parses a URL list and cleans tracking parameters", () => {
    expect(parseUrlList("a\nb\n\n c \n")).toEqual(["a", "b", "c"]);
    const result = ok(
      cleanTracking("https://example.com/p?utm_source=x&id=7&fbclid=abc&keep=1")
    );
    expect(result.url).toBe("https://example.com/p?id=7&keep=1");
    expect(result.removed.sort()).toEqual(["fbclid", "utm_source"]);
    expect(result.preserved).toBe(2);
  });

  it("keeps relative URLs relative", () => {
    expect(ok(cleanTracking("/p?utm_medium=email&x=1")).url).toBe("/p?x=1");
    expect(cleanTracking("").ok).toBe(false);
  });

  it("builds robots.txt with groups and sitemaps", () => {
    const out = buildRobots({
      groups: [
        { userAgents: ["*"], disallow: ["/admin", "/private"], crawlDelay: 2 },
        { userAgents: ["GPTBot"], disallow: ["/"] },
      ],
      sitemaps: ["https://example.com/sitemap.xml"],
    });
    expect(out).toContain("User-agent: *");
    expect(out).toContain("Crawl-delay: 2");
    expect(out).toContain("Disallow: /admin");
    expect(out).toContain("User-agent: GPTBot");
    expect(out).toContain("Sitemap: https://example.com/sitemap.xml");
  });

  it("builds a sitemap and escapes XML", () => {
    const xml = ok(buildSitemap(["https://x.test/?a=1&b=2"], { lastmod: "2026-12-20", priority: 0.8 }));
    expect(xml).toContain("<urlset xmlns=\"http://www.sitemaps.org/schemas/sitemap/0.9\">");
    expect(xml).toContain("a=1&amp;b=2");
    expect(xml).toContain("<lastmod>2026-12-20</lastmod>");
    expect(xml).toContain("<priority>0.8</priority>");

    const index = ok(buildSitemap(["https://x.test/s1.xml"], { index: true }));
    expect(index).toContain("<sitemapindex");
    expect(index).not.toContain("<changefreq>");
  });
});

describe("xml-tools: hreflang", () => {
  const html = `<html><head>
    <link rel="alternate" hreflang="en" href="https://x.test/en/" />
    <link rel="alternate" hreflang="de" href="https://x.test/de/" />
    <link rel="alternate" hreflang="x-default" href="https://x.test/" />
    <link rel="canonical" href="https://x.test/en/" />
  </head></html>`;

  it("extracts alternating links only", () => {
    const report = ok(extractHreflang(html));
    expect(report.entries).toHaveLength(3);
    expect(report.languages).toEqual(["en", "de", "x-default"]);
    expect(report.warnings).toHaveLength(0);
  });

  it("flags relative hrefs and malformed tags", () => {
    const report = ok(
      extractHreflang('<link rel="alternate" hreflang="fr" href="/fr/"><link rel="alternate" href="https://x/">')
    );
    expect(report.entries[0].self).toBe(false);
    expect(report.warnings.some((w) => w.includes("not an absolute URL"))).toBe(true);
    expect(report.warnings.some((w) => w.includes("no hreflang"))).toBe(true);
  });

  it("validates BCP47 structure only", () => {
    expect(isPlausibleBcp47("en")).toBe(true);
    expect(isPlausibleBcp47("zh-Hans-CN")).toBe(true);
    expect(isPlausibleBcp47("not a language tag")).toBe(false);
  });
});

describe("xml-tools: sitemap / OPML / SAML / feed", () => {
  it("extracts sitemap loc values", () => {
    const urls = ok(
      extractSitemapUrls('<?xml version="1.0"?><urlset><url><loc>https://x.test/a</loc></url><url><loc><![CDATA[https://x.test/b]]></loc></url></urlset>')
    );
    expect(urls).toEqual(["https://x.test/a", "https://x.test/b"]);
    expect(extractSitemapUrls("nothing").ok).toBe(false);
  });

  it("parses and re-serialises OPML", () => {
    const opml = `<?xml version="1.0"?><opml version="1.0"><head><title>x</title></head><body>
      <outline text="News" title="News"><outline text="A" type="rss" xmlUrl="https://x.test/a.xml" htmlUrl="https://x.test/"/></outline>
      <outline text="B" type="rss" xmlUrl="https://x.test/b.xml"/>
    </body></opml>`;
    const outlines = ok(parseOpml(opml));
    expect(outlines).toHaveLength(2);
    expect(outlines[0].children?.[0].xmlUrl).toBe("https://x.test/a.xml");
    const xml = serializeOpml(outlines);
    expect(xml).toContain('xmlUrl="https://x.test/a.xml"');
    expect(ok(parseOpml(xml))).toHaveLength(2);
  });

  it("decodes a SAML response without verifying anything", () => {
    const samlXml = `<samlp:Response xmlns:samlp="urn:oasis:names:tc:SAML:2.0:protocol" xmlns:saml="urn:oasis:names:tc:SAML:2.0:assertion">
      <saml:Issuer>https://idp.test</saml:Issuer>
      <samlp:Status><samlp:StatusCode Value="urn:oasis:names:tc:SAML:2.0:status:Success"/></samlp:Status>
      <saml:Assertion><saml:Conditions NotBefore="2026-01-01T00:00:00Z" NotOnOrAfter="2026-01-01T01:00:00Z">
        <saml:AudienceRestriction><saml:Audience>https://sp.test</saml:Audience></saml:AudienceRestriction>
      </saml:Conditions><saml:Subject><saml:SubjectConfirmation><saml:SubjectConfirmationData Recipient="https://sp.test/acs"/></saml:SubjectConfirmation></saml:Subject>
      <saml:AttributeStatement><saml:Attribute Name="email"><saml:AttributeValue>a@test</saml:AttributeValue></saml:Attribute></saml:AttributeStatement>
      </saml:Assertion></samlp:Response>`;
    const encoded = Buffer.from(samlXml, "utf-8").toString("base64");
    const info = ok(parseSaml(encoded));
    expect(info.issuer).toBe("https://idp.test");
    expect(info.status).toContain("Success");
    expect(info.audience).toBe("https://sp.test");
    expect(info.recipient).toBe("https://sp.test/acs");
    expect(info.attributes).toEqual([{ name: "email", value: "a@test" }]);
    expect(parseSaml("not-base64!!!").ok).toBe(false);
  });

  it("validates a product feed with static rules", () => {
    const csv = [
      "id,title,description,link,image_link,price,availability,brand",
      "1,Widget,A widget,https://x.test/1,https://x.test/1.jpg,12.34 USD,in stock,Acme",
      "2,,Another,not-a-url,https://x.test/2.jpg,12.34,bad,N/A",
    ].join("\n");
    const issues = ok(validateFeed(csv));
    expect(issues.some((i) => i.row === 2 && i.field === "title")).toBe(true);
    expect(issues.some((i) => i.field === "link")).toBe(true);
    expect(issues.some((i) => i.field === "price")).toBe(true);
    expect(issues.some((i) => i.field === "availability")).toBe(true);
    expect(FEED_RULES.asOf).toBe("2026-12-20");
  });

  it("parses XML safely", () => {
    expect(ok(parseXmlSafe("<a><b>x</b></a>")).a).toBeTruthy();
    expect(parseXmlSafe("<a>").ok).toBe(false);
  });
});
