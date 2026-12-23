/**
 * Read a SQLite database file directly: header, schema from sqlite_master, and
 * the rows of every ordinary table, rendered back as SQL. No engine involved —
 * the file format is a set of pages, so a reader is enough.
 */

export type SqlValue =
  | { t: "null" }
  | { t: "int"; v: number }
  | { t: "real"; v: number }
  | { t: "text"; v: string }
  | { t: "blob"; v: Uint8Array };

export type SqliteTable = { name: string; sql: string; rootPage: number; virtual: boolean };
export type SqliteSchema = {
  pageSize: number;
  pageCount: number;
  encoding: string;
  userVersion: number;
  tables: SqliteTable[];
  views: { name: string; sql: string }[];
  indexes: { name: string; sql: string }[];
  issues: string[];
};

const MAGIC = "SQLite format 3";

class Bytes {
  readonly view: DataView;

  constructor(readonly bytes: Uint8Array) {
    this.view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  }

  u8(at: number): number {
    return this.bytes[at] ?? 0;
  }

  u16(at: number): number {
    return this.view.getUint16(at, false);
  }

  u32(at: number): number {
    return this.view.getUint32(at, false);
  }

  /** SQLite varint: big-endian, 7 bits per byte, at most nine bytes. */
  varint(at: number): [number, number] {
    let value = 0;
    for (let index = 0; index < 9; index += 1) {
      const byte = this.u8(at + index);
      if (index === 8) {
        value = value * 256 + byte;
        return [value, at + 9];
      }
      value = value * 128 + (byte & 0x7f);
      if ((byte & 0x80) === 0) return [value, at + index + 1];
    }
    return [value, at + 9];
  }
}

type Ctx = { bytes: Bytes; pageSize: number; usable: number; encoding: number };

function decodeText(raw: Uint8Array, encoding: number): string {
  if (encoding === 1) return new TextDecoder("utf-8").decode(raw);
  const decoder = new TextDecoder(encoding === 2 ? "utf-16le" : "utf-16be");
  return decoder.decode(raw);
}

/**
 * How much of a payload stays on the b-tree page. Verified against files
 * written by the real engine: just past the local ceiling the whole tail fits
 * in one overflow page, so the local part is the minimum M; beyond that the
 * local part grows so every overflow page except the last is completely full.
 */
function localSize(payload: number, usable: number): number {
  const maxLocal = usable - 35;
  if (payload <= maxLocal) return payload;
  const minLocal = Math.floor(((usable - 12) * 32) / 255) - 23;
  const span = usable - 4;
  if (payload - minLocal <= span) return minLocal;
  return minLocal + ((payload - minLocal) % span);
}

function readPayload(ctx: Ctx, start: number, size: number): Uint8Array {
  const local = localSize(size, ctx.usable);
  const out = new Uint8Array(size);
  out.set(ctx.bytes.bytes.subarray(start, start + local), 0);
  if (local >= size) return out;

  let filled = local;
  let next = ctx.bytes.u32(start + local);
  let guard = 0;
  while (next !== 0 && filled < size && guard < 100000) {
    const pageStart = (next - 1) * ctx.pageSize;
    const chunk = Math.min(ctx.usable - 4, size - filled);
    out.set(ctx.bytes.bytes.subarray(pageStart + 4, pageStart + 4 + chunk), filled);
    filled += chunk;
    next = ctx.bytes.u32(pageStart);
    guard += 1;
  }
  return out;
}

