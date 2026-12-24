import { describe, expect, it } from "vitest";
import {
  buildIntentIndex,
  formatPair,
  matchTools,
  normalizeToken,
  queryTerms,
  stripScaffold,
  type IntentTool,
} from "@/lib/tool-intent";

const TOOLS: IntentTool[] = [
  { id: "image-convert", title: "Image Convert", desc: "Convert PNG, JPG, WebP between formats.", keywords: ["png to jpg", "webp converter"] },
  { id: "image-compress", title: "Image Compress", desc: "Shrink photos without visible quality loss.", keywords: ["compress image", "reduce photo size"] },
  { id: "pdf-merge", title: "PDF Merge", desc: "Combine several PDF files into one document.", keywords: ["merge pdf", "join pdf"] },
  { id: "pdf-workbench", title: "PDF Workbench", desc: "Delete, rotate, reorder and extract pages.", keywords: ["delete pdf pages", "rotate pdf"] },
  { id: "video-compress", title: "Video Compress", desc: "Make an MP4 smaller.", keywords: ["compress video"] },
  { id: "mp4-subtitle-extractor", title: "MP4 Subtitle Extractor", desc: "Pull subtitle tracks out of a video.", keywords: ["extract subtitles"] },
  { id: "json-formatter", title: "JSON Formatter", desc: "Pretty-print and validate JSON.", keywords: ["json beautifier"] },
  { id: "qrcode", title: "QR Code Generator", desc: "Create a QR code for a link or text.", keywords: ["qr code"] },
  { id: "chinese-to-pinyin", title: "Chinese to Pinyin", desc: "Romanise Han characters.", keywords: ["pinyin"] },
  { id: "gif-to-animated-webp-converter", title: "GIF to Animated WebP", desc: "Convert a GIF into an animated WebP.", keywords: ["gif to webp"] },
];

const index = buildIntentIndex(TOOLS);
const top = (query: string, n = 3) => matchTools(query, index, n).map((hit) => hit.id);

describe("normalizeToken", () => {
  it("handles plurals and -ies", () => {
    expect(normalizeToken("images")).toBe("image");
    expect(normalizeToken("policies")).toBe("policy");
    expect(normalizeToken("classes")).toBe("class");
    expect(normalizeToken("compressed")).toBe("compressed");
  });
});

describe("queryTerms", () => {
  it("maps Chinese verbs and nouns onto site vocabulary", () => {
    expect(queryTerms("图片压缩")).toEqual(expect.arrayContaining(["image", "compress"]));
    expect(queryTerms("合并pdf")).toEqual(expect.arrayContaining(["merge", "pdf"]));
    // delete 在格式别名里归一到 remove（否则同义词会占两个词位，稀释覆盖度）
    expect(queryTerms("删除pdf页面")).toEqual(expect.arrayContaining(["remove", "pdf"]));
    expect(queryTerms("汉字转拼音")).toEqual(expect.arrayContaining(["chinese", "hanzi", "convert", "pinyin"]));
  });

  it("keeps Latin tokens and drops stopwords", () => {
    const terms = queryTerms("png to jpg converter");
    expect(terms).toContain("png");
    expect(terms).toContain("jpg");
    expect(terms).toContain("converter");
    expect(terms).not.toContain("to");
  });

  it("returns nothing for a query with no recognised terms", () => {
    expect(queryTerms("   ")).toEqual([]);
  });
});

describe("formatPair", () => {
  it("reads arrows, 'to' and Chinese 转", () => {
    expect(formatPair("png to jpg")).toEqual(["png", "jpg"]);
    expect(formatPair("mp4→gif")).toEqual(["mp4", "gif"]);
    expect(formatPair("mp4转gif")).toEqual(["mp4", "gif"]);
    expect(formatPair("compress an image")).toBeNull();
  });
});

