import { deflateRawSync } from "node:zlib";
import { describe, expect, it } from "vitest";
import { diffPermissions, parseAxml, readApk, readManifest, unzip, type ApkManifest } from "../apk";
import { parseMapping, retrace } from "../retrace";
import { canvasSize, DEFAULT_TIMING, layoutTiming, parseWaves } from "../timing";
import { crc32 } from "../zip";

class Writer {
  bytes: number[] = [];

  u8(value: number): void {
    this.bytes.push(value & 0xff);
  }

  u16(value: number): void {
    this.u8(value);
    this.u8(value >>> 8);
  }

  u32(value: number): void {
    this.u16(value & 0xffff);
    this.u16(value >>> 16);
  }

  raw(data: Uint8Array | number[]): void {
    for (const byte of data) this.bytes.push(byte);
  }

  get size(): number {
    return this.bytes.length;
  }

  patch(at: number, value: number): void {
    this.bytes[at] = value & 0xff;
    this.bytes[at + 1] = (value >>> 8) & 0xff;
    this.bytes[at + 2] = (value >>> 16) & 0xff;
    this.bytes[at + 3] = (value >>> 24) & 0xff;
  }

  toBytes(): Uint8Array {
    return new Uint8Array(this.bytes);
  }
}

type AxmlAttr = { name: string; value: string; kind?: "str" | "int" | "bool" };
type AxmlEl = { name: string; attrs: AxmlAttr[]; children?: AxmlEl[] };

function buildAxml(root: AxmlEl): Uint8Array {
  const strings: string[] = [];
  const intern = (value: string): number => {
    const existing = strings.indexOf(value);
    if (existing !== -1) return existing;
    strings.push(value);
    return strings.length - 1;
  };
  const collect = (el: AxmlEl): void => {
    intern(el.name);
    for (const attr of el.attrs) intern(attr.name);
    for (const attr of el.attrs) if ((attr.kind ?? "str") === "str") intern(attr.value);
    el.children?.forEach(collect);
  };
  collect(root);

  const w = new Writer();
  w.u16(0x0003);
  w.u16(8);
  const sizeAt = w.size;
  w.u32(0);

  const poolStart = w.size;
  w.u16(0x0001);
  w.u16(28);
  const poolSizeAt = w.size;
  w.u32(0);
  w.u32(strings.length);
  w.u32(0);
  w.u32(0);
  const stringsStart = 28 + strings.length * 4;
  w.u32(stringsStart);
  w.u32(0);
  for (let index = 0; index < strings.length; index += 1) w.u32(0);

  const offsets: number[] = [];
  for (const value of strings) {
    offsets.push(w.size - poolStart - stringsStart);
    w.u16(value.length);
    for (const char of value) w.u16(char.charCodeAt(0));
    w.u16(0);
    while ((w.size - poolStart) % 4 !== 0) w.u8(0);
  }
  offsets.forEach((offset, index) => w.patch(poolStart + 28 + index * 4, offset));
  w.patch(poolSizeAt, w.size - poolStart);

  const emit = (el: AxmlEl): void => {
    const startAt = w.size;
    w.u16(0x0102);
    w.u16(16);
    const elementSizeAt = w.size;
    w.u32(0);
    w.u32(0xffffffff);
    w.u32(0xffffffff);
    w.u32(0xffffffff);
    w.u32(intern(el.name));
    w.u16(20);
    w.u16(20);
    w.u16(el.attrs.length);
    w.u16(0);
    w.u16(0);
    w.u16(0);
    for (const attr of el.attrs) {
      const kind = attr.kind ?? "str";
      w.u32(0xffffffff);
      w.u32(intern(attr.name));
      if (kind === "str") {
        const index = intern(attr.value);
        w.u32(index);
        w.u16(8);
        w.u8(0);
        w.u8(3);
        w.u32(index);
      } else if (kind === "int") {
        w.u32(0xffffffff);
        w.u16(8);
        w.u8(0);
        w.u8(0x10);
        w.u32(Number(attr.value));
      } else {
        w.u32(0xffffffff);
        w.u16(8);
        w.u8(0);
        w.u8(0x12);
        w.u32(attr.value === "true" ? 1 : 0);
      }
    }
    w.patch(elementSizeAt, w.size - startAt);
    el.children?.forEach(emit);

    const endAt = w.size;
    w.u16(0x0103);
    w.u16(16);
    w.u32(24);
    w.u32(0xffffffff);
    w.u32(0xffffffff);
    w.u32(0xffffffff);
    w.u32(intern(el.name));
    w.patch(endAt + 4, 24);
  };
  emit(root);
  w.patch(sizeAt, w.size);
  return w.toBytes();
}

