/**
 * Intent matching — 把「用户说的话」映射到工具，而不是把「工具的标题」拿去比字符串。
 *
 * 为什么需要这一层：/tools 的搜索原本是 title/desc/slug 的 includes()。英文短语还能撞上，
 * 中文几乎全落空（"压缩图片"、"解压"、"转成pdf" 一个都搜不到），而站点有 594 个工具，
 * 靠 12 个分类翻是不现实的。这一层做三件事：
 *
 *   1. 归一化：中英同义词、动词/名词形态（compress / compressed / compression）统一到概念；
 *   2. 结构化解析：从 "png to jpg" / "mp4转gif" 里抽出 (from, to) 两个格式，走格式对；
 *   3. 打分：slug > 标题 > 关键词 > 描述，全词命中加权，返回排序结果。
 *
 * 纯函数，不碰 DOM —— 客户端搜索与 node 审计脚本共用同一份实现（scripts/audit-intent-coverage.mjs），
 * 避免「页面上搜得到、审计里搜不到」这种两套逻辑漂移。
 */

export interface IntentTool {
  id: string;
  title: string;
  desc: string;
  /** Optional: extra keywords from toolMeta.seoKeywords. */
  keywords?: string[];
  category?: string;
}

export interface IntentHit {
  id: string;
  score: number;
  /** Which part of the record matched, for debugging and for the audit report. */
  reason: string;
}

/**
 * 查询侧同义词：中文/别称 → 站点实际使用的英文概念词。
 * 左边是用户会打的词，右边是 slug/标题里真实存在的词（多个候选按顺序尝试）。
 */
