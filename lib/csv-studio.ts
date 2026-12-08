/**
 * CSV Studio 核心 —— 自包含 CSV 解析/剖析/清洗，无第三方依赖，全部在浏览器本地执行。
 *
 * 为什么不用 papaparse：本项目未装该依赖，且我们只需要 RFC 4180 子集
 * （引号包裹、逗号/分号/制表符分隔、换行），200 行内可自包含，避免新增依赖风险。
 */

export type ColumnType = "string" | "number" | "boolean" | "date" | "empty" | "mixed";

export interface ColumnProfile {
  index: number;
  name: string;
  type: ColumnType;
  total: number;
  filled: number;
  missing: number;
  unique: number;
  min?: number;
  max?: number;
  avg?: number;
  samples: string[];
  /** 疑似 PII（GDPR/CCPA 场景） */
  pii?: "email" | "phone" | "credit-card" | "ip" | "ssn";
}

export interface CsvData {
  headers: string[];
  rows: string[][];
  delimiter: string;
}

/** 检测分隔符：优先 ; \t | ，回退逗号。 */
export function detectDelimiter(text: string): string {
  const firstLine = text.split(/\r?\n/, 1)[0] || "";
  const candidates = [",", ";", "\t", "|"];
  let best = ",";
  let bestCount = 0;
  for (const d of candidates) {
    const count = firstLine.split(d).length - 1;
    if (count > bestCount) {
      bestCount = count;
      best = d;
    }
  }
  return best;
}

/** RFC 4180 子集解析器：支持引号包裹、双引号转义、内嵌换行。 */
export function parseCsv(text: string, delimiter?: string): CsvData {
  const delim = delimiter || detectDelimiter(text);
  const rows: string[][] = [];
  let row: string[] = [];
  let field = "";
  let quoted = false;

  for (let i = 0; i < text.length; i += 1) {
    const ch = text[i];
    if (quoted) {
      if (ch === '"') {
        if (text[i + 1] === '"') {
          field += '"';
          i += 1;
        } else {
          quoted = false;
        }
      } else {
        field += ch;
      }
    } else if (ch === '"') {
      quoted = true;
    } else if (ch === delim) {
      row.push(field);
      field = "";
    } else if (ch === "\n") {
      row.push(field);
      rows.push(row);
      row = [];
      field = "";
    } else if (ch !== "\r") {
      field += ch;
    }
  }
  if (field.length > 0 || row.length > 0) {
    row.push(field);
    rows.push(row);
  }

  // 丢弃全空行
  const cleaned = rows.filter((r) => r.some((c) => c.trim() !== ""));
  if (cleaned.length === 0) return { headers: [], rows: [], delimiter: delim };

  const headers = cleaned[0].map((h, i) => h.trim() || `Column ${i + 1}`);
  const body = cleaned.slice(1).map((r) => {
    const out = [...r];
    while (out.length < headers.length) out.push("");
    return out.slice(0, headers.length);
  });
  return { headers, rows: body, delimiter: delim };
}

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const PHONE_RE = /^(\+?\d[\d\s().-]{7,}\d)$/;
const CC_RE = /^(?:\d[ -]*?){13,19}$/;
const IP_RE = /^(?:\d{1,3}\.){3}\d{1,3}$/;
const SSN_RE = /^\d{3}-\d{2}-\d{4}$/;
const DATE_RE = /^\d{4}-\d{2}-\d{2}([T ].*)?$|^\d{2}\/\d{2}\/\d{4}$/;

function inferType(values: string[]): ColumnType {
  const nonEmpty = values.filter((v) => v.trim() !== "");
  if (nonEmpty.length === 0) return "empty";

  const isNum = (v: string) => v.trim() !== "" && Number.isFinite(Number(v));
  const isBool = (v: string) => /^(true|false|yes|no|1|0|y|n)$/i.test(v.trim());
  const isDate = (v: string) => DATE_RE.test(v.trim()) && !Number.isNaN(Date.parse(v));

  if (nonEmpty.every(isNum)) return "number";
  if (nonEmpty.every(isBool)) return "boolean";
  if (nonEmpty.every(isDate)) return "date";
  if (nonEmpty.every((v) => v.trim() === "")) return "empty";
  // 单一类型占比 < 80% 视为 mixed
  const numRatio = nonEmpty.filter(isNum).length / nonEmpty.length;
  if (numRatio > 0 && numRatio < 0.8) return "mixed";
  return "string";
}

