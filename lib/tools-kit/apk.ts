/**
 * APK contents in the browser: read the ZIP, inflate the compressed entries,
 * and decode the binary AndroidManifest.xml (AXML) into something readable —
 * package, version, SDK levels, permissions and the declared components.
 */

export type ZipEntryData = { name: string; method: number; size: number; data: Uint8Array };

const EOCD = 0x06054b50;
const CENTRAL = 0x02014b50;
const LOCAL = 0x04034b50;

async function inflateRaw(bytes: Uint8Array): Promise<Uint8Array> {
  if (typeof DecompressionStream === "undefined") {
    throw new Error("这个浏览器没有 DecompressionStream，解不开压缩条目（Chrome 80+/Safari 16.4+ 可用）。");
  }
  const copy = new Uint8Array(bytes);
  const stream = new Blob([copy as unknown as BlobPart]).stream().pipeThrough(new DecompressionStream("deflate-raw"));
  return new Uint8Array(await new Response(stream).arrayBuffer());
}

/** Read entries from an APK/IPA/JAR style zip, inflating deflated entries. */
export async function unzip(bytes: Uint8Array): Promise<{ ok: true; entries: ZipEntryData[] } | { ok: false; issues: string[] }> {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  let eocd = -1;
  const lowest = Math.max(0, bytes.length - 66000);
  for (let index = bytes.length - 22; index >= lowest; index -= 1) {
    if (view.getUint32(index, true) === EOCD) {
      eocd = index;
      break;
    }
  }
  if (eocd === -1) return { ok: false, issues: ["找不到 ZIP 的中央目录，这个文件可能不是 APK。"] };

  const count = view.getUint16(eocd + 10, true);
  const offset = view.getUint32(eocd + 16, true);
  if (count === 0) return { ok: false, issues: ["ZIP 里没有条目。"] };

  const decoder = new TextDecoder();
  const entries: ZipEntryData[] = [];
  let cursor = offset;

  for (let index = 0; index < count; index += 1) {
    if (cursor + 46 > bytes.length || view.getUint32(cursor, true) !== CENTRAL) {
      return { ok: false, issues: [`第 ${index + 1} 个中央目录项损坏，文件可能被截断。`] };
    }
    const method = view.getUint16(cursor + 10, true);
    const compressed = view.getUint32(cursor + 20, true);
    const size = view.getUint32(cursor + 24, true);
    const nameLength = view.getUint16(cursor + 28, true);
    const extraLength = view.getUint16(cursor + 30, true);
    const commentLength = view.getUint16(cursor + 32, true);
    const localOffset = view.getUint32(cursor + 42, true);
    const name = decoder.decode(bytes.subarray(cursor + 46, cursor + 46 + nameLength));
    cursor += 46 + nameLength + extraLength + commentLength;

    if (compressed === 0xffffffff || size === 0xffffffff || localOffset === 0xffffffff) {
      return { ok: false, issues: ["这个 APK 用了 ZIP64，页面里没有实现，先用 zip 工具解出来再看。"] };
    }
    if (localOffset + 30 > bytes.length || view.getUint32(localOffset, true) !== LOCAL) {
      return { ok: false, issues: [`${name} 的本地头损坏。`] };
    }
    const localNameLength = view.getUint16(localOffset + 26, true);
    const localExtraLength = view.getUint16(localOffset + 28, true);
    const start = localOffset + 30 + localNameLength + localExtraLength;
    const raw = bytes.subarray(start, start + compressed);

    if (method === 0) {
      entries.push({ name, method, size, data: raw });
    } else if (method === 8) {
      try {
        entries.push({ name, method, size, data: await inflateRaw(raw) });
      } catch (error) {
        return { ok: false, issues: [`${name} 解压失败：${error instanceof Error ? error.message : "未知错误"}`] };
      }
    } else {
      return { ok: false, issues: [`${name} 用了不支持的压缩方式 ${method}。`] };
    }
  }

  return { ok: true, entries };
}

export type AxmlAttribute = { name: string; value: string; type: number };
export type AxmlNode = { name: string; attributes: AxmlAttribute[]; children: AxmlNode[] };

type StringPool = string[];

