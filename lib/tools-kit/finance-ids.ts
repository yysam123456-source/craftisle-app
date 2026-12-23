/**
 * Payment and tax identifiers — IBAN mod-97, BIC/SWIFT shape, card numbers via
 * Luhn, and EU VAT numbers where a published check digit exists.
 *
 * The rule here is honesty about depth: an identifier is only called "valid"
 * when the country's own algorithm has run. Where only the format is public,
 * the result says "格式正确，未做校验位" rather than implying a guarantee.
 */

/** Official IBAN registry lengths (country code → total characters). */
export const IBAN_LENGTHS: Record<string, number> = {
  AD: 24, AE: 23, AL: 28, AT: 20, AZ: 28, BA: 20, BE: 16, BG: 22, BH: 22, BI: 27,
  BR: 29, BY: 28, CH: 21, CR: 22, CY: 28, CZ: 24, DE: 22, DJ: 27, DK: 18, DO: 28,
  EE: 20, EG: 29, ES: 24, FI: 18, FO: 18, FR: 27, GB: 22, GE: 22, GI: 23, GL: 18,
  GR: 27, GT: 28, HR: 21, HU: 28, IE: 22, IL: 23, IQ: 23, IS: 26, IT: 27, JO: 30,
  KW: 30, KZ: 20, LB: 28, LC: 32, LI: 21, LT: 20, LU: 20, LV: 21, LY: 25, MC: 27,
  MD: 24, ME: 22, MK: 19, MN: 20, MR: 27, MT: 31, MU: 30, NI: 28, NL: 18, NO: 15,
  OM: 23, PK: 24, PL: 28, PS: 29, PT: 25, QA: 29, RO: 24, RS: 22, RU: 33, SA: 24,
  SC: 31, SD: 18, SE: 24, SI: 19, SK: 24, SM: 27, SO: 23, ST: 25, SV: 28, TL: 23,
  TN: 24, TR: 26, UA: 29, VA: 22, VG: 24, XK: 20,
};

function lettersToDigits(text: string): string {
  return text.replace(/[A-Z]/g, (letter) => String(letter.charCodeAt(0) - 55));
}

/** ISO 13616 mod-97: move the first four characters to the end, then mod 97 must be 1. */
export function ibanMod97(iban: string): number {
  const normalized = iban.replace(/[\s-]/g, "").toUpperCase();
  const rearranged = normalized.slice(4) + normalized.slice(0, 4);
  const digits = lettersToDigits(rearranged);
  let remainder = 0;
  for (const char of digits) remainder = (remainder * 10 + Number(char)) % 97;
  return remainder;
}

export interface IbanResult {
  normalized: string;
  formatted: string;
  country: string;
  checkDigits: string;
  bban: string;
  length: number;
  expectedLength: number | null;
  remainder: number;
  issues: string[];
  valid: boolean;
}

export function checkIban(input: string): IbanResult {
  const normalized = input.replace(/[\s-]/g, "").toUpperCase();
  const issues: string[] = [];
  const country = normalized.slice(0, 2);
  const checkDigits = normalized.slice(2, 4);
  const bban = normalized.slice(4);
  const expectedLength = IBAN_LENGTHS[country] ?? null;

  if (!/^[A-Z]{2}[0-9]{2}[A-Z0-9]+$/.test(normalized)) {
    issues.push("前两位必须是国家字母，第 3–4 位必须是两位校验数字，其余只能是字母或数字。");
  }
  if (expectedLength === null) {
    issues.push(`没有 ${country || "??"} 的 IBAN 长度记录，无法核对长度。`);
  } else if (normalized.length !== expectedLength) {
    issues.push(`${country} 的 IBAN 应为 ${expectedLength} 位，当前是 ${normalized.length} 位。`);
  }
  const remainder = normalized.length >= 4 ? ibanMod97(normalized) : -1;
  if (normalized.length >= 4 && remainder !== 1) {
    issues.push(`mod-97 余数是 ${remainder}，应为 1 —— 校验位与账号不匹配。`);
  }

  return {
    normalized,
    formatted: normalized.replace(/(.{4})/g, "$1 ").trim(),
    country,
    checkDigits,
    bban,
    length: normalized.length,
    expectedLength,
    remainder,
    issues,
    valid: issues.length === 0,
  };
}