function buildZip(entries: { name: string; data: Uint8Array; deflate?: boolean }[]): Uint8Array {
  const w = new Writer();
  const rows: { offset: number; name: string; crc: number; compressed: number; raw: number; method: number }[] = [];

  for (const entry of entries) {
    const nameBytes = [...Buffer.from(entry.name, "utf8")];
    const crc = crc32(entry.data);
    const method = entry.deflate ? 8 : 0;
    const payload = entry.deflate ? new Uint8Array(deflateRawSync(Buffer.from(entry.data))) : entry.data;
    const offset = w.size;
    w.u32(0x04034b50);
    w.u16(20);
    w.u16(0);
    w.u16(method);
    w.u16(0);
    w.u16(0);
    w.u32(crc);
    w.u32(payload.length);
    w.u32(entry.data.length);
    w.u16(nameBytes.length);
    w.u16(0);
    w.raw(nameBytes);
    w.raw(payload);
    rows.push({ offset, name: entry.name, crc, compressed: payload.length, raw: entry.data.length, method });
  }

  const cdStart = w.size;
  for (const row of rows) {
    const nameBytes = [...Buffer.from(row.name, "utf8")];
    w.u32(0x02014b50);
    w.u16(20);
    w.u16(20);
    w.u16(0);
    w.u16(row.method);
    w.u16(0);
    w.u16(0);
    w.u32(row.crc);
    w.u32(row.compressed);
    w.u32(row.raw);
    w.u16(nameBytes.length);
    w.u16(0);
    w.u16(0);
    w.u16(0);
    w.u16(0);
    w.u32(0);
    w.u32(row.offset);
    w.raw(nameBytes);
  }
  w.u32(0x06054b50);
  w.u16(0);
  w.u16(0);
  w.u16(rows.length);
  w.u16(rows.length);
  w.u32(w.size - cdStart);
  w.u32(cdStart);
  w.u16(0);
  return w.toBytes();
}

const MANIFEST: AxmlEl = {
  name: "manifest",
  attrs: [
    { name: "package", value: "com.demo.app" },
    { name: "versionCode", value: "3", kind: "int" },
    { name: "versionName", value: "1.2" },
  ],
  children: [
    {
      name: "uses-sdk",
      attrs: [
        { name: "minSdkVersion", value: "21", kind: "int" },
        { name: "targetSdkVersion", value: "33", kind: "int" },
      ],
    },
    { name: "uses-permission", attrs: [{ name: "name", value: "android.permission.RECORD_AUDIO" }] },
    { name: "uses-permission", attrs: [{ name: "name", value: "android.permission.CAMERA" }] },
    { name: "uses-permission", attrs: [{ name: "name", value: "android.permission.CAMERA" }] },
    {
      name: "application",
      attrs: [
        { name: "label", value: "Demo" },
        { name: "debuggable", value: "true", kind: "bool" },
        { name: "allowBackup", value: "false", kind: "bool" },
      ],
      children: [
        { name: "activity", attrs: [{ name: "name", value: ".Main" }, { name: "exported", value: "true", kind: "bool" }] },
        { name: "service", attrs: [{ name: "name", value: ".Sync" }] },
      ],
    },
  ],
};

