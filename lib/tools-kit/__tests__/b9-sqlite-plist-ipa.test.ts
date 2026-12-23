import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { readIpa } from "../ipa";
import { flattenPlist, parsePlist, parsePlistXml, plistPath } from "../plist";
import { matchesAppId, readProvisioning } from "../provisioning";
import { readSchema, toSql } from "../sqlite";
import { buildZip } from "../zip";

const db = new Uint8Array(readFileSync(path.join(__dirname, "..", "__fixtures__", "sample-b40.db")));

const BPLIST_INFO =
  "YnBsaXN0MDDYAQIDBAUGBwgJCQoLDA4PEF8QE0NGQnVuZGxlRGlzcGxheU5hbWVfEBJDRkJ1bmRsZUV4ZWN1dGFibGVfEBJDRkJ1bmRsZUlkZW50aWZpZXJfEBpDRkJ1bmRsZVNob3J0VmVyc2lvblN0cmluZ18QGkNGQnVuZGxlU3VwcG9ydGVkUGxhdGZvcm1zXxAPQ0ZCdW5kbGVWZXJzaW9uXxAQTWluaW11bU9TVmVyc2lvbl5VSURldmljZUZhbWlseVlDcmFmdGlzbGVfEBFjb20uY3JhZnRpc2xlLmFwcFUyLjQuMaENWGlQaG9uZU9TUzI0MVQxNS4wohESEAEQAgAIABkALwBEAFkAdgCTAKUAuADHANEA5QDrAO0A9gD6AP8BAgEEAAAAAAAAAgEAAAAAAAAAEwAAAAAAAAAAAAAAAAAAAQY=";

const PROFILE_XML = `<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0"><dict>
  <key>Name</key><string>Craftisle AdHoc</string>
  <key>AppIDName</key><string>Craftisle</string>
  <key>CreationDate</key><date>2026-12-01T00:00:00Z</date>
  <key>ExpirationDate</key><date>2027-12-01T00:00:00Z</date>
  <key>TeamIdentifier</key><array><string>TEAM123456</string></array>
  <key>ProvisionedDevices</key><array><string>dev-1</string><string>dev-2</string></array>
  <key>Platform</key><array><string>iOS</string></array>
  <key>DeveloperCertificates</key><array><data>AAAA</data></array>
  <key>Entitlements</key><dict>
    <key>application-identifier</key><string>TEAM123456.com.craftisle.*</string>
    <key>get-task-allow</key><false/>
    <key>keychain-access-groups</key><array><string>TEAM123456.*</string></array>
  </dict>
</dict></plist>`;

function cms(xml: string): Uint8Array {
  const prefix = "0\u0082\u0003\u00f4\u0006\u0009\u002a\u0086\u0048\u0086\u00f7\u000d\u0001\u0007\u0002\u00a0";
  const suffix = "\u0000\u0000\u0000\u0000signed";
  return new TextEncoder().encode(prefix + xml + suffix);
}

const PROFILE = cms(PROFILE_XML);
const NOW = new Date("2026-12-23T00:00:00Z");

describe("sqlite", () => {
  it("reads the header and the schema", () => {
    const parsed = readSchema(db);
    expect(parsed.ok).toBe(true);
    if (!parsed.ok) return;
    expect(parsed.schema.pageSize).toBe(4096);
    expect(parsed.schema.encoding).toBe("UTF-8");
    expect(parsed.schema.tables.map((table) => table.name)).toEqual(["items"]);
    expect(parsed.schema.views.map((view) => view.name)).toEqual(["cheap"]);
    expect(parsed.schema.indexes.map((index) => index.name)).toEqual(["idx_items_name"]);
    expect(parsed.schema.issues).toEqual([]);
  });

  it("dumps rows with quotes, blobs and overflow text", () => {
    const dumped = toSql(db);
    expect(dumped.ok).toBe(true);
    if (!dumped.ok) return;
    const sql = dumped.dump.sql;
    expect(sql).toContain("BEGIN TRANSACTION;");
    expect(sql).toContain('CREATE TABLE items');
    expect(sql).toContain('INSERT INTO "items" VALUES');
    expect(sql).toContain("'widget'");
    expect(sql).toContain("'gizmo ''pro'''");
    expect(sql).toContain("X'00ff10'");
    expect(sql).toContain("X'deadbeef'");
    expect(sql).toContain("NULL");
    expect(sql).toContain("'x".repeat(1));
    expect(sql).toContain("x".repeat(4500));
    expect(sql).toContain("CREATE VIEW cheap");
    expect(sql).toContain("CREATE INDEX idx_items_name");
    expect(dumped.dump.tables).toEqual([{ name: "items", rows: 3, truncated: false }]);
    expect(sql.trim().endsWith("COMMIT;")).toBe(true);
  });

  it("refuses a file that is not a database", () => {
    const result = readSchema(new Uint8Array(200));
    expect(result.ok).toBe(false);
  });
});