function readStringPool(view: DataView, bytes: Uint8Array, start: number, headerSize: number): StringPool {
  const count = view.getUint32(start + 8, true);
  const flags = view.getUint32(start + 16, true);
  const stringsStart = view.getUint32(start + 20, true);
  const utf8 = (flags & 0x100) !== 0;
  const base = start + stringsStart;
  const decoder = new TextDecoder("utf-8");
  const pool: string[] = [];
  const offsets: number[] = [];
  for (let index = 0; index < count; index += 1) {
    offsets.push(view.getUint32(start + headerSize + index * 4, true));
  }

  for (const offset of offsets) {
    let cursor = base + offset;
    if (utf8) {
      let length = bytes[cursor];
      cursor += 1;
      if (length & 0x80) {
        length = ((length & 0x7f) << 8) | bytes[cursor];
        cursor += 1;
      }
      let byteLength = bytes[cursor];
      cursor += 1;
      if (byteLength & 0x80) {
        byteLength = ((byteLength & 0x7f) << 8) | bytes[cursor];
        cursor += 1;
      }
      pool.push(decoder.decode(bytes.subarray(cursor, cursor + byteLength)));
    } else {
      let length = view.getUint16(cursor, true);
      cursor += 2;
      if (length & 0x8000) {
        length = ((length & 0x7fff) << 16) | view.getUint16(cursor, true);
        cursor += 2;
      }
      pool.push(new TextDecoder("utf-16le").decode(bytes.subarray(cursor, cursor + length * 2)));
    }
  }

  return pool;
}

function readValue(view: DataView, bytes: Uint8Array, pool: StringPool, dataType: number, data: number, rawValue: number): string {
  const asString = (index: number): string => (index >= 0 && index < pool.length ? pool[index] : `#${index}`);
  if (rawValue !== 0xffffffff) return asString(rawValue);
  switch (dataType) {
    case 0x00:
      return "null";
    case 0x01:
      return `@0x${(data >>> 0).toString(16)}`;
    case 0x02:
      return `?0x${(data >>> 0).toString(16)}`;
    case 0x03:
      return asString(data);
    case 0x04: {
      const buffer = new DataView(new Uint32Array([data]).buffer);
      return String(buffer.getFloat32(0, true));
    }
    case 0x10:
      return String(data | 0);
    case 0x11:
      return `0x${(data >>> 0).toString(16)}`;
    case 0x12:
      return data === 0 ? "false" : "true";
    case 0x1c:
    case 0x1d:
    case 0x1e:
    case 0x1f: {
      const buffer = new DataView(new Uint32Array([data]).buffer);
      const prefix = dataType === 0x1c ? "@" : dataType === 0x1d ? "?" : dataType === 0x1e ? "" : "#";
      return `${prefix}0x${(data >>> 0).toString(16)}`;
    }
    default:
      void bytes;
      return `0x${(data >>> 0).toString(16)}`;
  }
}

/** Decode a binary XML document (AndroidManifest.xml inside an APK). */
export function parseAxml(bytes: Uint8Array): { ok: true; root: AxmlNode } | { ok: false; issues: string[] } {
  if (bytes.length < 8) return { ok: false, issues: ["文件太短，不是 AXML。"] };
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  if (view.getUint16(0, true) !== 0x0003) return { ok: false, issues: ["不是二进制 XML（开头应为 0x0003）。"] };

  let pool: StringPool = [];
  const stack: AxmlNode[] = [];
  let root: AxmlNode | null = null;
  let cursor = 8;

  while (cursor + 8 <= bytes.length) {
    const type = view.getUint16(cursor, true);
    const headerSize = view.getUint16(cursor + 2, true);
    const size = view.getUint32(cursor + 4, true);
    if (size < 8 || cursor + size > bytes.length) break;

    if (type === 0x0001) {
      pool = readStringPool(view, bytes, cursor, headerSize);
    } else if (type === 0x0102) {
      const nameIndex = view.getUint32(cursor + 20, true);
      const attributeStart = view.getUint16(cursor + 24, true);
      const attributeSize = view.getUint16(cursor + 26, true) || 20;
      const attributeCount = view.getUint16(cursor + 28, true);
      const attributes: AxmlAttribute[] = [];
      const base = cursor + 16 + attributeStart;
      for (let index = 0; index < attributeCount; index += 1) {
        const at = base + index * attributeSize;
        if (at + 20 > cursor + size) break;
        const attrName = view.getUint32(at + 4, true);
        const rawValue = view.getUint32(at + 8, true);
        const dataType = view.getUint8(at + 15);
        const data = view.getUint32(at + 16, true);
        attributes.push({
          name: pool[attrName] ?? `#${attrName}`,
          value: readValue(view, bytes, pool, dataType, data, rawValue),
          type: dataType,
        });
      }
      const node: AxmlNode = { name: pool[nameIndex] ?? `#${nameIndex}`, attributes, children: [] };
      const parent = stack[stack.length - 1];
      if (parent) parent.children.push(node);
      else if (!root) root = node;
      stack.push(node);
    } else if (type === 0x0103) {
      stack.pop();
    }

    cursor += size;
  }

  if (!root) return { ok: false, issues: ["没有解析出根元素，AXML 结构可能不完整。"] };
  return { ok: true, root };
}

export type ApkComponent = { kind: string; name: string; exported: string };

export type ApkManifest = {
  packageName: string;
  versionName: string;
  versionCode: string;
  minSdk: string;
  targetSdk: string;
  label: string;
  debuggable: boolean;
  allowBackup: string;
  permissions: string[];
  features: string[];
  components: ApkComponent[];
  sdkOrder: string;
};