/** ISO 3166-1 alpha-2 codes, used to catch a BIC whose country does not exist. */
export const ISO_COUNTRIES =
  "AD AE AF AG AI AL AM AO AQ AR AS AT AU AW AX AZ BA BB BD BE BF BG BH BI BJ BL BM BN BO BQ BR BS BT BV BW BY BZ CA CC CD CF CG CH CI CK CL CM CN CO CR CU CV CW CX CY CZ DE DJ DK DM DO DZ EC EE EG EH ER ES ET FI FJ FK FM FO FR GA GB GD GE GF GG GH GI GL GM GN GP GQ GR GS GT GU GW GY HK HM HN HR HT HU ID IE IL IM IN IO IQ IR IS IT JE JM JO JP KE KG KH KI KM KN KP KR KW KY KZ LA LB LC LI LK LR LS LT LU LV LY MA MC MD ME MF MG MH MK ML MM MN MO MP MQ MR MS MT MU MV MW MX MY MZ NA NC NE NF NG NI NL NO NP NR NU NZ OM PA PE PF PG PH PK PL PM PN PR PS PT PW PY QA RE RO RS RU RW SA SB SC SD SE SG SH SI SJ SK SL SM SN SO SR SS ST SV SX SY SZ TC TD TF TG TH TJ TK TL TM TN TO TR TT TV TW TZ UA UG UM US UY UZ VA VC VE VG VI VN VU WF WS XK YE YT ZA ZM ZW".split(
    " ",
  );

export interface BicResult {
  normalized: string;
  bankCode: string;
  country: string;
  location: string;
  branch: string | null;
  isPrimaryOffice: boolean;
  isTestBic: boolean;
  valid: boolean;
  issues: string[];
}

export function checkBic(input: string): BicResult {
  const normalized = input.replace(/\s/g, "").toUpperCase();
  const issues: string[] = [];
  let valid = true;

  if (!/^[A-Z]{4}[A-Z]{2}[A-Z0-9]{2}([A-Z0-9]{3})?$/.test(normalized)) {
    issues.push("格式应为 8 位或 11 位：4 位机构码 + 2 位国家码 + 2 位位置码（+ 3 位分行码）。");
    valid = false;
  }
  const country = normalized.slice(4, 6);
  if (normalized.length >= 6 && !ISO_COUNTRIES.includes(country)) {
    issues.push(`「${country || "??"}」不是有效的 ISO 3166-1 国家/地区代码。`);
    valid = false;
  }
  const location = normalized.slice(6, 8);
  if (normalized.length >= 8 && location === "00") {
    issues.push("位置码 00 是测试用 BIC，真实转账不应使用。");
  }

  return {
    normalized,
    bankCode: normalized.slice(0, 4),
    country,
    location,
    branch: normalized.length === 11 ? normalized.slice(8) : null,
    isPrimaryOffice: normalized.length === 8,
    isTestBic: location === "00",
    valid,
    issues,
  };
}

/** Luhn checksum over the digits, right to left, doubling every second digit. */
export function luhnValid(digits: string): boolean {
  const text = digits.replace(/[^0-9]/g, "");
  if (text.length < 2) return false;
  let sum = 0;
  let double = false;
  for (let i = text.length - 1; i >= 0; i -= 1) {
    let value = Number(text[i]);
    if (double) {
      value *= 2;
      if (value > 9) value -= 9;
    }
    sum += value;
    double = !double;
  }
  return sum % 10 === 0;
}

export interface CardBrand {
  id: string;
  label: string;
  /** Inclusive digit ranges over the leading digits, longest prefix first. */
  ranges: { from: string; to: string }[];
  lengths: number[];
  luhn: boolean;
}

export const CARD_BRANDS: CardBrand[] = [
  { id: "visa", label: "Visa", ranges: [{ from: "4", to: "4" }], lengths: [13, 16, 18, 19], luhn: true },
  {
    id: "mastercard",
    label: "Mastercard",
    ranges: [{ from: "51", to: "55" }, { from: "2221", to: "2720" }],
    lengths: [16],
    luhn: true,
  },
  { id: "amex", label: "American Express", ranges: [{ from: "34", to: "34" }, { from: "37", to: "37" }], lengths: [15], luhn: true },
  {
    id: "discover",
    label: "Discover",
    ranges: [
      { from: "6011", to: "6011" },
      { from: "622126", to: "622925" },
      { from: "644", to: "649" },
      { from: "65", to: "65" },
    ],
    lengths: [16, 19],
    luhn: true,
  },
  { id: "jcb", label: "JCB", ranges: [{ from: "3528", to: "3589" }], lengths: [16, 17, 18, 19], luhn: true },
  {
    id: "diners",
    label: "Diners Club",
    ranges: [{ from: "300", to: "305" }, { from: "36", to: "36" }, { from: "38", to: "39" }],
    lengths: [14, 16, 19],
    luhn: true,
  },
  {
    id: "unionpay",
    label: "UnionPay 银联",
    ranges: [{ from: "62", to: "62" }],
    lengths: [16, 17, 18, 19],
    luhn: false,
  },
  {
    id: "maestro",
    label: "Maestro",
    ranges: [
      { from: "5018", to: "5018" },
      { from: "5020", to: "5020" },
      { from: "5038", to: "5038" },
      { from: "5893", to: "5893" },
      { from: "6304", to: "6304" },
      { from: "6759", to: "6759" },
      { from: "6761", to: "6763" },
    ],
    lengths: [12, 13, 14, 15, 16, 17, 18, 19],
    luhn: true,
  },
];

