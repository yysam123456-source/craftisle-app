/**
 * USB HID report descriptors: walk the item stream and turn it into reports —
 * report id, bit offset, size, count, usages and the flag bits — which is what
 * you actually need when an input device sends something you did not expect.
 */

export type HidReportKind = "input" | "output" | "feature";

export type HidField = {
  reportId: number;
  kind: HidReportKind;
  bitOffset: number;
  reportSize: number;
  reportCount: number;
  usagePage: number | null;
  usages: string[];
  flags: string[];
};

export type HidCollection = { kind: string; usages: string[]; depth: number };

export type HidReport = { id: number; kind: HidReportKind; bits: number; bytes: number; fields: number };

export type HidFinding = { message: string; offset: number };

export type HidDecoded = {
  fields: HidField[];
  collections: HidCollection[];
  reports: HidReport[];
  findings: HidFinding[];
  reportIds: number[];
  summary: string;
};

const USAGE_PAGES: Record<number, string> = {
  0x01: "Generic Desktop",
  0x02: "Simulation",
  0x03: "VR",
  0x04: "Sport",
  0x05: "Game",
  0x06: "Generic Device",
  0x07: "Keyboard",
  0x08: "LED",
  0x09: "Button",
  0x0a: "Ordinal",
  0x0b: "Telephony",
  0x0c: "Consumer",
  0x0d: "Digitizer",
  0x0f: "PID",
  0x10: "Unicode",
  0x14: "Alphanumeric Display",
  0x84: "Power Device",
  0x85: "Battery",
  0x8c: "Bar Code Scanner",
  0xff00: "Vendor",
};

const DESKTOP_USAGES: Record<number, string> = {
  0x30: "X", 0x31: "Y", 0x32: "Z", 0x33: "Rx", 0x34: "Ry", 0x35: "Rz",
  0x36: "Slider", 0x37: "Dial", 0x38: "Wheel", 0x39: "Hat switch",
  0x80: "System Control", 0x81: "System Power Down", 0x82: "System Sleep",
};

const COLLECTION_TYPES: Record<number, string> = {
  0x00: "Physical",
  0x01: "Application",
  0x02: "Logical",
  0x03: "Report",
  0x04: "Named Array",
  0x05: "Usage Switch",
  0x06: "Usage Modifier",
};

const MAIN_KINDS: Record<number, HidReportKind | "collection" | "end"> = {
  0x08: "input",
  0x09: "output",
  0x0b: "feature",
  0x0a: "collection",
  0x0c: "end",
};

export function usagePageName(page: number): string {
  if (USAGE_PAGES[page]) return USAGE_PAGES[page];
  if ((page & 0xff00) === 0xff00) return "Vendor";
  return `Page 0x${page.toString(16)}`;
}

export function usageName(page: number | null, id: number): string {
  if (page === 0x01 && DESKTOP_USAGES[id]) return `${DESKTOP_USAGES[id]} (0x${id.toString(16)})`;
  if (page === 0x09) return `Button ${id}`;
  if (page === null) return `0x${id.toString(16)}`;
  return `${usagePageName(page)}:0x${id.toString(16)}`;
}

function decodeFlags(value: number, kind: HidReportKind): string[] {
  const flags: string[] = [];
  const data = (value & 0x01) === 0;
  if (kind === "input" || kind === "feature") {
    flags.push(data ? "Data" : "Constant");
  }
  if (data) {
    if (kind === "input" || kind === "feature") {
      flags.push((value & 0x02) === 0 ? "Array" : "Variable");
      flags.push((value & 0x04) === 0 ? "Absolute" : "Relative");
      if (value & 0x08) flags.push("Wrap");
      if (value & 0x10) flags.push("NonLinear");
      if (value & 0x20) flags.push("NoPreferred");
      if (value & 0x40) flags.push("NullState");
    }
    if ((value & 0x100) && (value & 0x200)) flags.push("BufferedBytes");
  }
  if (kind === "input" && value & 0x80) flags.push("Volatile");
  if (kind === "output" && value & 0x40) flags.push("Volatile");
  return flags;
}

function signed(value: number, size: number): number {
  if (size === 0) return 0;
  const bits = size * 8;
  const limit = 1 << (bits - 1);
  return value >= limit ? value - (1 << bits) : value;
}