const attr = (node: AxmlNode, name: string): string => {
  const found = node.attributes.find((entry) => entry.name === name || entry.name.endsWith(`:${name}`));
  return found?.value ?? "";
};

function walk(node: AxmlNode, visit: (node: AxmlNode) => void): void {
  visit(node);
  for (const child of node.children) walk(child, visit);
}

/** Pull the fields that matter out of the decoded manifest tree. */
export function readManifest(root: AxmlNode): ApkManifest {
  const manifest: ApkManifest = {
    packageName: attr(root, "package"),
    versionName: "",
    versionCode: "",
    minSdk: "",
    targetSdk: "",
    label: "",
    debuggable: false,
    allowBackup: "",
    permissions: [],
    features: [],
    components: [],
    sdkOrder: "",
  };

  walk(root, (node) => {
    if (node.name === "manifest") {
      manifest.versionName = attr(node, "versionName") || manifest.versionName;
      manifest.versionCode = attr(node, "versionCode") || manifest.versionCode;
    }
    if (node.name === "uses-sdk") {
      manifest.minSdk = attr(node, "minSdkVersion");
      manifest.targetSdk = attr(node, "targetSdkVersion");
    }
    if (node.name === "uses-permission" || node.name === "uses-permission-sdk-23") {
      const name = attr(node, "name");
      if (name) manifest.permissions.push(name);
    }
    if (node.name === "uses-feature") {
      const name = attr(node, "name");
      if (name) manifest.features.push(name);
    }
    if (node.name === "application") {
      manifest.label = attr(node, "label") || manifest.label;
      manifest.debuggable = attr(node, "debuggable") === "true";
      manifest.allowBackup = attr(node, "allowBackup");
    }
    if (["activity", "activity-alias", "service", "receiver", "provider"].includes(node.name)) {
      const name = attr(node, "name");
      if (name) {
        manifest.components.push({
          kind: node.name,
          name,
          exported: attr(node, "exported") || (node.children.some((child) => child.name === "intent-filter") ? "true（有 intent-filter）" : ""),
        });
      }
    }
    if (node.name === "action" && node.attributes.some((entry) => entry.name === "name" && entry.value.includes("android.intent.action.MAIN"))) {
      manifest.sdkOrder = attr(node, "name");
    }
  });

  manifest.permissions = [...new Set(manifest.permissions)].sort();
  manifest.features = [...new Set(manifest.features)].sort();
  return manifest;
}

export type ApkInfo = {
  entryCount: number;
  classes: string[];
  dexCount: number;
  soFiles: string[];
  manifest: ApkManifest;
  label: string;
};

/** Unzip an APK and read its manifest plus a few structural facts. */
export async function readApk(bytes: Uint8Array): Promise<{ ok: true; info: ApkInfo } | { ok: false; issues: string[] }> {
  const archive = await unzip(bytes);
  if (!archive.ok) return archive;
  const manifestEntry = archive.entries.find((entry) => entry.name === "AndroidManifest.xml");
  if (!manifestEntry) return { ok: false, issues: ["这个压缩包里没有 AndroidManifest.xml，确认是 APK 而不是 AAB 或普通 zip。"] };
  const parsed = parseAxml(manifestEntry.data);
  if (!parsed.ok) return parsed;
  const info: ApkInfo = {
    entryCount: archive.entries.length,
    classes: archive.entries.filter((entry) => /^classes\d*\.dex$/.test(entry.name)).map((entry) => entry.name),
    dexCount: archive.entries.filter((entry) => /^classes\d*\.dex$/.test(entry.name)).length,
    soFiles: archive.entries.filter((entry) => entry.name.endsWith(".so")).map((entry) => entry.name).slice(0, 40),
    manifest: readManifest(parsed.root),
    label: manifestEntry.name,
  };
  return { ok: true, info };
}

export type PermissionDiff = {
  onlyFirst: string[];
  onlySecond: string[];
  shared: string[];
  sdkNote: string;
  componentNote: string;
};

/** Compare the permission sets of two manifests. */
export function diffPermissions(first: ApkManifest, second: ApkManifest): PermissionDiff {
  const left = new Set(first.permissions);
  const right = new Set(second.permissions);
  const onlyFirst = first.permissions.filter((name) => !right.has(name));
  const onlySecond = second.permissions.filter((name) => !left.has(name));
  const shared = first.permissions.filter((name) => right.has(name));

  const describe = (label: string, manifest: ApkManifest): string =>
    `${label}: minSdk ${manifest.minSdk || "—"} / targetSdk ${manifest.targetSdk || "—"} / ${manifest.components.length} 个组件`;

  return {
    onlyFirst,
    onlySecond,
    shared,
    sdkNote: `${describe("左", first)}；${describe("右", second)}`,
    componentNote: `${first.components.length} → ${second.components.length}`,
  };
}