describe("retrace", () => {
  const mappingText = [
    "com.demo.MainActivity -> a.a:",
    '    # {"id":"sourceFile","fileName":"MainActivity.kt"}',
    "    10:20:void onCreate():10:20 -> b",
    "    1:3:void render(android.view.View):30:40 -> c",
    "    java.lang.String template -> d",
  ].join("\n");

  it("counts classes, members and line ranges", () => {
    const mapping = parseMapping(mappingText);
    expect(mapping.classCount).toBe(1);
    expect(mapping.memberCount).toBe(3);
    expect(mapping.lineCount).toBe(2);
    const entry = mapping.classes.get("a.a")!;
    expect(entry.original).toBe("com.demo.MainActivity");
    expect(entry.sourceFile).toBe("MainActivity.kt");
    expect(entry.members.map((member) => member.obfuscated)).toEqual(["b", "c", "d"]);
  });

  it("keeps both prefixes of a ranged member", () => {
    const mapping = parseMapping(mappingText);
    const render = mapping.classes.get("a.a")!.members.find((member) => member.obfuscated === "c")!;
    expect(render.original).toBe("void render(android.view.View)");
    expect(render.originalName).toBe("render");
    expect(render.lines).toEqual([{ start: 1, end: 3, originalStart: 30, originalEnd: 40 }]);
  });

  it("maps a frame back to the original method and line", () => {
    const mapping = parseMapping(mappingText);
    const result = retrace("java.lang.NullPointerException\n\tat a.a.b(SourceFile:15)", mapping);
    expect(result.mapped).toBe(1);
    expect(result.total).toBe(2);
    expect(result.frames[1].text.trim()).toBe("at com.demo.MainActivity.onCreate(SourceFile:15)");
    expect(result.frames[1].lineNote).toContain("行 15 → 15");
  });

  it("interpolates a line inside a range", () => {
    const mapping = parseMapping(mappingText);
    const result = retrace("\tat a.a.c(Main.kt:2)", mapping);
    expect(result.frames[0].text.trim()).toBe("at com.demo.MainActivity.render(Main.kt:35)");
  });

  it("leaves frames for unknown classes untouched", () => {
    const mapping = parseMapping(mappingText);
    const raw = "\tat q.unknown.z(Unk.kt:9)";
    const result = retrace(raw, mapping);
    expect(result.mapped).toBe(0);
    expect(result.frames[0].text).toBe(raw);
    expect(result.frames[0].mapped).toBe(false);
  });

  it("keeps a native frame without inventing a line", () => {
    const mapping = parseMapping(mappingText);
    const result = retrace("\tat a.a.b(Native Method)", mapping);
    expect(result.frames[0].text.trim()).toBe("at com.demo.MainActivity.onCreate(Native Method)");
    expect(result.frames[0].lineNote).toContain("void onCreate()");
  });
});

describe("timing", () => {
  it("expands repeat markers and shares the widest row", () => {
    const doc = parseWaves("CLK: 01_01\nD: 0_1_0");
    expect(doc.cells).toBe(5);
    expect(doc.waves[0].levels).toEqual(["0", "1", "1", "0", "1"]);
    expect(doc.waves[1].levels).toEqual(["0", "0", "1", "1", "0"]);
    expect(doc.issues).toEqual([]);
  });

  it("reports ragged rows and unknown symbols", () => {
    const doc = parseWaves("A: 012\nB: 0_");
    expect(doc.cells).toBe(3);
    expect(doc.waves[0].levels).toEqual(["0", "1", "x"]);
    expect(doc.issues.some((issue) => issue.includes("不认识的符号"))).toBe(true);
    expect(doc.issues.some((issue) => issue.includes("有 2 格"))).toBe(true);
    expect(doc.waves[1].levels).toEqual(["0", "0"]);
  });

  it("flags lines without a colon", () => {
    const doc = parseWaves("CLK 0101");
    expect(doc.waves).toEqual([]);
    expect(doc.issues[0]).toContain("缺少冒号");
  });

  it("explains an empty document", () => {
    expect(parseWaves("  \n").issues[0]).toContain("还没有波形");
  });

  it("computes the canvas from the largest wave", () => {
    const doc = { waves: [{ name: "CLK", levels: ["0", "1", "0", "1"] as const }], cells: 4, issues: [] };
    const layout = layoutTiming(doc as never, DEFAULT_TIMING);
    expect(layout.width).toBe(280);
    expect(layout.height).toBe(116);
    expect(layout.left).toBe(120);
    expect(layout.top).toBe(36);
  });

  it("keeps a tiny diagram legible", () => {
    const size = canvasSize({ waves: [{ name: "A", levels: ["1"] as const }], cells: 1, issues: [] } as never, DEFAULT_TIMING);
    expect(size.width).toBe(420);
    expect(size.height).toBe(160);
  });
});