describe("plist", () => {
  it("reads the XML dialect", () => {
    const parsed = parsePlistXml(PROFILE_XML);
    expect(parsed.ok).toBe(true);
    if (!parsed.ok) return;
    expect(plistPath(parsed.value, "Name")).toBe("Craftisle AdHoc");
    expect(plistPath(parsed.value, "Entitlements", "get-task-allow")).toBe(false);
    const flat = flattenPlist(parsed.value);
    expect(flat.some((entry) => entry.key === "TeamIdentifier.0" && entry.value === "TEAM123456")).toBe(true);
  });

  it("reads the binary dialect", () => {
    const parsed = parsePlist(new Uint8Array(Buffer.from(BPLIST_INFO, "base64")));
    expect(parsed.ok).toBe(true);
    if (!parsed.ok) return;
    expect(parsed.format).toBe("binary");
    expect(plistPath(parsed.value, "CFBundleIdentifier")).toBe("com.craftisle.app");
    expect(plistPath(parsed.value, "CFBundleShortVersionString")).toBe("2.4.1");
    expect(plistPath(parsed.value, "UIDeviceFamily", "1")).toBe(2);
  });

  it("rejects a plist with the wrong root", () => {
    expect(parsePlistXml("<html><body/></html>").ok).toBe(false);
  });
});

describe("provisioning", () => {
  it("reads the profile inside the CMS wrapper", () => {
    const parsed = readProvisioning(PROFILE, NOW);
    expect(parsed.ok).toBe(true);
    if (!parsed.ok) return;
    const info = parsed.info;
    expect(info.name).toBe("Craftisle AdHoc");
    expect(info.appIdName).toBe("Craftisle");
    expect(info.applicationIdentifier).toBe("TEAM123456.com.craftisle.*");
    expect(info.teamIdentifiers).toEqual(["TEAM123456"]);
    expect(info.devices).toBe(2);
    expect(info.certificates).toBe(1);
    expect(info.getTaskAllow).toBe(false);
    expect(info.expires).toBe("2027-12-01T00:00:00Z");
    expect(info.expired).toBe(false);
    expect(info.daysLeft).toBe(343);
    expect(info.shape).toBe("ad-hoc");
    expect(info.entitlements.some((entry) => entry.key === "application-identifier")).toBe(true);
  });

  it("flags an expired profile", () => {
    const expired = PROFILE_XML.replace("2027-12-01T00:00:00Z", "2026-01-01T00:00:00Z");
    const parsed = readProvisioning(cms(expired), NOW);
    expect(parsed.ok).toBe(true);
    if (!parsed.ok) return;
    expect(parsed.info.expired).toBe(true);
    expect(parsed.info.daysLeft).toBeLessThan(0);
  });

  it("matches wildcard and exact app ids", () => {
    expect(matchesAppId("TEAM123456.com.craftisle.*", "com.craftisle.app")).toBe(true);
    expect(matchesAppId("TEAM123456.com.craftisle.app", "com.craftisle.app")).toBe(true);
    expect(matchesAppId("TEAM123456.com.other.app", "com.craftisle.app")).toBe(false);
    expect(matchesAppId("", "com.craftisle.app")).toBe(false);
  });

  it("explains a file without a plist", () => {
    const parsed = readProvisioning(new TextEncoder().encode("not a profile"), NOW);
    expect(parsed.ok).toBe(false);
    if (!parsed.ok) expect(parsed.issues[0]).toContain("XML plist");
  });
});

describe("ipa", () => {
  const infoBytes = new Uint8Array(Buffer.from(BPLIST_INFO, "base64"));
  const ipa = buildZip([
    { name: "Payload/Craftisle.app/Info.plist", data: infoBytes },
    { name: "Payload/Craftisle.app/embedded.mobileprovision", data: PROFILE },
    { name: "Payload/Craftisle.app/Frameworks/Alamofire.framework/Alamofire", data: new Uint8Array([1, 2, 3]) },
    { name: "Payload/Craftisle.app/Frameworks/Alamofire.framework/Info.plist", data: new Uint8Array([4]) },
    { name: "Payload/Craftisle.app/libswiftCore.dylib", data: new Uint8Array([5]) },
    { name: "Payload/Craftisle.app/Assets.car", data: new Uint8Array([6]) },
  ]);

  it("reads the plist, frameworks and embedded profile", async () => {
    const parsed = await readIpa(ipa);
    expect(parsed.ok).toBe(true);
    if (!parsed.ok) return;
    const info = parsed.info;
    expect(info.appFolder).toBe("Payload/Craftisle.app");
    expect(info.bundleId).toBe("com.craftisle.app");
    expect(info.displayName).toBe("Craftisle");
    expect(info.version).toBe("2.4.1");
    expect(info.build).toBe("241");
    expect(info.minimumOs).toBe("15.0");
    expect(info.platforms).toEqual(["iPhoneOS"]);
    expect(info.deviceFamilies).toEqual(["iPhone", "iPad"]);
    expect(info.executable).toBe("Craftisle");
    expect(info.plistFormat).toBe("binary");
    expect(info.frameworks).toEqual(["Alamofire.framework"]);
    expect(info.dylibs).toEqual(["libswiftCore.dylib"]);
    expect(info.provisioning?.name).toBe("Craftisle AdHoc");
    expect(info.notes.some((note) => note.includes("2 台设备"))).toBe(true);
    expect(info.notes.some((note) => note.includes("不匹配"))).toBe(false);
  });

  it("reports a missing profile", async () => {
    const bare = buildZip([{ name: "Payload/Craftisle.app/Info.plist", data: infoBytes }]);
    const parsed = await readIpa(bare);
    expect(parsed.ok).toBe(true);
    if (!parsed.ok) return;
    expect(parsed.info.provisioning).toBeNull();
    expect(parsed.info.notes.some((note) => note.includes("embedded.mobileprovision"))).toBe(true);
  });

  it("rejects a zip without an app payload", async () => {
    const other = buildZip([{ name: "readme.txt", data: new TextEncoder().encode("x") }]);
    const parsed = await readIpa(other);
    expect(parsed.ok).toBe(false);
  });
});