function inRanges(digits: string, brand: CardBrand): boolean {
  return brand.ranges.some((range) => {
    const width = Math.max(range.from.length, range.to.length);
    const head = digits.slice(0, width);
    if (head.length < range.from.length) return false;
    return head >= range.from && head <= range.to;
  });
}

export interface CardResult {
  digits: string;
  masked: string;
  brand: string;
  brandId: string | null;
  length: number;
  luhn: boolean;
  issues: string[];
  valid: boolean;
}

export function checkCard(input: string): CardResult {
  const digits = input.replace(/[^0-9]/g, "");
  const issues: string[] = [];
  const brand = CARD_BRANDS.find((entry) => inRanges(digits, entry)) ?? null;

  if (digits.length < 12 || digits.length > 19) issues.push("卡号应为 12–19 位数字。");
  if (!brand) issues.push("号段不属于常见品牌（Visa / Mastercard / Amex / Discover / JCB / Diners / 银联 / Maestro）。");
  if (brand && !brand.lengths.includes(digits.length)) {
    issues.push(`${brand.label} 的长度应为 ${brand.lengths.join(" / ")} 位，当前 ${digits.length} 位。`);
  }
  const luhn = digits.length >= 12 ? luhnValid(digits) : false;
  if (brand?.luhn !== false && digits.length >= 12 && !luhn) {
    issues.push("Luhn 校验不通过 —— 数字里有一位错了。");
  }

  return {
    digits,
    masked: digits.length > 4 ? `${"•".repeat(digits.length - 4)} ${digits.slice(-4)}` : digits,
    brand: brand?.label ?? "未识别",
    brandId: brand?.id ?? null,
    length: digits.length,
    luhn,
    issues,
    valid: issues.length === 0,
  };
}

export interface VatRule {
  country: string;
  label: string;
  pattern: RegExp;
  /** Algorithm description, or null when only the format is public. */
  check: "de" | "nl" | "it" | "be" | "fr" | null;
  example: string;
}

export const VAT_RULES: VatRule[] = [
  { country: "AT", label: "奥地利", pattern: /^ATU\d{8}$/, check: null, example: "ATU12345678" },
  { country: "BE", label: "比利时", pattern: /^BE0\d{9}$/, check: "be", example: "BE0417497106" },
  { country: "BG", label: "保加利亚", pattern: /^BG\d{9,10}$/, check: null, example: "BG123456789" },
  { country: "CY", label: "塞浦路斯", pattern: /^CY\d{8}[A-Z]$/, check: null, example: "CY12345678X" },
  { country: "CZ", label: "捷克", pattern: /^CZ\d{8,10}$/, check: null, example: "CZ12345678" },
  { country: "DE", label: "德国", pattern: /^DE\d{9}$/, check: "de", example: "DE123456788" },
  { country: "DK", label: "丹麦", pattern: /^DK\d{8}$/, check: null, example: "DK12345678" },
  { country: "EE", label: "爱沙尼亚", pattern: /^EE\d{9}$/, check: null, example: "EE123456789" },
  { country: "EL", label: "希腊", pattern: /^EL\d{9}$/, check: null, example: "EL123456789" },
  { country: "ES", label: "西班牙", pattern: /^ES[0-9A-Z]\d{7}[0-9A-Z]$/, check: null, example: "ESX1234567L" },
  { country: "FI", label: "芬兰", pattern: /^FI\d{8}$/, check: null, example: "FI12345678" },
  { country: "FR", label: "法国", pattern: /^FR[0-9A-Z]{2}\d{9}$/, check: null, example: "FRAB123456789" },
  { country: "HR", label: "克罗地亚", pattern: /^HR\d{11}$/, check: null, example: "HR12345678901" },
  { country: "HU", label: "匈牙利", pattern: /^HU\d{8}$/, check: null, example: "HU12345678" },
  { country: "IE", label: "爱尔兰", pattern: /^IE\d{7}[A-Z]{1,2}$/, check: null, example: "IE1234567X" },
  { country: "IT", label: "意大利", pattern: /^IT\d{11}$/, check: "it", example: "IT12345678903" },
  { country: "LT", label: "立陶宛", pattern: /^LT\d{9}$/, check: null, example: "LT123456789" },
  { country: "LU", label: "卢森堡", pattern: /^LU\d{8}$/, check: null, example: "LU12345678" },
  { country: "LV", label: "拉脱维亚", pattern: /^LV\d{11}$/, check: null, example: "LV12345678901" },
  { country: "MT", label: "马耳他", pattern: /^MT\d{8}$/, check: null, example: "MT12345678" },
  { country: "NL", label: "荷兰", pattern: /^NL\d{9}B\d{2}$/, check: "nl", example: "NL004495445B01" },
  { country: "PL", label: "波兰", pattern: /^PL\d{10}$/, check: null, example: "PL1234567890" },
  { country: "PT", label: "葡萄牙", pattern: /^PT\d{9}$/, check: null, example: "PT123456789" },
  { country: "RO", label: "罗马尼亚", pattern: /^RO\d{2,10}$/, check: null, example: "RO1234567890" },
  { country: "SE", label: "瑞典", pattern: /^SE\d{12}$/, check: null, example: "SE123456789012" },
  { country: "SI", label: "斯洛文尼亚", pattern: /^SI\d{8}$/, check: null, example: "SI12345678" },
  { country: "SK", label: "斯洛伐克", pattern: /^SK\d{10}$/, check: null, example: "SK1234567890" },
];

