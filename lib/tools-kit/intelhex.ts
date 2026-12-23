/**
 * Intel HEX → binary. Records are validated one by one, then merged into
 * memory ranges so the reader can see which addresses are actually filled.
 */

export type HexRegion = { start: number; bytes: Uint8Array };
export type HexRecordKind = 0 | 1 | 2 | 3 | 4 | 5;

export type HexParseResult = {
  regions: HexRegion[];
  entryPoint: number | null;
  records: number;
  dataBytes: number;
  issues: string[];
  warnings: string[];
};

const KIND_NAMES: Record<number, string> = {
  0: "数据",
  1: "文件结束",
  2: "扩展段地址",
  3: "起始段地址",
  4: "扩展线性地址",
  5: "起始线性地址",
};

export function hexRecordName(kind: number): string {
  return KIND_NAMES[kind] ?? `未知类型 ${kind}`;
}

/** Parse one record; returns the payload or a readable error. */
export function parseHexRecord(line: string): { kind: HexRecordKind; address: number; data: Uint8Array } | { error: string } {
  const text = line.trim();
  if (!text.startsWith(":")) return { error: "记录必须以冒号开头。" };
  const hex = text.slice(1);
  if (hex.length % 2 !== 0) return { error: "字符数是奇数，十六进制必须成对。" };
  if (!/^[0-9a-fA-F]+$/.test(hex)) return { error: "出现了非十六进制字符。" };
  const bytes = new Uint8Array(hex.length / 2);
  for (let index = 0; index < bytes.length; index += 1) {
    bytes[index] = parseInt(hex.slice(index * 2, index * 2 + 2), 16);
  }
  if (bytes.length < 5) return { error: "记录太短，至少 5 字节（长度、地址、类型、校验）。" };
  const count = bytes[0];
  if (bytes.length !== count + 5) {
    return { error: `长度字段写 ${count} 字节，实际有 ${bytes.length - 5} 字节。` };
  }
  let sum = 0;
  for (let index = 0; index < bytes.length; index += 1) sum += bytes[index];
  if ((sum & 0xff) !== 0) {
    const expected = (0x100 - ((sum - bytes[bytes.length - 1]) & 0xff)) & 0xff;
    return { error: `校验和错误：应为 ${expected.toString(16).toUpperCase().padStart(2, "0")}。` };
  }
  const kind = bytes[3];
  if (kind > 5) return { error: `记录类型 ${kind} 未定义。` };
  const address = (bytes[1] << 8) | bytes[2];
  return { kind: kind as HexRecordKind, address, data: bytes.slice(4, 4 + count) };
}

