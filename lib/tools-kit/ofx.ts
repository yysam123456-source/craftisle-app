import { parseCsvGrid } from "./csv-table";

/**
 * OFX 1.x (SGML) and OFX 2.x (XML) statements — read transactions, write a file
 * a bank or accounting app will accept.
 *
 * OFX 1.x is not XML: leaf tags are unclosed, so a regex per element is the
 * honest parser. The tokenizer below collects (tag, value) pairs in document
 * order and the STMTTRN scan then reads that flat list, which handles both
 * syntaxes with one pass.
 */

export interface OfxTransaction {
  /** ISO date (YYYY-MM-DD) or null when the field is malformed. */
  date: string | null;
  amount: number;
  name: string;
  memo: string;
  fitId: string;
  type: string;
}

export interface OfxStatement {
  version: string;
  bankId: string;
  accountId: string;
  accountType: string;
  currency: string;
  balance: number | null;
  transactions: OfxTransaction[];
  unknownTags: string[];
}

export type OfxParseResult =
  | { ok: true; value: OfxStatement }
  | { ok: false; issues: { message: string }[] };

interface Token {
  tag: string;
  value: string;
}

/** `20240115120000[-5:EST]` → `2024-01-15`; also accepts a plain `20240115`. */
export function parseOfxDate(raw: string): string | null {
  const digits = raw.replace(/[[].*$/, "").trim();
  const match = /^(\d{4})(\d{2})(\d{2})/.exec(digits);
  if (!match) return null;
  const [, y, m, d] = match;
  const month = Number(m);
  const day = Number(d);
  if (month < 1 || month > 12 || day < 1 || day > 31) return null;
  return `${y}-${m}-${d}`;
}

export function isOfx(text: string): boolean {
  return /<OFX>/i.test(text);
}

function tokenize(text: string): Token[] {
  const tokens: Token[] = [];
  // Either a leaf with a value, or a bare opening tag (containers, unclosed).
  const re = /<([A-Za-z0-9_.]+)>([^<]*)/g;
  let match: RegExpExecArray | null;
  while ((match = re.exec(text)) !== null) {
    const tag = match[1].toUpperCase();
    const value = match[2].replace(/&amp;/g, "&").replace(/&lt;/g, "<").replace(/&gt;/g, ">").trim();
    // Empty values are kept: a container such as <STMTTRN> is a marker in the
    // flat list, and losing it would merge the transactions that follow.
    tokens.push({ tag, value });
  }
  return tokens;
}

const KNOWN = new Set([
  "OFX", "SIGNONMSGSRSV1", "SONRS", "STATUS", "CODE", "SEVERITY", "DTSERVER", "LANGUAGE", "FI", "ORG", "FID",
  "BANKMSGSRSV1", "STMTTRNRS", "TRNUID", "STMTRS", "CURDEF", "BANKACCTFROM", "BANKID", "ACCTID", "ACCTTYPE",
  "BANKTRANLIST", "DTSTART", "DTEND", "STMTTRN", "TRNTYPE", "DTPOSTED", "TRNAMT", "FITID", "NAME", "MEMO",
  "LEDGERBAL", "BALAMT", "DTASOF", "CCSTMTTRNRS", "CCSTMTRS", "CCACCTFROM", "ACCTKEY", "OFXHEADER", "DATA",
  "VERSION", "SECURITY", "ENCODING", "CHARSET", "COMPRESSION", "OLDFILEUID", "NEWFILEUID",
]);

export function parseOfx(text: string): OfxParseResult {
  if (!isOfx(text)) return { ok: false, issues: [{ message: "未找到 <OFX> 根节点，这不像一份 OFX 文件。" }] };
  const tokens = tokenize(text);
  const first = (tag: string): string => tokens.find((t) => t.tag === tag)?.value ?? "";
  const amountOf = (tag: string): number | null => {
    const raw = first(tag);
    if (!raw) return null;
    const clean = raw.replace(/,/g, "");
    const value = Number(clean);
    return Number.isFinite(value) ? value : null;
  };

  const transactions: OfxTransaction[] = [];
  const starts = tokens.map((t, i) => (t.tag === "STMTTRN" ? i : -1)).filter((i) => i >= 0);
  starts.forEach((start, k) => {
    const end = k + 1 < starts.length ? starts[k + 1] : tokens.length;
    const block = tokens.slice(start, end);
    const get = (tag: string) => block.find((t) => t.tag === tag)?.value ?? "";
    const amountRaw = get("TRNAMT").replace(/,/g, "");
    if (!amountRaw) return; // a transaction without an amount is not one
    const amount = Number(amountRaw);
    if (!Number.isFinite(amount)) return;
    transactions.push({
      date: parseOfxDate(get("DTPOSTED")),
      amount,
      name: get("NAME"),
      memo: get("MEMO"),
      fitId: get("FITID"),
      type: get("TRNTYPE"),
    });
  });

  const unknownTags = Array.from(new Set(tokens.map((t) => t.tag).filter((tag) => !KNOWN.has(tag))));
  const version = first("VERSION") || (/<OFX>\s*<\?OFX/i.test(text) ? "2.0" : "1.x");

  return {
    ok: true,
    value: {
      version,
      bankId: first("BANKID"),
      accountId: first("ACCTID") || first("ACCTKEY"),
      accountType: first("ACCTTYPE"),
      currency: first("CURDEF"),
      balance: amountOf("BALAMT"),
      transactions,
      unknownTags,
    },
  };
}

/** Two-decimal OFX amount; the format expects a dot and no thousands separator. */
export function formatAmount(value: number): string {
  return (Math.round(value * 100) / 100).toFixed(2);
}

/** `2024-01-15` → `20240115` for the SGML body. */
export function toOfxDate(iso: string): string {
  const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(iso.trim());
  if (!match) throw new Error(`not an ISO date: ${iso}`);
  return `${match[1]}${match[2]}${match[3]}`;
}

export interface OfxBuildInput {
  bankId?: string;
  accountId: string;
  accountType?: string;
  currency?: string;
  transactions: { date: string; amount: number; name?: string; memo?: string }[];
}

export function buildOfx(input: OfxBuildInput): string {
  const currency = (input.currency ?? "USD").toUpperCase();
  const type = (input.accountType ?? "CHECKING").toUpperCase();
  const txns = input.transactions
    .map((t, i) => {
      const fitId = `${toOfxDate(t.date)}${String(i + 1).padStart(4, "0")}`;
      return [
        "<STMTTRN>",
        `<TRNTYPE>${t.amount < 0 ? "DEBIT" : "CREDIT"}`,
        `<DTPOSTED>${toOfxDate(t.date)}120000`,
        `<TRNAMT>${formatAmount(t.amount)}`,
        `<FITID>${fitId}`,
        ...(t.name ? [`<NAME>${escapeSgml(t.name)}`] : []),
        ...(t.memo ? [`<MEMO>${escapeSgml(t.memo)}`] : []),
        "</STMTTRN>",
      ].join("\n");
    })
    .join("\n");
  const dates = input.transactions.map((t) => toOfxDate(t.date)).sort();
  const start = dates[0] ?? "19700101";
  const end = dates[dates.length - 1] ?? start;
  const stamp = new Date().toISOString().replace(/[-:T]/g, "").slice(0, 14);

  return [
    "OFXHEADER:100",
    "DATA:OFXSGML",
    "VERSION:102",
    "SECURITY:NONE",
    "ENCODING:USASCII",
    "CHARSET:1252",
    "COMPRESSION:NONE",
    "OLDFILEUID:NONE",
    "NEWFILEUID:NONE",
    "",
    "<OFX>",
    "<SIGNONMSGSRSV1><SONRS><STATUS><CODE>0<SEVERITY>INFO</STATUS>",
    `<DTSERVER>${stamp}<LANGUAGE>ENG<FI><ORG>Craftisle<FID>1</FI></SONRS></SIGNONMSGSRSV1>`,
    "<BANKMSGSRSV1><STMTTRNRS><TRNUID>1<STATUS><CODE>0<SEVERITY>INFO</STATUS>",
    "<STMTRS>",
    `<CURDEF>${currency}`,
    `<BANKACCTFROM><BANKID>${escapeSgml(input.bankId ?? "000000000")}<ACCTID>${escapeSgml(input.accountId)}<ACCTTYPE>${type}</BANKACCTFROM>`,
    `<BANKTRANLIST><DTSTART>${start}<DTEND>${end}`,
    txns,
    "</BANKTRANLIST>",
    "</STMTRS></STMTTRNRS></BANKMSGSRSV1>",
    "</OFX>",
    "",
  ].join("\n");
}

function escapeSgml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    // A newline inside a leaf would break every SGML reader.
    .replace(/[\r\n]+/g, " ");
}

