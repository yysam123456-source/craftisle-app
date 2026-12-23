import { describe, expect, it } from "vitest";
import { buildIntentIndex, formatPair, matchTools, normalizeToken, queryTerms, type IntentTool } from "@/lib/tool-intent";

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
    expect(queryTerms("删除pdf页面")).toEqual(expect.arrayContaining(["delete", "pdf"]));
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