export const QUERY_SYNONYMS: Record<string, string[]> = {
  // 动作
  转换: ["convert", "converter"],
  转: ["convert", "to"],
  转成: ["convert", "to"],
  变成: ["convert"],
  压缩: ["compress", "compressor", "shrink"],
  压小: ["compress", "shrink"],
  变小: ["compress", "resize", "shrink"],
  减小: ["compress", "reduce"],
  瘦身: ["compress", "optimize", "shrink"],
  优化: ["optimize", "compress"],
  解压: ["zip", "extract", "unzip"],
  打包: ["zip", "archive"],
  合并: ["merge", "join", "combine"],
  拼接: ["merge", "join"],
  拆分: ["split", "divide"],
  分割: ["split"],
  裁剪: ["crop", "trim"],
  剪切: ["crop", "cut", "trim"],
  剪: ["trim", "cut"],
  旋转: ["rotate"],
  翻转: ["flip"],
  删除: ["delete", "remove"],
  去掉: ["remove", "strip"],
  调整: ["resize", "adjust"],
  缩放: ["resize", "scale"],
  尺寸: ["resize", "size", "dimension"],
  大小: ["size", "resize"],
  放大: ["upscale", "resize"],
  美化: ["beautify", "format", "pretty"],
  格式化: ["format", "formatter", "beautify"],
  校验: ["validate", "validator", "check"],
  验证: ["validate", "verify"],
  比较: ["compare", "comparison", "diff"],
  对比: ["compare", "diff"],
  差异: ["diff", "difference"],
  生成: ["generate", "generator", "maker"],
  制作: ["make", "maker", "generate"],
  识别: ["recognize", "detect", "extract"],
  提取: ["extract"],
  计算: ["calculate", "calculator"],
  统计: ["count", "statistic", "stats"],
  加密: ["encrypt", "encryption", "aes"],
  解密: ["decrypt"],
  哈希: ["hash"],
  摘要: ["hash", "digest"],
  去重: ["dedupe", "duplicate", "unique"],
  排序: ["sort"],
  随机: ["random"],
  预览: ["preview", "viewer", "view"],
  查看: ["viewer", "view", "inspect"],
  编辑: ["editor", "edit"],
  清理: ["clean", "cleaner", "strip"],
  修复: ["fix", "repair"],
  测试: ["test", "tester"],
  测量: ["measure", "test"],
  转换器: ["converter"],
  计算器: ["calculator"],

  // 对象 / 格式
  图片: ["image", "photo", "picture"],
  图像: ["image"],
  照片: ["photo", "image"],
  相片: ["photo"],
  截图: ["screenshot"],
  视频: ["video", "mp4"],
  影片: ["video"],
  音频: ["audio", "sound"],
  声音: ["audio", "sound"],
  音乐: ["music", "audio"],
  字幕: ["subtitle", "srt", "vtt", "ass"],
  文字: ["text"],
  文本: ["text"],
  字符串: ["string", "text"],
  文档: ["document", "doc", "pdf"],
  文件: ["file"],
  表格: ["table", "csv", "excel", "sheet"],
  电子表格: ["spreadsheet", "excel", "xlsx", "csv"],
  颜色: ["color", "colour"],
  调色: ["color", "lut", "grade"],
  二维码: ["qr", "qrcode"],
  条形码: ["barcode"],
  条码: ["barcode"],
  字体: ["font", "ttf", "otf", "woff"],
  图标: ["icon", "favicon"],
  水印: ["watermark"],
  密码: ["password", "passphrase"],
  密钥: ["key", "secret"],
  身份证: ["id", "identity"],
  护照: ["passport"],
  页面: ["page"],
  页: ["page"],
  页码: ["page", "number"],
  头像: ["avatar", "profile"],
  简历: ["resume", "cv"],
  发票: ["invoice"],
  工资: ["salary", "pay"],
  薪水: ["salary", "pay"],
  贷款: ["loan", "mortgage"],
  房贷: ["mortgage", "loan"],
  利息: ["interest"],
  税: ["tax", "vat"],
  汇率: ["currency", "exchange"],
  货币: ["currency"],
  单位: ["unit"],
  时区: ["timezone", "time zone"],
  时间戳: ["timestamp", "epoch", "unix"],
  日期: ["date"],
  时间: ["time"],
  倒计时: ["countdown", "timer"],
  秒表: ["stopwatch", "timer"],
  番茄钟: ["pomodoro", "timer"],
  正则: ["regex", "regexp"],
  表达式: ["expression", "regex", "cron"],
  代码: ["code", "dev"],
  脚本: ["script", "code"],
  颜色值: ["color", "hex"],
  像素: ["pixel"],
  分辨率: ["resolution", "dpi", "ppi"],
  打印: ["print", "pdf"],
  扫描: ["scan", "scan"],
  手写: ["handwriting"],
  笔记: ["note", "notebook", "ipynb"],
  字幕文件: ["subtitle", "srt"],
  电子书: ["epub", "ebook"],
  压缩包: ["zip", "archive", "7z", "rar"],
  安装包: ["apk", "aab", "msi", "dmg"],
  安卓: ["android", "apk"],
  苹果: ["ios", "apple", "heic"],
  拼音: ["pinyin"],
  汉字: ["chinese", "hanzi"],
  中文: ["chinese"],
  英文: ["english"],
  翻译: ["translate", "translation"],
  繁体: ["traditional", "chinese"],
  简体: ["simplified", "chinese"],
  表情: ["emoji"],
  颜色转换: ["color", "convert"],
  面积: ["area"],
  长度: ["length"],
  重量: ["weight"],
  温度: ["temperature"],
  速度: ["speed"],
  脱敏: ["censor", "redact", "mask"],
  打码: ["censor", "pixelate", "mask"],
  遮盖: ["censor", "redact", "mask"],
  手机号: ["phone", "mobile"],
  银行卡: ["card", "bank"],
  隐藏: ["redact", "hide", "mask"],
};

/** 查询里的虚词：不参与打分（"png to jpg" 的 to）。 */
const STOPWORDS = new Set(["to", "the", "a", "an", "of", "for", "my", "in", "on", "with", "and", "or", "from", "into"]);