/** Rows as CSV: date, amount, type, name, memo — the columns an accountant expects first. */
export function transactionsToCsv(transactions: readonly OfxTransaction[]): string {
  const quote = (value: string) => (/[",\n]/.test(value) ? `"${value.replace(/"/g, '""')}"` : value);
  const lines = ["Date,Amount,Type,Name,Memo"];
  for (const t of transactions) {
    lines.push([t.date ?? "", formatAmount(t.amount), t.type, quote(t.name), quote(t.memo)].join(","));
  }
  return lines.join("\n");
}

export interface CsvToOfxResult {
  transactions: { date: string; amount: number; name: string; memo: string }[];
  issues: string[];
}

const DATE_HEADERS = ["date", "日期", "posted", "transaction date"];
const AMOUNT_HEADERS = ["amount", "金额", "value"];
const NAME_HEADERS = ["name", "description", "描述", "payee", "merchant"];
const MEMO_HEADERS = ["memo", "备注", "note", "notes"];

function findColumn(headers: string[], candidates: string[]): number {
  const lower = headers.map((h) => h.trim().toLowerCase());
  for (const candidate of candidates) {
    const index = lower.indexOf(candidate);
    if (index !== -1) return index;
  }
  return -1;
}

/**
 * A CSV header row with date and amount columns; name and memo are optional.
 * Amounts may carry a currency symbol or thousands separators — banks export
 * both — and a value in parentheses is read as negative, which is how several
 * exports write debits.
 */
export function parseTransactionCsv(text: string): CsvToOfxResult {
  const grid = parseCsvGrid(text, ",").filter((row) => row.some((cell) => cell.trim() !== ""));
  const issues: string[] = [];
  if (grid.length < 2) return { transactions: [], issues: ["至少需要表头和一行数据。"] };
  const headers = grid[0];
  const dCol = findColumn(headers, DATE_HEADERS);
  const aCol = findColumn(headers, AMOUNT_HEADERS);
  const nCol = findColumn(headers, NAME_HEADERS);
  const mCol = findColumn(headers, MEMO_HEADERS);
  if (dCol === -1) issues.push("未找到日期列（Date / 日期）。");
  if (aCol === -1) issues.push("未找到金额列（Amount / 金额）。");
  if (dCol === -1 || aCol === -1) return { transactions: [], issues };

  const transactions: CsvToOfxResult["transactions"] = [];
  grid.slice(1).forEach((row, i) => {
    const rowNumber = i + 2;
    const rawDate = (row[dCol] ?? "").trim();
    const rawAmount = (row[aCol] ?? "").trim();
    const iso = normalizeDate(rawDate);
    if (!iso) {
      issues.push(`第 ${rowNumber} 行日期「${rawDate}」无法识别。`);
      return;
    }
    const negative = /^\(.*\)$/.test(rawAmount) || rawAmount.startsWith("-");
    const digits = rawAmount.replace(/[^\d.]/g, "");
    const amount = Number(digits);
    if (!digits || !Number.isFinite(amount)) {
      issues.push(`第 ${rowNumber} 行金额「${rawAmount}」无法识别。`);
      return;
    }
    transactions.push({
      date: iso,
      amount: negative ? -amount : amount,
      name: nCol === -1 ? "" : (row[nCol] ?? "").trim(),
      memo: mCol === -1 ? "" : (row[mCol] ?? "").trim(),
    });
  });
  return { transactions, issues };
}

/** Accepts ISO, `2024/01/15`, `01/15/2024` and `15.01.2024`. */
export function normalizeDate(raw: string): string | null {
  const iso = /^(\d{4})-(\d{1,2})-(\d{1,2})$/.exec(raw);
  if (iso) return pad(iso[1], iso[2], iso[3]);
  const slash = /^(\d{4})\/(\d{1,2})\/(\d{1,2})$/.exec(raw);
  if (slash) return pad(slash[1], slash[2], slash[3]);
  const us = /^(\d{1,2})\/(\d{1,2})\/(\d{4})$/.exec(raw);
  if (us) return pad(us[3], us[1], us[2]);
  const eu = /^(\d{1,2})\.(\d{1,2})\.(\d{4})$/.exec(raw);
  if (eu) return pad(eu[3], eu[2], eu[1]);
  return null;
}

function pad(y: string, m: string, d: string): string | null {
  const month = Number(m);
  const day = Number(d);
  if (month < 1 || month > 12 || day < 1 || day > 31) return null;
  return `${y}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
}
