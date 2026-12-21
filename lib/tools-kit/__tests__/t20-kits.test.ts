import { describe, expect, it } from "vitest";
import { load, memoryKeys, remove, save, storageAvailable } from "../local-store";
import { extractSitemapUrls, parseOpml, parseSaml, serializeOpml, validateFeed } from "../xml-tools";
import { flashcardsFromText, progressBar } from "../text-visual";

describe("local store", () => {
  it("never throws when localStorage is unavailable", () => {
    expect(typeof storageAvailable()).toBe("boolean");
    expect(typeof save("__t20_test__", "value")).toBe("boolean");
    expect(load("__t20_test__", "fallback")).toBe("value");
    remove("__t20_test__");
    expect(load("__t20_test__", "fallback")).toBe("fallback");
    expect(memoryKeys()).not.toContain("__t20_test__");
  });
});

describe("OPML round trip", () => {
  it("parses folders and feeds and rebuilds them", () => {
    const xml = '<?xml version="1.0"?><opml version="1.0"><head><title>x</title></head><body><outline text="News"><outline text="Example" type="rss" xmlUrl="https://example.com/feed"/></outline></body></opml>';
    const parsed = parseOpml(xml);
    expect(parsed.ok).toBe(true);
    if (!parsed.ok) return;
    expect(parsed.value[0].text).toBe("News");
    expect(parsed.value[0].children?.[0].xmlUrl).toBe("https://example.com/feed");
    expect(serializeOpml(parsed.value)).toContain("<opml version=\"1.0\">");
  });
});

describe("SAML viewer", () => {
  it("decodes Base64 response fields without verifying signatures", () => {
    const xml = '<samlp:Response xmlns:samlp="urn:oasis:names:tc:SAML:2.0:protocol" xmlns:saml="urn:oasis:names:tc:SAML:2.0:assertion"><saml:Issuer>https://idp.example</saml:Issuer><samlp:Status><samlp:StatusCode Value="urn:oasis:names:tc:SAML:2.0:status:Success"/></samlp:Status></samlp:Response>';
    const outcome = parseSaml(Buffer.from(xml).toString("base64"));
    expect(outcome.ok).toBe(true);
    if (outcome.ok) {
      expect(outcome.value.issuer).toBe("https://idp.example");
      expect(outcome.value.status).toContain("Success");
    }
  });
});

describe("sitemap compare primitives", () => {
  it("extracts URLs from a urlset", () => {
    const outcome = extractSitemapUrls('<?xml version="1.0"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"><url><loc>https://a.example/</loc></url><url><loc>https://b.example/</loc></url></urlset>');
    expect(outcome.ok).toBe(true);
    if (outcome.ok) expect(outcome.value).toEqual(["https://a.example/", "https://b.example/"]);
  });
});

describe("feed validation", () => {
  it("reports a missing price", () => {
    const feed = "id,title,description,link,image_link,price,availability,brand\n1,A,desc,https://a.example,https://a.example/i.png,,in stock,Acme";
    const outcome = validateFeed(feed);
    expect(outcome.ok).toBe(true);
    if (outcome.ok) expect(outcome.value.some((issue) => issue.field === "price")).toBe(true);
  });
});

describe("flashcards and progress", () => {
  it("parses cards and computes progress", () => {
    expect(flashcardsFromText("a: b\nc — d").ok).toBe(true);
    expect(progressBar(0, 0).percent).toBe(0);
  });
});
