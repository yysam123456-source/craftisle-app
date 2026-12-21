import { describe, expect, it } from "vitest";
import {
  fancyStyles,
  formatBibliography,
  formatChinese,
  IPA_SYMBOLS,
  kanaToRomaji,
  koreanRomanize,
  natoDecode,
  natoEncode,
  parseBibtex,
  parseCslJson,
  parseRis,
  romajiToKana,
  s2t,
  t2s,
  toPinyin,
} from "../text-i18n";
import { flashcardsFromText, kanaFlashcardSvg, progressBar, wordCloudLayout } from "../text-visual";

describe("Chinese text", () => {
  it("converts 汉 → 漢 and reverses it", () => {
    expect(s2t("汉").text).toBe("漢");
    expect(t2s("漢").text).toBe("汉");
  });

  it("reports uncovered Han characters honestly", () => {
    const result = s2t("汉𠀀");
    expect(result.changed).toBe(1);
    expect(result.uncovered).toBeGreaterThanOrEqual(1);
  });

  it("converts 汉 to hàn in three styles", () => {
    expect(toPinyin("汉", "marks").text).toBe("hàn");
    expect(toPinyin("汉", "numbers").text).toBe("han4");
    expect(toPinyin("汉", "plain").text).toBe("han");
  });

  it("covers the tail of the GB 2312 level-1 table (中 / 重 / 文)", () => {
    expect(toPinyin("中国", "plain").text).toBe("zhongguo");
    expect(toPinyin("重要").text).toBe("zhòngyào");
    expect(toPinyin("中文", "plain").text).toBe("zhongwen");
  });

  it("converts common tail characters 转换 / 专业 / 资金", () => {
    expect(s2t("转换").text).toBe("轉換");
    expect(s2t("专业").text).toBe("專業");
    expect(s2t("资金").text).toBe("資金");
  });

  it("adds spaces between Han and Latin text", () => {
    expect(formatChinese("使用CSS排版").text).toBe("使用 CSS 排版");
  });
});

describe("Japanese and Korean", () => {
  it("romanises こんにちは with the は=wa particle exception", () => {
    expect(kanaToRomaji("こんにちは").text).toBe("konnichiha");
  });

  it("round-trips simple hiragana", () => {
    expect(romajiToKana("kana").text).toBe("かな");
  });

  it("romanises 안녕하세요 with Revised Romanization", () => {
    expect(koreanRomanize("안녕하세요").text).toBe("annyeonghaseyo");
  });

  it("honours proper noun exceptions", () => {
    expect(koreanRomanize("서울").text).toBe("seoul");
  });
});

describe("NATO, fancy and IPA", () => {
  it("encodes and decodes ABC", () => {
    expect(natoEncode("ABC")).toBe("Alfa Bravo Charlie");
    expect(natoDecode("Alfa Bravo Charlie").ok).toBe(true);
  });

  it("creates multiple Unicode styles", () => {
    const styles = fancyStyles("Ab1");
    expect(styles.length).toBeGreaterThanOrEqual(8);
    expect(styles[0].text).not.toBe("Ab1");
    expect(styles.find((style) => style.name === "Bold")?.text).not.toContain("A");
  });

  it("exposes common IPA symbols", () => {
    expect(IPA_SYMBOLS.some((group) => group.symbols.includes("ʃ"))).toBe(true);
  });
});

describe("bibliographies", () => {
  it("parses BibTeX into APA text", () => {
    const parsed = parseBibtex('@article{key1, author = {Doe, Jane}, title = {A Test}, year = {2024}, journal = {Journal}, volume = {2}, pages = {1-9}}');
    expect(parsed.ok).toBe(true);
    if (!parsed.ok) return;
    const formatted = formatBibliography(parsed.value, "apa");
    expect(formatted.ok).toBe(true);
    if (formatted.ok) expect(formatted.value).toContain("Doe, Jane (2024). A Test.");
  });

  it("parses RIS and CSL JSON", () => {
    const ris = parseRis("TY  - JOUR\nAU  - Smith, John\nTI  - A Paper\nPY  - 2023\nER  -");
    expect(ris.ok).toBe(true);
    const csl = parseCslJson('[{"id":"x","type":"article-journal","title":"CSL Paper","author":[{"family":"Lee","given":"Ana"}],"issued":{"date-parts":[[2022]]}}]');
    expect(csl.ok).toBe(true);
    if (csl.ok) expect(csl.value[0].year).toBe("2022");
  });
});

describe("text visual helpers", () => {
  it("lays out words deterministically", () => {
    const words = [{ text: "alpha", count: 10 }, { text: "beta", count: 4 }];
    const first = wordCloudLayout(words);
    const second = wordCloudLayout(words);
    expect(first.ok && second.ok).toBe(true);
    if (first.ok && second.ok) {
      expect(first.value).toEqual(second.value);
      expect(first.value[0].size).toBeGreaterThan(first.value[1].size);
    }
  });

  it("builds printable kana SVG", () => {
    const svg = kanaFlashcardSvg(["Seion (clear sounds)"], true);
    expect(svg.ok).toBe(true);
    if (svg.ok) {
      expect(svg.value).toContain("<svg");
      expect(svg.value).toContain("xmlns=\"http://www.w3.org/2000/svg\"");
      expect(svg.value).toContain("あ");
    }
  });

  it("parses flashcards and renders progress", () => {
    const cards = flashcardsFromText("front: back\nquestion — answer");
    expect(cards.ok).toBe(true);
    if (cards.ok) expect(cards.value).toHaveLength(2);
    expect(progressBar(3, 4).percent).toBe(75);
  });
});