describe("apk", () => {
  const manifestBytes = buildAxml(MANIFEST);

  it("reads stored and deflated entries", async () => {
    const zip = buildZip([
      { name: "AndroidManifest.xml", data: manifestBytes, deflate: true },
      { name: "res/nothing.txt", data: new TextEncoder().encode("hi") },
    ]);
    const result = await unzip(zip);
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.entries.map((entry) => entry.name)).toEqual(["AndroidManifest.xml", "res/nothing.txt"]);
    expect(result.entries[0].method).toBe(8);
    expect([...result.entries[0].data]).toEqual([...manifestBytes]);
    expect(new TextDecoder().decode(result.entries[1].data)).toBe("hi");
  });

  it("rejects something that is not a zip", async () => {
    const result = await unzip(new Uint8Array([1, 2, 3, 4]));
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.issues[0]).toContain("中央目录");
  });

  it("rejects a non-AXML payload", () => {
    const result = parseAxml(new Uint8Array([0, 0, 0, 0, 0, 0, 0, 0]));
    expect(result.ok).toBe(false);
  });

  it("decodes package, SDK levels, permissions and components", () => {
    const parsed = parseAxml(manifestBytes);
    expect(parsed.ok).toBe(true);
    if (!parsed.ok) return;
    const manifest = readManifest(parsed.root);
    expect(manifest.packageName).toBe("com.demo.app");
    expect(manifest.versionCode).toBe("3");
    expect(manifest.versionName).toBe("1.2");
    expect(manifest.minSdk).toBe("21");
    expect(manifest.targetSdk).toBe("33");
    expect(manifest.label).toBe("Demo");
    expect(manifest.debuggable).toBe(true);
    expect(manifest.allowBackup).toBe("false");
    expect(manifest.permissions).toEqual(["android.permission.CAMERA", "android.permission.RECORD_AUDIO"]);
    expect(manifest.components).toEqual([
      { kind: "activity", name: ".Main", exported: "true" },
      { kind: "service", name: ".Sync", exported: "" },
    ]);
  });

  it("reads a whole APK", async () => {
    const zip = buildZip([
      { name: "AndroidManifest.xml", data: manifestBytes, deflate: true },
      { name: "classes.dex", data: new Uint8Array([0x64, 0x65, 0x78]) },
      { name: "classes2.dex", data: new Uint8Array([0x64, 0x65, 0x78, 0x32]) },
      { name: "lib/arm64-v8a/libnative.so", data: new Uint8Array([0x7f, 0x45, 0x4c, 0x46]), deflate: true },
    ]);
    const result = await readApk(zip);
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.info.entryCount).toBe(4);
    expect(result.info.dexCount).toBe(2);
    expect(result.info.classes).toEqual(["classes.dex", "classes2.dex"]);
    expect(result.info.soFiles).toEqual(["lib/arm64-v8a/libnative.so"]);
    expect(result.info.manifest.packageName).toBe("com.demo.app");
  });

  it("says so when the manifest is missing", async () => {
    const zip = buildZip([{ name: "readme.txt", data: new TextEncoder().encode("x") }]);
    const result = await readApk(zip);
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.issues[0]).toContain("AndroidManifest.xml");
  });

  it("diffs two permission sets", () => {
    const base: ApkManifest = {
      packageName: "a",
      versionName: "1",
      versionCode: "1",
      minSdk: "21",
      targetSdk: "33",
      label: "",
      debuggable: false,
      allowBackup: "",
      permissions: ["CAMERA", "RECORD_AUDIO"],
      features: [],
      components: [],
      sdkOrder: "",
    };
    const diff = diffPermissions(base, { ...base, permissions: ["CAMERA", "LOCATION"], minSdk: "24", components: [] });
    expect(diff.onlyFirst).toEqual(["RECORD_AUDIO"]);
    expect(diff.onlySecond).toEqual(["LOCATION"]);
    expect(diff.shared).toEqual(["CAMERA"]);
    expect(diff.sdkNote).toContain("minSdk 24");
  });
});
