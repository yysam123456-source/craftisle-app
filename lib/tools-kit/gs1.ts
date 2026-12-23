/**
 * GS1 element strings: the check digit maths and an AI table good enough to
 * read a retail label without guessing at the length of the next element.
 */

export type AiSpec = { ai: string; name: string; fixed?: number; max?: number; numeric?: boolean };

/** Prefix table — longest match wins. */
export const AI_TABLE: AiSpec[] = [
  { ai: "00", name: "SSCC（物流单元序列号）", fixed: 18, numeric: true },
  { ai: "01", name: "GTIN", fixed: 14, numeric: true },
  { ai: "02", name: "箱内 GTIN", fixed: 14, numeric: true },
  { ai: "10", name: "批号", max: 20 },
  { ai: "11", name: "生产日期", fixed: 6, numeric: true },
  { ai: "13", name: "包装日期", fixed: 6, numeric: true },
  { ai: "15", name: "保质期至", fixed: 6, numeric: true },
  { ai: "17", name: "有效期至", fixed: 6, numeric: true },
  { ai: "20", name: "变体号", fixed: 2, numeric: true },
  { ai: "21", name: "序列号", max: 20 },
  { ai: "22", name: "消费者产品变体", max: 20 },
  { ai: "30", name: "数量", max: 8, numeric: true },
  { ai: "37", name: "数量（箱内件数）", max: 8, numeric: true },
  { ai: "310", name: "净重（kg）", fixed: 6, numeric: true },
  { ai: "400", name: "客户订单号", max: 30 },
  { ai: "401", name: "GINC（全球标识货运代码）", max: 30 },
  { ai: "410", name: "收货方 GLN", fixed: 13, numeric: true },
  { ai: "414", name: "标识 GLN", fixed: 13, numeric: true },
  { ai: "420", name: "收货方邮编", max: 20 },
  { ai: "90", name: "内部使用", max: 30 },
  { ai: "91", name: "内部使用", max: 90 },
];

/** GS1 mod-10 check digit over everything but the last digit. */
export function gs1CheckDigit(body: string): number {
  const digits = body.replace(/\D/g, "");
  if (!digits) return 0;
  let sum = 0;
  let weight = 3;
  for (let index = digits.length - 1; index >= 0; index -= 1) {
    sum += Number(digits[index]) * weight;
    weight = weight === 3 ? 1 : 3;
  }
  return (10 - (sum % 10)) % 10;
}

/** Append the check digit to a GTIN body (any of 7/11/12/13 digits). */
export function withCheckDigit(body: string): string {
  const digits = body.replace(/\D/g, "");
  return `${digits}${gs1CheckDigit(digits)}`;
}

/** True when the final digit matches the computed check digit. */
export function isValidGtin(gtin: string): boolean {
  const digits = gtin.replace(/\D/g, "");
  if (![8, 12, 13, 14].includes(digits.length)) return false;
  return gs1CheckDigit(digits.slice(0, -1)) === Number(digits[digits.length - 1]);
}

function matchAi(text: string): AiSpec | null {
  let best: AiSpec | null = null;
  for (const spec of AI_TABLE) {
    if (text.startsWith(spec.ai) && (!best || spec.ai.length > best.ai.length)) best = spec;
  }
  return best;
}

export type Gs1Element = { ai: string; name: string; value: string; variable: boolean };

export type Gs1Parse = { elements: Gs1Element[]; gtin: string | null; issues: string[] };

/**
 * Parse either the human-readable `(01)…(10)…` form, or the raw form where
 * variable-length fields end at a GS (0x1D) separator.
 */
export function parseGs1(input: string): Gs1Parse {
  const issues: string[] = [];
  const elements: Gs1Element[] = [];
  const text = (input || "").replace(/\r?\n/g, "").trim();

  if (!text) return { elements, gtin: null, issues: ["先粘贴一段 GS1 数据，例如 (01)09501101530003(10)AB123。"] };

  if (text.includes("(")) {
    const pattern = /\((\d{2,4})\)([^()]*)/g;
    let match: RegExpExecArray | null;
    while ((match = pattern.exec(text))) {
      const ai = match[1];
      const value = match[2].trim();
      const spec = AI_TABLE.find((entry) => entry.ai === ai);
      if (!spec) issues.push(`AI (${ai}) 不在表内，已按原值列出。`);
      if (spec?.fixed && value.length !== spec.fixed) {
        issues.push(`(${ai}) 应为 ${spec.fixed} 位，实际 ${value.length} 位。`);
      }
      if (spec?.max && value.length > spec.max) issues.push(`(${ai}) 超过 ${spec.max} 位上限。`);
      elements.push({ ai, name: spec?.name ?? "未知 AI", value, variable: !spec?.fixed });
    }
    if (!elements.length) issues.push("括号格式没解析出任何元素，检查括号是否为半角。");
  } else {
    const parts = text.split("\u001d");
    for (const part of parts) {
      let rest = part;
      while (rest.length) {
        const spec = matchAi(rest);
        if (!spec) {
          issues.push(`无法识别的 AI 前缀：「${rest.slice(0, 12)}…」`);
          break;
        }
        rest = rest.slice(spec.ai.length);
        const length = spec.fixed ?? Math.min(spec.max ?? 30, rest.length);
        const value = rest.slice(0, length);
        rest = rest.slice(value.length);
        if (spec.fixed && value.length < spec.fixed) {
          issues.push(`(${spec.ai}) 需要 ${spec.fixed} 位，只剩 ${value.length} 位。`);
        }
        if (!spec.fixed && rest.length && !text.includes("\u001d")) {
          issues.push(`(${spec.ai}) 是变长字段，后面应跟 GS 分隔符（0x1D）或改用括号格式。`);
          rest = "";
        }
        elements.push({ ai: spec.ai, name: spec.name, value, variable: !spec.fixed });
        if (rest.length && !spec.fixed && !/^\d{2,4}/.test(rest)) {
          issues.push(`(${spec.ai}) 后面紧跟的不是新 AI。`);
          break;
        }
      }
    }
  }

  const gtinElement = elements.find((entry) => entry.ai === "01" || entry.ai === "02");
  const gtin = gtinElement?.value ?? null;
  if (gtin && !isValidGtin(gtin)) issues.push(`GTIN ${gtin} 的校验位不对，应为 ${withCheckDigit(gtin.slice(0, -1))}。`);
  for (const element of elements) {
    if (/^(11|13|15|17)$/.test(element.ai) && element.value.length === 6) {
      const month = Number(element.value.slice(2, 4));
      const day = Number(element.value.slice(4, 6));
      if (month < 1 || month > 12) issues.push(`(${element.ai}) 月份 ${month} 不合法。`);
      if (day < 1 || day > 31) issues.push(`(${element.ai}) 日期 ${day} 不合法。`);
    }
  }

  return { elements, gtin, issues };
}

/** YYMMDD → a readable ISO date, or null. */
export function gs1Date(value: string): string | null {
  if (!/^\d{6}$/.test(value)) return null;
  const year = 2000 + Number(value.slice(0, 2));
  const month = Number(value.slice(2, 4));
  const day = Number(value.slice(4, 6));
  if (month < 1 || month > 12 || day < 1 || day > 31) return null;
  return `${year}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
}
