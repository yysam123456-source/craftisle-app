/**
 * Property lists — the format behind Info.plist, embedded.mobileprovision and
 * every Xcode build setting. Two dialects: the XML one (readable, common in
 * provisioning profiles) and bplist00 (what ships inside an .ipa).
 */

export type PlistValue = string | number | boolean | Date | Uint8Array | PlistValue[] | { [key: string]: PlistValue };

export function isBinaryPlist(bytes: Uint8Array): boolean {
  return bytes.length > 8 && new TextDecoder("latin1").decode(bytes.subarray(0, 8)) === "bplist00";
}

type Node = { name: string; children: Node[]; text: string };

function tokenizeXml(text: string): Node | null {
  const body = text
    .replace(/<\?xml[\s\S]*?\?>/g, "")
    .replace(/<!DOCTYPE[\s\S]*?>/gi, "")
    .replace(/<!--[\s\S]*?-->/g, "");
  const nodes: Node[] = [];
  const stack: Node[] = [{ name: "#root", children: [], text: "" }];
  const pattern = /<(\/?)([A-Za-z0-9_:.-]+)([^>]*?)(\/?)>|([^<]+)/g;
  let match: RegExpExecArray | null;
  while ((match = pattern.exec(body))) {
    const [, closing, name, , selfClosing, textChunk] = match;
    if (textChunk !== undefined) {
      const current = stack[stack.length - 1];
      current.text += textChunk;
      continue;
    }
    if (closing) {
      if (stack.length > 1) stack.pop();
      continue;
    }
    const node: Node = { name, children: [], text: "" };
    stack[stack.length - 1].children.push(node);
    nodes.push(node);
    if (!selfClosing) stack.push(node);
  }
  return stack[0].children[0] ?? null;
}

function fromNode(node: Node): PlistValue {
  switch (node.name) {
    case "dict": {
      const out: { [key: string]: PlistValue } = {};
      const children = node.children.filter((child) => child.name === "key" || child.name === "string" || child.name === "dict" || child.name === "array" || child.name === "integer" || child.name === "real" || child.name === "true" || child.name === "false" || child.name === "date" || child.name === "data");
      for (let index = 0; index + 1 < children.length; index += 2) {
        const key = children[index];
        if (key.name !== "key") continue;
        out[key.text.trim()] = fromNode(children[index + 1]);
      }
      return out;
    }
    case "array":
      return node.children.map(fromNode);
    case "string":
      return node.text;
    case "integer":
      return Number(node.text.trim());
    case "real":
      return Number(node.text.trim());
    case "true":
      return true;
    case "false":
      return false;
    case "date": {
      const date = new Date(node.text.trim());
      return Number.isNaN(date.getTime()) ? node.text.trim() : date;
    }
    case "data": {
      const hex = node.text.replace(/\s+/g, "");
      const out = new Uint8Array(Math.floor(hex.length / 2));
      for (let index = 0; index < out.length; index += 1) out[index] = parseInt(hex.slice(index * 2, index * 2 + 2), 16);
      return out;
    }
    default:
      return node.text;
  }
}

export function parsePlistXml(text: string): { ok: true; value: PlistValue } | { ok: false; issues: string[] } {
  const root = tokenizeXml(text);
  if (!root) return { ok: false, issues: ["没有找到 XML 元素，可能不是 XML 格式的 plist。"] };
  if (root.name !== "plist") return { ok: false, issues: [`根元素是 <${root.name}>，不是 <plist>。`] };
  const inner = root.children[0];
  if (!inner) return { ok: false, issues: ["<plist> 里没有内容。"] };
  return { ok: true, value: fromNode(inner) };
}

function readUInt(bytes: Uint8Array, at: number, size: number): number {
  let value = 0;
  for (let index = 0; index < size; index += 1) value = value * 256 + (bytes[at + index] ?? 0);
  return value;
}

