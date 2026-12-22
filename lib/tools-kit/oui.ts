/**
 * MAC address reading for the B7 family: the address bits, the OUI, and a
 * curated prefix table for the vendors people actually meet.
 *
 * Every prefix below was checked against a vendor lookup service when the table
 * was built, so the name beside a prefix is the registered holder rather than a
 * guess. The table is still small on purpose: a miss means "not in this table",
 * not "no vendor exists", and each tool says so where it matters.
 */

import { fail, ok, type ToolOutcome } from "./types";

export type BlockType = "MA-L" | "MA-M" | "MA-S";

export type OuiEntry = { prefix: string; vendor: string };

/** 24-bit assignments (MA-L), verified against a vendor lookup service. */
const TABLE: OuiEntry[] = [
  { prefix: "0000.0c", vendor: "Cisco Systems" },
  { prefix: "0001.42", vendor: "Cisco Systems" },
  { prefix: "0001.63", vendor: "Cisco Systems" },
  { prefix: "0002.b3", vendor: "Intel Corporation" },
  { prefix: "0003.93", vendor: "Apple" },
  { prefix: "0004.20", vendor: "Slim Devices" },
  { prefix: "0005.69", vendor: "VMware" },
  { prefix: "000c.29", vendor: "VMware" },
  { prefix: "000c.41", vendor: "Cisco-Linksys" },
  { prefix: "000d.3a", vendor: "Microsoft Corp." },
  { prefix: "000e.c6", vendor: "ASIX ELECTRONICS CORP." },
  { prefix: "000f.66", vendor: "Cisco-Linksys" },
  { prefix: "0011.22", vendor: "CIMSYS" },
  { prefix: "0013.72", vendor: "Dell" },
  { prefix: "0014.22", vendor: "Dell" },
  { prefix: "0015.5d", vendor: "Microsoft Corporation" },
  { prefix: "0016.3e", vendor: "Xensource" },
  { prefix: "0017.f2", vendor: "Apple" },
  { prefix: "0018.8b", vendor: "Dell" },
  { prefix: "001a.11", vendor: "Google" },
  { prefix: "001b.21", vendor: "Intel" },
  { prefix: "001c.42", vendor: "Parallels" },
  { prefix: "001d.09", vendor: "Dell" },
  { prefix: "001e.c9", vendor: "Dell" },
  { prefix: "001f.5b", vendor: "Apple" },
  { prefix: "0021.5a", vendor: "Hewlett Packard" },
  { prefix: "0022.48", vendor: "Microsoft Corporation" },
  { prefix: "0023.12", vendor: "Apple" },
  { prefix: "0024.7e", vendor: "Universal Global Scientific" },
  { prefix: "0025.00", vendor: "Apple" },
  { prefix: "0025.90", vendor: "Super Micro Computer" },
  { prefix: "0026.b9", vendor: "Dell" },
  { prefix: "0026.bb", vendor: "Apple" },
  { prefix: "0030.48", vendor: "Super Micro Computer" },
  { prefix: "0050.56", vendor: "VMware" },
  { prefix: "0050.f2", vendor: "MICROSOFT CORP." },
  { prefix: "00a0.98", vendor: "NetApp" },
  { prefix: "00e0.4c", vendor: "REALTEK SEMICONDUCTOR CORP." },
  { prefix: "04d4.c4", vendor: "ASUSTek COMPUTER INC." },
  { prefix: "0800.27", vendor: "PCS Systemtechnik" },
  { prefix: "0800.2b", vendor: "Digital Equipment" },
  { prefix: "0800.37", vendor: "Fujifilm Business Innovation" },
  { prefix: "0c4d.e9", vendor: "Apple" },
  { prefix: "0c9a.42", vendor: "FN-Link" },
  { prefix: "101f.74", vendor: "Hewlett Packard" },
  { prefix: "104a.7d", vendor: "Intel" },
  { prefix: "14cc.20", vendor: "TP-Link" },
  { prefix: "18b4.30", vendor: "Nest Labs" },
  { prefix: "1c1a.c0", vendor: "Apple" },
  { prefix: "20c9.d0", vendor: "Apple" },
  { prefix: "24a0.74", vendor: "Apple" },
  { prefix: "28c6.8e", vendor: "NETGEAR" },
  { prefix: "2c4d.54", vendor: "ASUSTek COMPUTER INC." },
  { prefix: "30f7.c5", vendor: "Apple" },
  { prefix: "34c9.3d", vendor: "Intel" },
  { prefix: "3c22.fb", vendor: "Apple" },
  { prefix: "3c5a.b4", vendor: "Google" },
  { prefix: "40a6.b7", vendor: "Intel" },
  { prefix: "44d8.84", vendor: "Apple" },
  { prefix: "4c32.75", vendor: "Apple" },
  { prefix: "5017.ff", vendor: "Cisco Systems" },
  { prefix: "54e1.ad", vendor: "LCFC" },
  { prefix: "5c51.4f", vendor: "Intel" },
  { prefix: "60f8.1d", vendor: "Apple" },
  { prefix: "64b9.e8", vendor: "Apple" },
  { prefix: "68a8.6d", vendor: "Apple" },
  { prefix: "6c40.08", vendor: "Apple" },
  { prefix: "7010.6f", vendor: "Hewlett Packard Enterprise" },
  { prefix: "70cd.60", vendor: "Apple" },
  { prefix: "78ca.04", vendor: "Nokia" },
  { prefix: "7c11.be", vendor: "Apple" },
  { prefix: "7cd1.c3", vendor: "Apple" },
  { prefix: "84f3.eb", vendor: "Espressif" },
  { prefix: "88e9.fe", vendor: "Apple" },
  { prefix: "8c85.90", vendor: "Apple" },
  { prefix: "98e0.d9", vendor: "Apple" },
  { prefix: "a4c3.61", vendor: "Apple" },
  { prefix: "acbc.32", vendor: "Apple" },
  { prefix: "b0be.76", vendor: "TP-Link" },
  { prefix: "b8e8.56", vendor: "Apple" },
  { prefix: "bc92.6b", vendor: "Apple" },
  { prefix: "c0a5.3e", vendor: "Apple" },
  { prefix: "c4b3.01", vendor: "Apple" },
  { prefix: "d050.99", vendor: "ASRock" },
  { prefix: "d4f4.6f", vendor: "Apple" },
  { prefix: "d830.62", vendor: "Apple" },
  { prefix: "dc2b.2a", vendor: "Apple" },
  { prefix: "e0ac.cb", vendor: "Apple" },
  { prefix: "e4ce.8f", vendor: "Apple" },
  { prefix: "f018.98", vendor: "Apple" },
  { prefix: "f0db.f8", vendor: "Apple" },
  { prefix: "f4f5.d8", vendor: "Google" },
  { prefix: "f8ff.c2", vendor: "Apple" },
  { prefix: "fc25.3f", vendor: "Apple" },
  { prefix: "fcfb.fb", vendor: "Cisco Systems" },
];