/** Parse a whole file and merge data records into address-ordered regions. */
export function parseIntelHex(source: string): HexParseResult {
  const issues: string[] = [];
  const warnings: string[] = [];
  const memory = new Map<number, number>();
  let base = 0;
  let entryPoint: number | null = null;
  let records = 0;
  let sawEof = false;

  (source || "")
    .replace(/\r\n?/g, "\n")
    .split("\n")
    .forEach((line, index) => {
      if (!line.trim()) return;
      if (sawEof) {
        warnings.push(`第 ${index + 1} 行在结束记录之后，已忽略。`);
        return;
      }
      const parsed = parseHexRecord(line);
      if ("error" in parsed) {
        issues.push(`第 ${index + 1} 行：${parsed.error}`);
        return;
      }
      records += 1;
      if (parsed.kind === 0) {
        parsed.data.forEach((byte, offset) => {
          const address = base + parsed.address + offset;
          if (memory.has(address)) warnings.push(`地址 0x${address.toString(16)} 被重复写入，后者覆盖。`);
          memory.set(address, byte);
        });
      } else if (parsed.kind === 1) {
        sawEof = true;
      } else if (parsed.kind === 2) {
        if (parsed.data.length !== 2) issues.push(`第 ${index + 1} 行：扩展段地址必须是 2 字节。`);
        else base = ((parsed.data[0] << 8) | parsed.data[1]) * 16;
      } else if (parsed.kind === 4) {
        if (parsed.data.length !== 2) issues.push(`第 ${index + 1} 行：扩展线性地址必须是 2 字节。`);
        else base = ((parsed.data[0] << 8) | parsed.data[1]) << 16;
      } else if (parsed.kind === 3 || parsed.kind === 5) {
        if (parsed.kind === 5 && parsed.data.length === 4) {
          entryPoint = ((parsed.data[0] << 8 | parsed.data[1]) << 16) | (parsed.data[2] << 8) | parsed.data[3];
        } else if (parsed.kind === 3 && parsed.data.length === 4) {
          entryPoint = ((parsed.data[0] << 8 | parsed.data[1]) << 4) + (parsed.data[2] << 8 | parsed.data[3]);
        } else {
          issues.push(`第 ${index + 1} 行：起始地址记录必须是 4 字节。`);
        }
      }
    });

  if (!sawEof && records > 0) warnings.push("没有看到类型 01 的结束记录，部分编程器会拒收。");

  const addresses = [...memory.keys()].sort((a, b) => a - b);
  const regions: HexRegion[] = [];
  for (const address of addresses) {
    const last = regions[regions.length - 1];
    if (last && address === last.start + last.bytes.length) {
      const grown = new Uint8Array(last.bytes.length + 1);
      grown.set(last.bytes);
      grown[last.bytes.length] = memory.get(address) ?? 0;
      regions[regions.length - 1] = { start: last.start, bytes: grown };
    } else {
      regions.push({ start: address, bytes: new Uint8Array([memory.get(address) ?? 0]) });
    }
  }

  compact(regions);
  return { regions, entryPoint, records, dataBytes: memory.size, issues, warnings };
}

/** Merge regions separated by only a few unused bytes (they become one blob). */
function compact(regions: HexRegion[], gap = 16): void {
  for (let index = regions.length - 1; index > 0; index -= 1) {
    const previous = regions[index - 1];
    const current = regions[index];
    const gapSize = current.start - (previous.start + previous.bytes.length);
    if (gapSize > 0 && gapSize <= gap) {
      const merged = new Uint8Array(previous.bytes.length + gapSize + current.bytes.length);
      merged.fill(0xff, previous.bytes.length, previous.bytes.length + gapSize);
      merged.set(previous.bytes, 0);
      merged.set(current.bytes, previous.bytes.length + gapSize);
      regions[index - 1] = { start: previous.start, bytes: merged };
      regions.splice(index, 1);
    }
  }
}

/** Flatten regions into one image, filling holes like a blank flash would. */
export function toBinary(regions: HexRegion[], fill = 0xff): { bytes: Uint8Array; base: number } {
  if (!regions.length) return { bytes: new Uint8Array(0), base: 0 };
  const base = regions[0].start;
  const end = regions.reduce((max, region) => Math.max(max, region.start + region.bytes.length), base);
  const bytes = new Uint8Array(end - base);
  bytes.fill(fill);
  for (const region of regions) bytes.set(region.bytes, region.start - base);
  return { bytes, base };
}

/** Classic hexdump with an ASCII gutter. */
export function hexDump(bytes: Uint8Array, base = 0, width = 16, maxBytes = 1024): string {
  const lines: string[] = [];
  const limit = Math.min(bytes.length, maxBytes);
  for (let offset = 0; offset < limit; offset += width) {
    const slice = bytes.subarray(offset, Math.min(offset + width, limit));
    const hex = [...slice].map((byte) => byte.toString(16).padStart(2, "0")).join(" ").padEnd(width * 3 - 1);
    const ascii = [...slice].map((byte) => (byte >= 32 && byte < 127 ? String.fromCharCode(byte) : ".")).join("");
    lines.push(`${(base + offset).toString(16).padStart(8, "0")}  ${hex}  |${ascii}|`);
  }
  if (bytes.length > limit) lines.push(`… 还有 ${bytes.length - limit} 字节未显示`);
  return lines.join("\n");
}