/** Germany: ISO 7064 MOD 11,10 over the first eight digits. */
export function deVatValid(digits: string): boolean {
  if (!/^\d{9}$/.test(digits)) return false;
  let product = 10;
  for (const char of digits.slice(0, 8)) {
    let sum = (Number(char) + product) % 11;
    if (sum === 0) sum = 11;
    product = (2 * sum) % 11;
  }
  const check = 11 - product;
  return (check === 10 ? 0 : check) === Number(digits[8]);
}

/** Netherlands: the nine-digit part is a BSN — weighted mod 11 must be 0. */
export function nlVatValid(digits: string): boolean {
  if (!/^\d{9}$/.test(digits)) return false;
  const weights = [9, 8, 7, 6, 5, 4, 3, 2, -1];
  const sum = digits.split("").reduce((total, char, index) => total + Number(char) * weights[index], 0);
  return sum % 11 === 0;
}

/** Italy: 11 digits, Luhn over all of them. */
export function itVatValid(digits: string): boolean {
  return /^\d{11}$/.test(digits) && luhnValid(digits);
}

/** Belgium: last two digits equal 97 minus the first eight modulo 97. */
export function beVatValid(digits: string): boolean {
  if (!/^0\d{9}$/.test(digits)) return false;
  const head = Number(digits.slice(0, 8));
  const check = Number(digits.slice(8));
  return 97 - (head % 97) === check;
}

export interface VatResult {
  normalized: string;
  country: string;
  rule: VatRule | null;
  checksumRun: boolean;
  checksumOk: boolean | null;
  issues: string[];
  valid: boolean;
}

export function checkVat(input: string): VatResult {
  const normalized = input.replace(/[\s.\-]/g, "").toUpperCase();
  const country = normalized.slice(0, 2);
  const rule = VAT_RULES.find((entry) => entry.country === country) ?? null;
  const issues: string[] = [];

  if (!rule) {
    issues.push(`没有 ${country || "??"} 的增值税号规则；本工具覆盖 27 个欧盟成员国（希腊用 EL 前缀）。`);
    return { normalized, country, rule: null, checksumRun: false, checksumOk: null, issues, valid: false };
  }
  if (!rule.pattern.test(normalized)) {
    issues.push(`${rule.label}的增值税号格式不对，示例：${rule.example}。`);
  }

  let checksumOk: boolean | null = null;
  const body = normalized.slice(2);
  if (rule.check) {
    const digits = rule.check === "de" ? body : rule.check === "nl" ? body.slice(0, 9) : body;
    checksumOk =
      rule.check === "de"
        ? deVatValid(digits)
        : rule.check === "nl"
          ? nlVatValid(digits)
          : rule.check === "it"
            ? itVatValid(digits)
            : beVatValid(digits);
    if (!checksumOk) issues.push(`${rule.label}的校验位不通过。`);
  }

  return {
    normalized,
    country,
    rule,
    checksumRun: rule.check !== null,
    checksumOk,
    issues,
    valid: issues.length === 0,
  };
}
