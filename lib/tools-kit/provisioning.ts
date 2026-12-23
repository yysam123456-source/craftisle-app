/**
 * iOS provisioning profiles. A .mobileprovision is a CMS (PKCS#7) envelope with
 * an XML plist inside; the plist is what actually decides whether an install
 * works, so that is what gets read here.
 */

import { flattenPlist, isoDate, parsePlist, plistPath, type PlistValue } from "./plist";

export type ProvisioningInfo = {
  name: string;
  appIdName: string;
  applicationIdentifier: string;
  teamIdentifiers: string[];
  created: string;
  expires: string;
  expired: boolean;
  daysLeft: number | null;
  devices: number | null;
  provisionsAllDevices: boolean;
  getTaskAllow: boolean;
  platforms: string[];
  certificates: number;
  entitlements: { key: string; value: string }[];
  format: "xml";
  shape: "app-store" | "ad-hoc" | "development" | "enterprise" | "unknown";
};

const empty: ProvisioningInfo = {
  name: "",
  appIdName: "",
  applicationIdentifier: "",
  teamIdentifiers: [],
  created: "",
  expires: "",
  expired: false,
  daysLeft: null,
  devices: null,
  provisionsAllDevices: false,
  getTaskAllow: false,
  platforms: [],
  certificates: 0,
  entitlements: [],
  format: "xml",
  shape: "unknown",
};

const asString = (value: PlistValue | undefined): string => (typeof value === "string" ? value : "");

/** Pull the profile plist out of the CMS envelope. */
function extractPlist(bytes: Uint8Array): string | null {
  const text = new TextDecoder("latin1").decode(bytes);
  const start = text.indexOf("<plist");
  const end = text.lastIndexOf("</plist>");
  if (start === -1 || end === -1 || end < start) return null;
  return text.slice(start, end + "</plist>".length);
}

export function readProvisioning(bytes: Uint8Array, now: Date = new Date()): { ok: true; info: ProvisioningInfo } | { ok: false; issues: string[] } {
  const xml = extractPlist(bytes);
  if (!xml) {
    return {
      ok: false,
      issues: [
        "这个文件里没有找到 XML plist。.mobileprovision 是 CMS 封装，正常都带一段 XML；若在 Xcode 里看到的是二进制 plist，需要先用 security cms -D 导出。",
      ],
    };
  }

  const parsed = parsePlist(new TextEncoder().encode(xml));
  if (!parsed.ok) return { ok: false, issues: parsed.issues };
  const value = parsed.value;

  const info: ProvisioningInfo = { ...empty };
  info.name = asString(plistPath(value, "Name"));
  info.appIdName = asString(plistPath(value, "AppIDName"));
  info.created = dateText(plistPath(value, "CreationDate"));
  info.expires = dateText(plistPath(value, "ExpirationDate"));

  const teams = plistPath(value, "TeamIdentifier");
  info.teamIdentifiers = Array.isArray(teams) ? teams.map((team) => String(team)) : [];

  const platforms = plistPath(value, "Platform");
  info.platforms = Array.isArray(platforms) ? platforms.map((platform) => String(platform)) : [];

  const devices = plistPath(value, "ProvisionedDevices");
  info.devices = Array.isArray(devices) ? devices.length : null;

  info.provisionsAllDevices = plistPath(value, "ProvisionsAllDevices") === true;

  const certificates = plistPath(value, "DeveloperCertificates");
  info.certificates = Array.isArray(certificates) ? certificates.length : 0;

  const entitlements = plistPath(value, "Entitlements");
  if (entitlements !== undefined) {
    info.entitlements = flattenPlist(entitlements);
    info.applicationIdentifier = asString(plistPath(entitlements, "application-identifier"));
    const taskAllow = plistPath(entitlements, "get-task-allow");
    info.getTaskAllow = taskAllow === true;
  }

  const expiresAt = new Date(info.expires || "");
  if (!Number.isNaN(expiresAt.getTime())) {
    info.expired = expiresAt.getTime() < now.getTime();
    info.daysLeft = Math.round((expiresAt.getTime() - now.getTime()) / 86400000);
  }

  info.shape = info.provisionsAllDevices
    ? "enterprise"
    : info.devices !== null
      ? info.getTaskAllow
        ? "development"
        : "ad-hoc"
      : info.getTaskAllow
        ? "development"
        : "app-store";

  return { ok: true, info };
}

function dateText(value: PlistValue | undefined): string {
  if (value instanceof Date) return isoDate(value);
  return typeof value === "string" ? value : "";
}

/** `TEAMID.com.example.app` matches `com.example.app`; a trailing `*` is a wildcard. */
export function matchesAppId(applicationIdentifier: string, bundleId: string): boolean {
  if (!applicationIdentifier || !bundleId) return false;
  const pattern = applicationIdentifier.includes(".") ? applicationIdentifier.split(".").slice(1).join(".") : applicationIdentifier;
  if (pattern === bundleId) return true;
  if (pattern.endsWith("*")) return bundleId.startsWith(pattern.slice(0, -1));
  return false;
}

export function describeShape(shape: ProvisioningInfo["shape"]): string {
  switch (shape) {
    case "app-store":
      return "App Store 分发（无设备列表）";
    case "ad-hoc":
      return "Ad Hoc 分发（限定设备）";
    case "development":
      return "开发调试（get-task-allow）";
    case "enterprise":
      return "企业内部分发（ProvisionsAllDevices）";
    default:
      return "未识别";
  }
}