function detectPii(values: string[]): ColumnProfile["pii"] {
  const sample = values.filter((v) => v.trim() !== "").slice(0, 100);
  if (sample.length === 0) return undefined;
  const ratio = (re: RegExp) => sample.filter((v) => re.test(v.trim())).length / sample.length;
  if (ratio(EMAIL_RE) > 0.8) return "email";
  if (ratio(SSN_RE) > 0.8) return "ssn";
  if (ratio(CC_RE) > 0.8 && !PHONE_RE.test(sample[0])) return "credit-card";
  if (ratio(IP_RE) > 0.8) return "ip";
  if (ratio(PHONE_RE) > 0.8) return "phone";
  return undefined;
}

/** 生成每列的统计 profile。 */
export function profileColumns(data: CsvData): ColumnProfile[] {
  return data.headers.map((name, index) => {
    const values = data.rows.map((r) => r[index] ?? "");
    const nonEmpty = values.filter((v) => v.trim() !== "");
    const type = inferType(values);
    const unique = new Set(nonEmpty).size;
    const samples = [...new Set(nonEmpty)].slice(0, 5);

    const profile: ColumnProfile = {
      index,
      name,
      type,
      total: values.length,
      filled: nonEmpty.length,
      missing: values.length - nonEmpty.length,
      unique,
      samples,
      pii: detectPii(values),
    };

    if (type === "number") {
      const nums = nonEmpty.map(Number);
      profile.min = Math.min(...nums);
      profile.max = Math.max(...nums);
      profile.avg = nums.reduce((a, b) => a + b, 0) / nums.length;
    }
    return profile;
  });
}

/** 统计完全重复行数量。 */
export function countDuplicateRows(rows: string[][]): number {
  const seen = new Set<string>();
  let dupes = 0;
  for (const row of rows) {
    const key = JSON.stringify(row);
    if (seen.has(key)) dupes += 1;
    else seen.add(key);
  }
  return dupes;
}

export type CleanOp = "trim" | "dedupe" | "dropEmptyRows" | "normalizeHeaders";

/** 应用清洗操作。 */
export function cleanCsv(data: CsvData, ops: CleanOp[]): CsvData {
  let { headers, rows } = data;

  if (ops.includes("trim")) {
    headers = headers.map((h) => h.trim());
    rows = rows.map((r) => r.map((c) => c.trim()));
  }
  if (ops.includes("normalizeHeaders")) {
    headers = headers.map((h) =>
      h
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, "_")
        .replace(/^_|_$/g, "") || "column",
    );
  }
  if (ops.includes("dedupe")) {
    const seen = new Set<string>();
    rows = rows.filter((r) => {
      const key = JSON.stringify(r);
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    });
  }
  if (ops.includes("dropEmptyRows")) {
    rows = rows.filter((r) => r.some((c) => c.trim() !== ""));
  }
  return { ...data, headers, rows };
}

/** 导出 CSV（正确转义引号和分隔符）。 */
export function stringifyCsv(data: CsvData): string {
  const esc = (v: string) =>
    /[",\n\r]/.test(v) ? `"${v.replace(/"/g, '""')}"` : v;
  return [data.headers, ...data.rows]
    .map((row) => row.map(esc).join(data.delimiter))
    .join("\n");
}

/** 找缺失值最多的列（高亮用）。 */
export function missingColumns(profiles: ColumnProfile[]): number[] {
  return profiles
    .filter((p) => p.missing > 0)
    .sort((a, b) => b.missing - a.missing)
    .map((p) => p.index);
}