function readRecord(ctx: Ctx, payload: Uint8Array): SqlValue[] {
  const bytes = new Bytes(payload);
  let cursor = 0;
  const [headerSize, afterHeader] = bytes.varint(0);
  cursor = afterHeader;
  const types: number[] = [];
  while (cursor < headerSize) {
    const [type, next] = bytes.varint(cursor);
    types.push(type);
    cursor = next;
  }

  const values: SqlValue[] = [];
  let offset = headerSize;
  for (const type of types) {
    if (type === 0) {
      values.push({ t: "null" });
    } else if (type >= 1 && type <= 6) {
      const widths = [0, 1, 2, 3, 4, 6, 8];
      const width = widths[type];
      let value = 0;
      for (let index = 0; index < width; index += 1) value = value * 256 + bytes.u8(offset + index);
      if (width === 8 && value > Number.MAX_SAFE_INTEGER) value = Number(BigInt.asIntN(64, BigInt(value)));
      values.push({ t: "int", v: value });
      offset += width;
    } else if (type === 7) {
      values.push({ t: "real", v: bytes.view.getFloat64(offset, false) });
      offset += 8;
    } else if (type === 8) {
      values.push({ t: "int", v: 0 });
    } else if (type === 9) {
      values.push({ t: "int", v: 1 });
    } else if (type >= 12) {
      const size = type % 2 === 0 ? (type - 12) / 2 : (type - 13) / 2;
      const raw = payload.subarray(offset, offset + size);
      values.push(type % 2 === 0 ? { t: "blob", v: raw } : { t: "text", v: decodeText(raw, ctx.encoding) });
      offset += size;
    } else {
      values.push({ t: "null" });
    }
  }
  return values;
}

function tableRows(ctx: Ctx, root: number, limit = 20000): SqlValue[][] {
  const rows: SqlValue[][] = [];
  const visited = new Set<number>();

  const visit = (pageNo: number): void => {
    if (visited.has(pageNo) || pageNo === 0 || pageNo > ctx.bytes.bytes.length / ctx.pageSize + 1) return;
    visited.add(pageNo);
    const base = (pageNo - 1) * ctx.pageSize;
    const headerAt = pageNo === 1 ? 100 : base;
    const type = ctx.bytes.u8(headerAt);
    if (type !== 0x0d && type !== 0x05) return;
    const cellCount = ctx.bytes.u16(headerAt + 3);
    const headerSize = type === 0x0d ? 8 : 12;
    const right = type === 0x05 ? ctx.bytes.u32(headerAt + 8) : 0;

    for (let index = 0; index < cellCount; index += 1) {
      const cellAt = base + ctx.bytes.u16(headerAt + headerSize + index * 2);
      if (type === 0x05) {
        visit(ctx.bytes.u32(cellAt));
        continue;
      }
      const [size, afterSize] = ctx.bytes.varint(cellAt);
      const [, payloadAt] = ctx.bytes.varint(afterSize);
      if (rows.length < limit) rows.push(readRecord(ctx, readPayload(ctx, payloadAt, size)));
    }
    if (type === 0x05) visit(right);
  };

  visit(root);
  return rows;
}

/** Parse the header and sqlite_master. */
export function readSchema(bytes: Uint8Array): { ok: true; schema: SqliteSchema } | { ok: false; issues: string[] } {
  if (bytes.length < 100) return { ok: false, issues: ["文件太短，不是 SQLite 数据库。"] };
  const decoder = new TextDecoder();
  const magic = decoder.decode(bytes.subarray(0, MAGIC.length));
  if (magic !== MAGIC) return { ok: false, issues: ["开头不是 SQLite format 3，可能被加密或不是数据库文件。"] };

  const head = new Bytes(bytes);
  let pageSize = head.u16(16);
  if (pageSize === 1) pageSize = 65536;
  if (pageSize < 512 || pageSize > 65536 || (pageSize & (pageSize - 1)) !== 0) {
    return { ok: false, issues: [`页大小 ${pageSize} 不合法，文件可能损坏。`] };
  }
  const reserved = head.u8(20);
  const usable = pageSize - reserved;
  const encoding = head.u32(56) || 1;
  const pageCount = head.u32(28);
  const userVersion = head.u32(60);
  const ctx: Ctx = { bytes: head, pageSize, usable, encoding };

  const issues: string[] = [];
  const schema: SqliteSchema = {
    pageSize,
    pageCount: pageCount || Math.floor(bytes.length / pageSize),
    encoding: encoding === 1 ? "UTF-8" : encoding === 2 ? "UTF-16LE" : encoding === 3 ? "UTF-16BE" : `未知 (${encoding})`,
    userVersion,
    tables: [],
    views: [],
    indexes: [],
    issues,
  };

  for (const row of tableRows(ctx, 1)) {
    const type = row[0]?.t === "text" ? row[0].v : "";
    const name = row[1]?.t === "text" ? row[1].v : "";
    const rootPage = row[3]?.t === "int" ? row[3].v : 0;
    const sql = row[4]?.t === "text" ? row[4].v : "";
    if (type === "table") {
      if (name.startsWith("sqlite_")) continue;
      schema.tables.push({ name, sql, rootPage, virtual: /^\s*CREATE\s+VIRTUAL/i.test(sql) });
    } else if (type === "view") {
      schema.views.push({ name, sql });
    } else if (type === "index" && sql) {
      schema.indexes.push({ name, sql });
    }
  }

  if (!schema.tables.length && !schema.views.length) issues.push("没有读到任何用户表；确认不是空库或 WAL 里还有未合并的数据。");
  return { ok: true, schema };
}