describe("matchTools", () => {
  it("finds the right tool for Chinese intent", () => {
    expect(top("图片压缩")).toContain("image-compress");
    expect(top("合并pdf")).toContain("pdf-merge");
    expect(top("删除pdf页面")).toContain("pdf-workbench");
    expect(top("视频压缩")).toContain("video-compress");
    expect(top("提取字幕")).toContain("mp4-subtitle-extractor");
    expect(top("汉字转拼音")).toContain("chinese-to-pinyin");
    expect(top("二维码生成")).toContain("qrcode");
  });

  it("finds the right tool for English intent", () => {
    expect(top("png to jpg")).toContain("image-convert");
    expect(top("merge pdf files")).toContain("pdf-merge");
    expect(top("json beautifier")).toContain("json-formatter");
    expect(top("gif to webp")).toContain("gif-to-animated-webp-converter");
  });

  it("ranks exact slugs first", () => {
    expect(matchTools("pdf-merge", index)[0].id).toBe("pdf-merge");
  });

  it("returns an empty list for unrelated text and empty queries", () => {
    expect(matchTools("", index)).toEqual([]);
    expect(matchTools("zzzz qqqq", index)).toEqual([]);
  });

  it("respects the limit", () => {
    expect(matchTools("pdf", index, 1)).toHaveLength(1);
  });
});

describe("English colloquial queries", () => {
  // 这一组曾经全部失效：QUERY_SYNONYMS 的英文条目只对中文分词生效，
  // "smaller" / "shrink" / "make" 从来没被映射过，长句一条也命中不了。
  it("maps smaller / shrink onto compress", () => {
    expect(top("make image smaller")).toContain("image-compress");
    expect(top("shrink my photo")).toContain("image-compress");
  });

  it("maps make onto create so creation tools are reachable", () => {
    expect(queryTerms("make a qr code")).toEqual(expect.arrayContaining(["create", "qr", "code"]));
    expect(top("make a qr code")[0]).toBe("qrcode");
  });

  it("strips conversational scaffolding before matching", () => {
    expect(stripScaffold("How do I make my PDF smaller please?")).toBe("make my pdf smaller");
    expect(stripScaffold("i want to turn this heic into jpg")).not.toContain("want");
    expect(stripScaffold("what is the best way to merge pdfs")).toBe("merge pdfs");
    expect(top("how do i combine two pdfs")[0]).toBe("pdf-merge");
  });

  it("removes filler words from the term list", () => {
    expect(queryTerms("can you please help me merge my pdf")).not.toContain("please");
    expect(queryTerms("merge my pdf")).toContain("merge");
  });
});

describe("non-text signals", () => {
  // 「用户手里有什么 / 从哪进来 / 刚用过什么」是文本以外的三个维度。
  const candidate: IntentTool[] = [
    { id: "image-compress", title: "Image Compress", desc: "Shrink images.", kinds: ["Image"], category: "Image" },
    { id: "pdf-compress", title: "PDF Compress", desc: "Compress PDF files.", kinds: ["PDF"], category: "PDF" },
    { id: "pdf-merge", title: "PDF Merge", desc: "Combine PDF files.", kinds: ["PDF"], category: "PDF" },
  ];
  const idx = buildIntentIndex(candidate);

  it("puts tools that accept the held file first", () => {
    expect(matchTools("compress", idx, 3, { kinds: ["PDF"] })[0].id).toBe("pdf-compress");
    expect(matchTools("compress", idx, 3, { kinds: ["Image"] })[0].id).toBe("image-compress");
  });

  it("demotes tools that cannot take the held file", () => {
    const ranked = matchTools("compress", idx, 3, { kinds: ["PDF"] }).map((hit) => hit.id);
    expect(ranked.indexOf("image-compress")).toBeGreaterThan(ranked.indexOf("pdf-compress"));
  });

  it("uses category and recent history as tie-breakers", () => {
    // "merge" 只命中 pdf-merge；换一个两把工具打平的查询看加成是否生效。
    const plain = matchTools("pdf", idx, 3).map((hit) => hit.id);
    const boosted = matchTools("pdf", idx, 3, { category: "PDF", recent: ["pdf-compress"] }).map(
      (hit) => hit.id,
    );
    expect(plain).toContain("pdf-compress");
    expect(boosted[0]).toBe("pdf-compress");
  });

  it("never invents hits for tools that share no text with the query", () => {
    expect(matchTools("zzzznothing", idx, 3, { kinds: ["PDF"], category: "PDF" })).toHaveLength(0);
  });
});