/** 词形归一：只做能明显减少误判的后缀，不做完整词干化。 */
export function normalizeToken(word: string): string {
  const w = word.toLowerCase();
  if (w.length <= 3) return w;
  if (w.endsWith("ies")) return `${w.slice(0, -3)}y`;
  if (w.endsWith("sses")) return w.slice(0, -2);
  if (/(?:ch|sh|x|z)es$/.test(w)) return w.slice(0, -2);
  if (w.endsWith("s") && !w.endsWith("ss")) return w.slice(0, -1);
  return w;
}

const CJK = /[\u4e00-\u9fff]/;

/**
 * 把查询拆成概念词：ASCII 词按空白/标点切；中文按同义词表做最长匹配，
 * 匹配不到的中文串整段保留（用于无词典时的降级匹配）。
 */
export function queryTerms(query: string): string[] {
  const lower = query.toLowerCase().trim();
  const terms: string[] = [];
  let buffer = "";
  let i = 0;

  const flushLatin = () => {
    if (!buffer) return;
    for (const part of buffer.split(/[^a-z0-9+#.]+/)) {
      const token = normalizeToken(part.trim());
      if (token.length >= 1) terms.push(token);
    }
    buffer = "";
  };

  while (i < lower.length) {
    const char = lower[i];
    if (!CJK.test(char)) {
      buffer += char;
      i += 1;
      continue;
    }
    flushLatin();
    // 中文：从当前位置贪心匹配最长的同义词键
    let matched = false;
    for (let len = Math.min(6, lower.length - i); len >= 2; len -= 1) {
      const slice = lower.slice(i, i + len);
      const mapped = QUERY_SYNONYMS[slice];
      if (mapped) {
        terms.push(...mapped.map(normalizeToken));
        i += len;
        matched = true;
        break;
      }
    }
    if (!matched) {
      // 单字也查一次（"剪"、"税" 这类）
      const single = QUERY_SYNONYMS[char];
      if (single) {
        terms.push(...single.map(normalizeToken));
        i += 1;
        continue;
      }
      // 词典外的中文：整段跳过，避免把汉字当 token 去比英文
      i += 1;
    }
  }
  flushLatin();
  return [...new Set(terms.filter((term) => term && !STOPWORDS.has(term)))];
}

/** 从 "png to jpg" / "mp4转gif" / "image-convert" 里抽出格式对。 */
export function formatPair(text: string): [string, string] | null {
  const cleaned = text.toLowerCase();
  const latinPair = /([a-z0-9]{2,10})\s*(?:to|2|->|→|转成|转|to)\s*([a-z0-9]{2,10})/.exec(cleaned);
  if (latinPair) return [latinPair[1], latinPair[2]];
  return null;
}

interface IndexedTool {
  id: string;
  slugTokens: string[];
  titleTokens: string[];
  keywordTokens: string[];
  descTokens: string[];
  pair: [string, string] | null;
}

export type IntentIndex = IndexedTool[];

function tokens(text: string): string[] {
  return text
    .toLowerCase()
    .split(/[^a-z0-9+#.]+/)
    .map(normalizeToken)
    .filter((token) => token.length > 1);
}

/**
 * 动作词表 —— 用户真正想「做」的那一步。
 *
 * 这些词通常只在目标工具的 slug/title 里出现一次，却是区分工具的关键；
 * 对象词（image、pdf、id）会同时命中几十个工具。加权后排序更接近人的直觉。
 */
const ACTIONS = new Set([
  "convert",
  "compress",
  "resize",
  "crop",
  "rotate",
  "flip",
  "merge",
  "split",
  "extract",
  "remove",
  "delete",
  "clean",
  "generate",
  "create",
  "make",
  "encode",
  "decode",
  "encrypt",
  "decrypt",
  "hash",
  "validate",
  "check",
  "compare",
  "diff",
  "format",
  "beautify",
  "minify",
  "censor",
  "redact",
  "mask",
  "watermark",
  "upscale",
  "blur",
  "sharpen",
  "translate",
  "transcribe",
  "count",
  "calculate",
  "sort",
  "dedupe",
  "rename",
  "preview",
  "view",
  "edit",
]);

export function buildIntentIndex(tools: IntentTool[]): IntentIndex {
  return tools.map((tool) => {
    const slugTokens = tokens(tool.id.replace(/-/g, " "));
    return {
      id: tool.id,
      slugTokens,
      titleTokens: tokens(tool.title),
      keywordTokens: (tool.keywords ?? []).flatMap((keyword) => tokens(keyword)),
      descTokens: tokens(tool.desc),
      pair: formatPair(tool.id.replace(/-/g, " ")),
    };
  });
}

/**
 * 查询 → 排序后的工具。
 *
 * 规则（按权重）：slug 全等 100；格式对命中 60；slug 含全部词 40；标题含全部词 30；
 * 每个词在 slug 命中 +12、标题 +10、关键词 +8、描述 +3。至少命中一个词才进结果。
 */
/**
 * 从索引里归纳「格式词」：在 ≥2 个工具的 (源,目标) 两端出现过的 token。
 * 用来判断用户话里的 excel / json / gif 到底是格式约束，还是随口一提。
 */
/**
 * 「泛媒体词」——它们出现在格式对的某一端（image / pdf / video…），但并不构成
 * 格式约束。搜「照片改小尺寸」时，svg→image 这类工具的 image 端匹配不该被当成
 * 「就是这把工具」，否则任何带 image 的转换器都能压过 image-resize。
 */
const GENERIC_MEDIA = new Set([
  "image",
  "photo",
  "picture",
  "video",
  "audio",
  "text",
  "pdf",
  "file",
  "document",
  "doc",
  "data",
  "string",
  "table",
  "sheet",
]);

const formatTokenCache = new WeakMap<IntentIndex, Set<string>>();
function getFormatTokens(index: IntentIndex): Set<string> {
  const cached = formatTokenCache.get(index);
  if (cached) return cached;
  const counts = new Map<string, number>();
  for (const tool of index) {
    if (!tool.pair) continue;
    for (const end of tool.pair) {
      const token = normalizeToken(end);
      counts.set(token, (counts.get(token) ?? 0) + 1);
    }
  }
  const set = new Set<string>();
  for (const [token, count] of counts) if (count >= 2) set.add(token);
  formatTokenCache.set(index, set);
  return set;
}

export function matchTools(query: string, index: IntentIndex, limit = 12): IntentHit[] {
  const terms = queryTerms(query);
  if (terms.length === 0) return [];
  const wanted = formatPair(query);
  const formatTokens = getFormatTokens(index);
  const hits: IntentHit[] = [];

  for (const tool of index) {
    const slugSet = new Set(tool.slugTokens);
    const titleSet = new Set(tool.titleTokens);
    const keywordSet = new Set(tool.keywordTokens);
    const descSet = new Set(tool.descTokens);

    let score = 0;
    const reasons: string[] = [];
    let matchedTerms = 0;

    for (const term of terms) {
      // 动作词（convert / compress / censor…）比对象词（photo / id / pdf…）更能
      // 定位工具：搜「手机号 身份证 脱敏」时，用户要的是 censor，而不是任意一个
      // 带 id 的证件照工具，所以动作词命中额外加权。
      let best = 0;
      const action = ACTIONS.has(term);
      if (slugSet.has(term)) best = action ? 18 : 12;
      else if (titleSet.has(term)) best = action ? 15 : 10;
      else if (keywordSet.has(term)) best = action ? 12 : 8;
      else if (descSet.has(term)) best = action ? 6 : 3;
      else {
        // -converter / -extractor / -resizer 这类类别后缀：是弱信号。
        // 注意不能把后缀直接归一进索引——否则每个 *-converter 都会吃到「转」的
        // 动作加权，把真正吃这种格式的工具挤下去（excel 转 json 会命中 xml-to-json）。
        const derived = [`${term}er`, `${term}or`];
        if (derived.some((variant) => slugSet.has(variant))) best = 7;
        else if (derived.some((variant) => titleSet.has(variant))) best = 5;
      }
      if (best > 0) {
        matchedTerms += 1;
        score += best;
      }
    }

    if (matchedTerms === 0) continue;

    // 介质别搞错：用户说 pdf，就别把 video-compress 摆到前面。
    // 只排除「slug 明确写了另一种介质、而且标题/描述里连提都没提用户那种介质」的工具；
    // 完全没写介质词的通用工具（如 rename、hash）不受影响。
    const queryMedia = terms.filter((term) => GENERIC_MEDIA.has(term));
    if (queryMedia.length > 0) {
      const slugMedia = tool.slugTokens.filter((token) => GENERIC_MEDIA.has(token));
      const mentionsWanted = queryMedia.some(
        (token) => slugSet.has(token) || titleSet.has(token) || descSet.has(token),
      );
      if (slugMedia.length > 0 && !slugMedia.some((token) => queryMedia.includes(token)) && !mentionsWanted) {
        continue;
      }
    }

    // 覆盖度加成：命中的查询词越多越可信。「删除pdf页面」里 remove-*-lines 只
    // 命中 remove，而 pdf-workbench 同时命中 pdf / page / delete，后者才是答案。
    score += matchedTerms * 8;

    if (matchedTerms === terms.length) {
      score += 15;
      reasons.push("all-terms");
    }

    if (tool.id === query.trim().toLowerCase()) {
      score += 100;
      reasons.push("slug-exact");
    }
    if (wanted && tool.pair && tool.pair[0].startsWith(wanted[0]) && tool.pair[1].startsWith(wanted[1])) {
      score += 60;
      reasons.push("format-pair");
    } else if (tool.pair) {
      // 中文口语很少写出 "mp4 to gif"，但同义词层已经把「视频」映射成 video/mp4，
      // 所以只要工具本身的 (源,目标) 两端都在查询词里，就说明这就是那条格式链路。
      const termSet = new Set(terms);
      const source = normalizeToken(tool.pair[0]);
      const target = normalizeToken(tool.pair[1]);
      const sourceHit = termSet.has(source);
      const targetHit = termSet.has(target);
      if (sourceHit && targetHit) {
        score += 55;
        reasons.push("pair-terms");
      } else if (targetHit && !GENERIC_MEDIA.has(target)) {
        // 只撞上目标格式时给弱加分，且要求「查询里没有别的格式词被这个工具无视」：
        // 搜「excel 转 json」时 xml-to-json 的目标端虽然是 json，但用户明明说了 excel，
        // 这个工具吃不了 excel，就不该因为一个 json 排到最前。
        const misaligned = [...termSet].some(
          (term) => term !== target && term !== source && formatTokens.has(term),
        );
        if (!misaligned) {
          score += 20;
          reasons.push("target-format");
        }
      }
    }
    if (terms.length > 1 && terms.every((term) => slugSet.has(term))) {
      score += 40;
      reasons.push("slug-all");
    }

    hits.push({ id: tool.id, score, reason: reasons.join("|") || "token" });
  }

  return hits
    .sort((a, b) => b.score - a.score || a.id.length - b.id.length || a.id.localeCompare(b.id))
    .slice(0, limit);
}

/**
 * ⌘K 面板空状态里的「常用意图」。
 *
 * 放在 lib 而不是组件里，是因为它必须被 audit:intent 断言为「每个都能真的搜出工具」——
 * 装饰性标签一旦失效就成了死链，用户点一下发现"没有"，比没有这排标签更伤。
 */
export const STARTER_INTENTS = [
  "图片压缩",
  "pdf 转图片",
  "heic 转 jpg",
  "视频转 gif",
  "打码",
  "提取文字",
  "改尺寸",
  "生成二维码",
] as const;