function literal(value: SqlValue): string {
  switch (value.t) {
    case "null":
      return "NULL";
    case "int":
      return String(value.v);
    case "real":
      return Number.isFinite(value.v) ? String(value.v) : "NULL";
    case "text":
      return `'${value.v.replace(/'/g, "''")}'`;
    case "blob": {
      let hex = "";
      for (const byte of value.v) hex += byte.toString(16).padStart(2, "0");
      return `X'${hex}'`;
    }
  }
}

export type SqlDump = {
  sql: string;
  tables: { name: string; rows: number; truncated: boolean }[];
  statements: number;
};

/** Render the whole database as a runnable .sql file. */
export function toSql(bytes: Uint8Array, options: { limit?: number; insertPerStatement?: number } = {}): { ok: true; dump: SqlDump } | { ok: false; issues: string[] } {
  const parsed = readSchema(bytes);
  if (!parsed.ok) return parsed;
  const { schema } = parsed;
  const limit = options.limit ?? 20000;
  const chunk = options.insertPerStatement ?? 100;

  const head = new Bytes(bytes);
  const ctx: Ctx = {
    bytes: head,
    pageSize: schema.pageSize,
    usable: schema.pageSize - head.u8(20),
    encoding: head.u32(56) || 1,
  };

  const out: string[] = [`-- Craftisle SQLite → SQL dump`, `-- ${schema.tables.length} 张表，页大小 ${schema.pageSize}，编码 ${schema.encoding}`, "BEGIN TRANSACTION;", ""];
  const stats: SqlDump["tables"] = [];
  let statements = 0;

  for (const table of schema.tables) {
    if (table.virtual) {
      out.push(`-- 虚拟表 ${table.name} 的数据由扩展模块生成，跳过。`, "");
      stats.push({ name: table.name, rows: 0, truncated: false });
      continue;
    }
    if (table.sql.trim()) {
      out.push(`${table.sql.trim()};`);
      statements += 1;
    }
    const rows = tableRows(ctx, table.rootPage, limit + 1);
    const truncated = rows.length > limit;
    const kept = truncated ? rows.slice(0, limit) : rows;
    const quoted = `"${table.name.replace(/"/g, '""')}"`;

    for (let index = 0; index < kept.length; index += chunk) {
      const values = kept.slice(index, index + chunk).map((row) => `(${row.map(literal).join(", ")})`);
      out.push(`INSERT INTO ${quoted} VALUES\n  ${values.join(",\n  ")};`);
      statements += 1;
    }
    out.push("");
    stats.push({ name: table.name, rows: kept.length, truncated });
  }

  for (const view of schema.views) out.push(`${view.sql.trim()};`, "");
  for (const index of schema.indexes) out.push(`${index.sql.trim()};`);
  out.push("", "COMMIT;");

  return { ok: true, dump: { sql: out.join("\n"), tables: stats, statements } };
}