/**
 * Locally administered prefixes used by virtualisation software. These are not
 * IEEE assignments: the local bit is set, which is exactly why a registry
 * lookup refuses them. They are listed so a virtual NIC is named rather than
 * reported as an unknown vendor.
 */
const LOCAL: { prefix: string; software: string }[] = [
  { prefix: "5254.00", software: "QEMU/KVM default prefix" },
  { prefix: "0a00.27", software: "VirtualBox host-only adapter" },
];

export type MacKind = {
  canonical: string;
  hex: string;
  oui: string;
  nic: string;
  multicast: boolean;
  local: boolean;
  entries: OuiEntry[];
  vendor: string | null;
  localSoftware: string | null;
  block: BlockType | null;
  randomised: boolean;
  warnings: string[];
};

/** Hex digits only, lower case. */
const digitsOf = (input: string): string => input.replace(/[^0-9a-fA-F]/g, "").toLowerCase();

/** Dotted notation used by the registry files, e.g. 001a.11. */
const toDotted = (hex: string): string => hex.match(/.{1,4}/g)!.join(".");

/** Parse a MAC in any common notation and describe what the bits mean. */
export function describeMac(input: string): ToolOutcome<MacKind> {
  const hex = digitsOf(input);
  if (hex.length === 0) return fail("No hexadecimal digits found.");
  if (hex.length === 16) {
    return fail("That is a 64-bit identifier (EUI-64), not a 48-bit MAC. Strip the middle ff:fe to get the MAC.");
  }
  if (hex.length !== 12) {
    return fail(`A MAC address has 12 hex digits; that input has ${hex.length}.`);
  }
  if (/^0+$/.test(hex)) return fail("All zeroes is not an address.");
  if (/^f{12}$/.test(hex)) return fail("All ones is the broadcast address, not a device address.");

  const first = parseInt(hex.slice(0, 2), 16);
  const multicast = (first & 0x01) === 1;
  const local = (first & 0x02) === 2;

  const entries = local ? [] : TABLE.filter((entry) => hex.startsWith(entry.prefix.replace(/\./g, "")));
  const best = entries[0] ?? null;
  const localHit = local ? LOCAL.find((entry) => hex.startsWith(entry.prefix.replace(/\./g, ""))) ?? null : null;

  const warnings: string[] = [];
  if (local) {
    warnings.push(
      localHit
        ? `The locally-administered bit is set and this is the ${localHit.software} prefix, so no vendor assigned it.`
        : "The locally-administered bit is set: this address was assigned by software (a VM, a random MAC, or a privacy feature), not by a vendor.",
    );
  }
  if (multicast) warnings.push("The group bit is set, so this is a multicast or broadcast address rather than a single interface.");

  return ok({
    canonical: hex.match(/.{2}/g)!.join(":"),
    hex,
    oui: toDotted(hex.slice(0, 6)),
    nic: hex.slice(6),
    multicast,
    local,
    entries,
    vendor: best?.vendor ?? null,
    localSoftware: localHit?.software ?? null,
    block: best ? "MA-L" : null,
    randomised: local,
    warnings,
  });
}

