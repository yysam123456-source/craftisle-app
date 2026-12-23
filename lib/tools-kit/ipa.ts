/**
 * An .ipa is a zip with Payload/App.app/Info.plist inside. Read the plist, the
 * embedded provisioning profile and the framework list, and say what would stop
 * the install — expired profile, wrong App ID, debug entitlement in a release.
 */

import { unzip } from "./apk";
import { parsePlist, plistPath, type PlistValue } from "./plist";
import { matchesAppId, readProvisioning, type ProvisioningInfo } from "./provisioning";

export type IpaInfo = {
  appFolder: string;
  bundleId: string;
  displayName: string;
  version: string;
  build: string;
  minimumOs: string;
  platforms: string[];
  deviceFamilies: string[];
  executable: string;
  entryCount: number;
  frameworks: string[];
  dylibs: string[];
  provisioning: ProvisioningInfo | null;
  notes: string[];
  plistFormat: "xml" | "binary";
};

const text = (value: PlistValue | undefined): string => (typeof value === "string" ? value : typeof value === "number" ? String(value) : "");

const FAMILY: Record<string, string> = { "1": "iPhone", "2": "iPad", "3": "Apple TV", "6": "Apple Watch", "7": "Vision" };

export async function readIpa(bytes: Uint8Array): Promise<{ ok: true; info: IpaInfo } | { ok: false; issues: string[] }> {
  const archive = await unzip(bytes);
  if (!archive.ok) return archive;

  const infoEntry = archive.entries.find((entry) => /^Payload\/[^/]+\.app\/Info\.plist$/.test(entry.name));
  if (!infoEntry) {
    return { ok: false, issues: ["这个 zip 里没有 Payload/*.app/Info.plist，确认是 .ipa 而不是 .apk 或普通压缩包。"] };
  }

  const parsed = parsePlist(infoEntry.data);
  if (!parsed.ok) return { ok: false, issues: parsed.issues };
  const plist = parsed.value;
  const appFolder = infoEntry.name.replace(/\/Info\.plist$/, "");

  const notes: string[] = [];
  const bundleId = text(plistPath(plist, "CFBundleIdentifier"));
  const families = plistPath(plist, "UIDeviceFamily");
  const platforms = plistPath(plist, "CFBundleSupportedPlatforms");

  const info: IpaInfo = {
    appFolder,
    bundleId,
    displayName: text(plistPath(plist, "CFBundleDisplayName")) || text(plistPath(plist, "CFBundleName")),
    version: text(plistPath(plist, "CFBundleShortVersionString")),
    build: text(plistPath(plist, "CFBundleVersion")),
    minimumOs: text(plistPath(plist, "MinimumOSVersion")),
    platforms: Array.isArray(platforms) ? platforms.map(String) : [],
    deviceFamilies: Array.isArray(families) ? families.map((family) => FAMILY[String(family)] ?? String(family)) : [],
    executable: text(plistPath(plist, "CFBundleExecutable")),
    entryCount: archive.entries.length,
    frameworks: [],
    dylibs: [],
    provisioning: null,
    notes,
    plistFormat: parsed.format,
  };

  const frameworks = new Set<string>();
  const dylibs = new Set<string>();
  for (const entry of archive.entries) {
    const framework = /\/Frameworks\/([^/]+\.framework)\//.exec(entry.name);
    if (framework) frameworks.add(framework[1]);
    if (entry.name.endsWith(".dylib") && entry.name.startsWith(appFolder)) dylibs.add(entry.name.slice(appFolder.length + 1));
  }
  info.frameworks = [...frameworks].sort();
  info.dylibs = [...dylibs].sort();

  const profileEntry = archive.entries.find((entry) => entry.name === `${appFolder}/embedded.mobileprovision`);
  if (!profileEntry) {
    notes.push("包内没有 embedded.mobileprovision —— 说明是 App Store 分发的包，或者是被重新签名的包。");
  } else {
    const profile = readProvisioning(profileEntry.data);
    if (!profile.ok) {
      notes.push(`内嵌描述文件读不出来：${profile.issues[0]}`);
    } else {
      info.provisioning = profile.info;
      if (profile.info.expired) notes.push(`描述文件已于 ${profile.info.expires} 过期，装不上真机。`);
      else if (profile.info.daysLeft !== null && profile.info.daysLeft <= 30) notes.push(`描述文件还有 ${profile.info.daysLeft} 天过期，记得换。`);
      if (bundleId && profile.info.applicationIdentifier && !matchesAppId(profile.info.applicationIdentifier, bundleId)) {
        notes.push(`描述文件的 App ID（${profile.info.applicationIdentifier}）与包内 Bundle ID（${bundleId}）不匹配，安装会失败。`);
      }
      if (profile.info.getTaskAllow && !profile.info.provisionsAllDevices) {
        notes.push("描述文件带 get-task-allow，是调试签名，不适合对外分发。");
      }
      if (profile.info.devices !== null) notes.push(`描述文件绑定了 ${profile.info.devices} 台设备（Ad Hoc / 开发），新设备需要重新生成 profile。`);
    }
  }

  if (!bundleId) notes.push("Info.plist 里没有 CFBundleIdentifier，这个包不完整。");
  return { ok: true, info };
}