function parseBinary(bytes: Uint8Array): { ok: true; value: PlistValue } | { ok: false; issues: string[] } {
  const trailer = bytes.length - 32;
  if (trailer < 8) return { ok: false, issues: ["bplist 太短，缺少 trailer。"] };
  const offsetSize = bytes[trailer + 6];
  const refSize = bytes[trailer + 7];
  const count = readUInt(bytes, trailer + 8, 8);
  const top = readUInt(bytes, trailer + 16, 8);
  const table = readUInt(bytes, trailer + 24, 8);
  if (!offsetSize || !refSize || count === 0 || table >= bytes.length) {
    return { ok: false, issues: ["bplist 的 trailer 字段不合法。"] };
  }

  const offsets: number[] = [];
  for (let index = 0; index < count; index += 1) offsets.push(readUInt(bytes, table + index * offsetSize, offsetSize));

  const cache = new Map<number, PlistValue>();
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);

  const length = (info: number, at: number): [number, number] => {
    if (info !== 0x0f) return [info, at];
    const marker = bytes[at];
    if ((marker & 0xf0) !== 0x10) return [0, at];
    const width = 1 << (marker & 0x0f);
    return [readUInt(bytes, at + 1, width), at + 1 + width];
  };

  const read = (index: number, depth: number): PlistValue => {
    if (depth > 64) return "<嵌套过深>";
    const cached = cache.get(index);
    if (cached !== undefined) return cached;
    const at = offsets[index];
    if (at === undefined || at >= bytes.length) return "";
    const marker = bytes[at];
    const type = marker >> 4;
    const info = marker & 0x0f;

    if (type === 0x0) {
      const value = info === 0x08 ? false : info === 0x09 ? true : "";
      cache.set(index, value);
      return value;
    }
    if (type === 0x1) {
      const width = 1 << info;
      const value = readUInt(bytes, at + 1, width);
      const signed = info === 0x03 ? view.getInt32(at + 1, false) : value;
      cache.set(index, signed);
      return signed;
    }
    if (type === 0x2) {
      const value = info === 0x03 ? view.getFloat64(at + 1, false) : view.getFloat32(at + 1, false);
      cache.set(index, value);
      return value;
    }
    if (type === 0x3) {
      const seconds = view.getFloat64(at + 1, false);
      const value = new Date(Date.UTC(2001, 0, 1) + seconds * 1000);
      cache.set(index, value);
      return value;
    }
    if (type === 0x4) {
      const [size, start] = length(info, at + 1);
      const value = bytes.subarray(start, start + size);
      cache.set(index, value);
      return value;
    }
    if (type === 0x5) {
      const [size, start] = length(info, at + 1);
      const value = new TextDecoder("latin1").decode(bytes.subarray(start, start + size));
      cache.set(index, value);
      return value;
    }
    if (type === 0x6) {
      const [size, start] = length(info, at + 1);
      const value = new TextDecoder("utf-16be").decode(bytes.subarray(start, start + size * 2));
      cache.set(index, value);
      return value;
    }
    if (type === 0x8) {
      const value = `#${readUInt(bytes, at + 1, info + 1)}`;
      cache.set(index, value);
      return value;
    }
    if (type === 0xa || type === 0xc) {
      const [size, start] = length(info, at + 1);
      const out: PlistValue[] = [];
      cache.set(index, out);
      for (let item = 0; item < size; item += 1) {
        out.push(read(readUInt(bytes, start + item * refSize, refSize), depth + 1));
      }
      return out;
    }
    if (type === 0xd) {
      const [size, start] = length(info, at + 1);
      const out: { [key: string]: PlistValue } = {};
      cache.set(index, out);
      for (let item = 0; item < size; item += 1) {
        const key = read(readUInt(bytes, start + item * refSize, refSize), depth + 1);
        const value = read(readUInt(bytes, start + (size + item) * refSize, refSize), depth + 1);
        out[String(key)] = value;
      }
      return out;
    }
    cache.set(index, "");
    return "";
  };

  return { ok: true, value: read(top, 0) };
}

/** Read either dialect, so callers do not have to sniff first. */
export function parsePlist(bytes: Uint8Array): { ok: true; value: PlistValue; format: "xml" | "binary" } | { ok: false; issues: string[] } {
  if (isBinaryPlist(bytes)) {
    const parsed = parseBinary(bytes);
    return parsed.ok ? { ok: true, value: parsed.value, format: "binary" } : parsed;
  }
  const text = new TextDecoder("utf-8").decode(bytes);
  const parsed = parsePlistXml(text);
  return parsed.ok ? { ok: true, value: parsed.value, format: "xml" } : parsed;
}

/** Flatten nested plists into `a.b.c = value` lines for display. */
export function flattenPlist(value: PlistValue, prefix = "", depth = 0): { key: string; value: string }[] {
  const out: { key: string; value: string }[] = [];
  if (depth > 8) return out;

  if (Array.isArray(value)) {
    value.forEach((item, index) => {
      const key = prefix ? `${prefix}.${index}` : String(index);
      if (item !== null && typeof item === "object" && !(item instanceof Date) && !(item instanceof Uint8Array)) {
        out.push(...flattenPlist(item, key, depth + 1));
      } else {
        out.push({ key, value: show(item) });
      }
    });
    return out;
  }
  if (value instanceof Date) return [{ key: prefix, value: isoDate(value) }];
  if (value instanceof Uint8Array) return [{ key: prefix, value: `<${value.length} 字节>` }];
  if (value !== null && typeof value === "object") {
    for (const [key, item] of Object.entries(value)) {
      const next = prefix ? `${prefix}.${key}` : key;
      if (item !== null && typeof item === "object" && !(item instanceof Date) && !(item instanceof Uint8Array)) {
        out.push(...flattenPlist(item, next, depth + 1));
      } else {
        out.push({ key: next, value: show(item) });
      }
    }
    return out;
  }
  return [{ key: prefix, value: show(value) }];
}

function show(value: PlistValue): string {
  if (value === true) return "true";
  if (value === false) return "false";
  if (value instanceof Date) return isoDate(value);
  if (value instanceof Uint8Array) return `<${value.length} 字节>`;
  if (Array.isArray(value)) return `[${value.length} 项]`;
  if (value !== null && typeof value === "object") return `{${Object.keys(value).length} 个键}`;
  return String(value);
}

export function isoDate(date: Date): string {
  return date.toISOString().replace(".000Z", "Z");
}

/** Read a dotted path out of a plist object without casting at every step. */
export function plistPath(value: PlistValue, ...path: string[]): PlistValue | undefined {
  let current: PlistValue | undefined = value;
  for (const key of path) {
    if (Array.isArray(current)) {
      current = current[Number(key)];
    } else if (current !== null && typeof current === "object" && !(current instanceof Date) && !(current instanceof Uint8Array)) {
      current = (current as { [key: string]: PlistValue })[key];
    } else {
      return undefined;
    }
  }
  return current;
}