/** Look up a prefix or a vendor name; returns matches from the curated table. */
export function lookupPrefixes(query: string): ToolOutcome<OuiEntry[]> {
  const text = query.trim();
  if (text === "") return fail("Enter a prefix or a vendor name.");
  const digits = digitsOf(text);
  if (digits.length >= 6) {
    const matches = TABLE.filter((entry) => {
      const prefix = entry.prefix.replace(/\./g, "");
      return digits.startsWith(prefix) || prefix.startsWith(digits);
    });
    const software = LOCAL.filter((entry) => entry.prefix.replace(/\./g, "").startsWith(digits.slice(0, 6)));
    const merged = [...matches, ...software.map((entry) => ({ prefix: entry.prefix, vendor: entry.software }))];
    return merged.length === 0 ? fail("That prefix is not in the curated table.") : ok(merged);
  }
  const matches = TABLE.filter((entry) => entry.vendor.toLowerCase().includes(text.toLowerCase()));
  const software = LOCAL.filter((entry) => entry.software.toLowerCase().includes(text.toLowerCase())).map((entry) => ({
    prefix: entry.prefix,
    vendor: entry.software,
  }));
  const merged = [...matches, ...software];
  if (merged.length === 0) return fail(`No vendor matching "${text}" in the curated table.`);
  return ok(merged);
}

/** Registry bits per registration type: MA-L 24, MA-M 28, MA-S 36. */
export const blockBits = (block: BlockType): number => (block === "MA-L" ? 24 : block === "MA-M" ? 28 : 36);

/** Registration type implied by how many hex digits the prefix has. */
export function blockKindForPrefix(input: string): BlockType | null {
  const length = digitsOf(input).length;
  if (length === 6) return "MA-L";
  if (length === 7) return "MA-M";
  if (length === 9) return "MA-S";
  return null;
}

export const tableSize = (): number => TABLE.length;

export const localPrefixCount = (): number => LOCAL.length;

/**
 * The address range a registration covers. Accepts a full MAC or a registry
 * prefix of 6, 7 or 9 hex digits; the block type decides how many low bits are
 * free, so the base is the address with those bits cleared.
 */
export function blockRange(
  prefixOrAddress: string,
  block: BlockType,
): { registryBits: number; nicBits: number; first: string; last: string; count: number } {
  const digits = digitsOf(prefixOrAddress);
  const bits = blockBits(block);
  const nicBits = 48 - bits;
  const padded = digits.padEnd(12, "0").slice(0, 12);
  const nic = BigInt(nicBits);
  const value = BigInt(`0x${padded}`);
  const base = (value >> nic) << nic;
  const count = 2 ** nicBits;
  const format = (input: bigint) => input.toString(16).padStart(12, "0").match(/.{2}/g)!.join(":");
  return { registryBits: bits, nicBits, first: format(base), last: format(base + BigInt(count - 1)), count };
}