/** Walk the descriptor bytes and assemble the report map. */
export function decodeHid(bytes: Uint8Array): HidDecoded {
  const fields: HidField[] = [];
  const collections: HidCollection[] = [];
  const findings: HidFinding[] = [];

  const globals = {
    usagePage: null as number | null,
    reportSize: 0,
    reportCount: 0,
    reportId: 0,
    logicalMin: 0,
    logicalMax: 0,
  };
  const stack: typeof globals[] = [];
  let locals: number[] = [];
  let localUsageMin: number | null = null;
  let depth = 0;
  let bitOffset: Record<string, number> = {};

  let index = 0;
  while (index < bytes.length) {
    const prefix = bytes[index];
    const sizeCode = prefix & 0x03;
    const size = sizeCode === 3 ? 4 : sizeCode;
    const type = (prefix >> 2) & 0x03;
    const tag = (prefix >> 4) & 0x0f;
    if (index + 1 + size > bytes.length) {
      findings.push({ message: "描述符在数据中途结束，最后一条 item 不完整。", offset: index });
      break;
    }
    let data = 0;
    for (let byte = 0; byte < size; byte += 1) {
      data |= bytes[index + 1 + byte] << (8 * byte);
    }
    const offset = index;
    index += 1 + size;

    if (type === 1) {
      if (tag === 0x00) globals.usagePage = data;
      else if (tag === 0x01) globals.logicalMin = signed(data, size);
      else if (tag === 0x02) globals.logicalMax = signed(data, size);
      else if (tag === 0x07) globals.reportSize = data;
      else if (tag === 0x08) globals.reportId = data;
      else if (tag === 0x09) globals.reportCount = data;
      else if (tag === 0x0a) stack.push({ ...globals });
      else if (tag === 0x0b) {
        const restored = stack.pop();
        if (restored) Object.assign(globals, restored);
        else findings.push({ message: "Pop 没有对应的 Push。", offset });
      }
      continue;
    }

    if (type === 2) {
      if (tag === 0x00) locals.push(data);
      else if (tag === 0x01) localUsageMin = data;
      else if (tag === 0x07 && size) locals.push(data);
      continue;
    }

    if (type !== 0) {
      findings.push({ message: `未知的 item 类型 ${type}（tag 0x${tag.toString(16)}）。`, offset });
      continue;
    }

    const mainKind = MAIN_KINDS[tag];
    if (mainKind === "collection") {
      const kind = COLLECTION_TYPES[data] ?? `Collection 0x${data.toString(16)}`;
      collections.push({ kind, usages: locals.map((usage) => usageName(globals.usagePage, usage)), depth });
      if (kind === "Application") {
        for (const key of Object.keys(bitOffset)) delete bitOffset[key];
      }
      depth += 1;
      locals = [];
      localUsageMin = null;
      continue;
    }
    if (mainKind === "end") {
      depth = Math.max(0, depth - 1);
      locals = [];
      localUsageMin = null;
      continue;
    }
    if (mainKind === "input" || mainKind === "output" || mainKind === "feature") {
      if (globals.reportSize === 0) {
        findings.push({ message: "Report Size 是 0，这条报告项没有宽度。", offset });
      }
      if (globals.reportCount === 0) {
        findings.push({ message: "Report Count 是 0，这条报告项没有数据。", offset });
      }
      if (globals.logicalMax < globals.logicalMin) {
        findings.push({ message: `Logical Maximum(${globals.logicalMax}) 小于 Minimum(${globals.logicalMin})。`, offset });
      }
      const key = `${mainKind}:${globals.reportId}`;
      const start = bitOffset[key] ?? 0;
      const usages = locals.map((usage) => usageName(globals.usagePage, usage));
      if (!usages.length && localUsageMin !== null) {
        for (let step = 0; step < Math.min(globals.reportCount, 8); step += 1) {
          usages.push(usageName(globals.usagePage, localUsageMin + step));
        }
      }
      fields.push({
        reportId: globals.reportId,
        kind: mainKind,
        bitOffset: start,
        reportSize: globals.reportSize,
        reportCount: globals.reportCount,
        usagePage: globals.usagePage,
        usages,
        flags: decodeFlags(data, mainKind),
      });
      bitOffset = { ...bitOffset, [key]: start + globals.reportSize * globals.reportCount };
      locals = [];
      localUsageMin = null;
      continue;
    }

    findings.push({ message: `未识别的主 item（tag 0x${tag.toString(16)}）。`, offset });
  }

  if (depth > 0) findings.push({ message: `有 ${depth} 个 Collection 没有 End Collection。`, offset: bytes.length });
  if (!fields.length) findings.push({ message: "没有解析出任何输入/输出/特性报告。", offset: 0 });

  const reportMap = new Map<string, HidReport>();
  for (const field of fields) {
    const key = `${field.kind}:${field.reportId}`;
    const existing = reportMap.get(key) ?? { id: field.reportId, kind: field.kind, bits: 0, bytes: 0, fields: 0 };
    existing.bits = Math.max(existing.bits, field.bitOffset + field.reportSize * field.reportCount);
    existing.fields += 1;
    reportMap.set(key, existing);
  }
  const reports = [...reportMap.values()]
    .map((report) => ({ ...report, bytes: Math.ceil(report.bits / 8) }))
    .sort((a, b) => a.id - b.id || a.kind.localeCompare(b.kind));

  const reportIds = [...new Set(fields.map((field) => field.reportId))].sort((a, b) => a - b);
  const inputBits = reports.filter((report) => report.kind === "input").reduce((max, report) => Math.max(max, report.bits), 0);

  const summary = fields.length
    ? `${fields.length} 条报告项，${reports.length} 个报告，${collections.length} 个 Collection；最长的输入报告 ${inputBits} 位（${Math.ceil(inputBits / 8)} 字节）`
    : "没有解析出报告项。";

  return { fields, collections, reports, findings, reportIds, summary };
}
