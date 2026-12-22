/**
 * Minimal classic-pcap reader for the B7 family. It reads the file header, the
 * packet records and enough of the link and network layers to report protocol
 * mix, talkers and ports. No payload is decoded and nothing is reassembled.
 */

import { fail, ok, type ToolOutcome } from "./types";

export type CapturePacket = {
  index: number;
  time: number;
  length: number;
  captured: number;
  link: string;
  protocol: string;
  src: string | null;
  dst: string | null;
  srcPort: number | null;
  dstPort: number | null;
};

export type CaptureReport = {
  byteOrder: "little" | "big";
  nanosecond: boolean;
  linkType: number;
  linkName: string;
  snaplen: number;
  packets: CapturePacket[];
  truncated: number;
  firstPacket: number;
  lastPacket: number;
  byProtocol: { protocol: string; count: number; bytes: number }[];
  byPort: { port: number; protocol: string; count: number }[];
  talkers: { pair: string; count: number; bytes: number }[];
  warnings: string[];
};

const LINK_TYPES: Record<number, string> = {
  0: "null/loopback",
  1: "ethernet",
  101: "raw ip",
  105: "ieee802.11",
  113: "linux cooked",
  127: "radiotap",
  276: "linux cooked v2",
};

const IP_PROTOCOLS: Record<number, string> = {
  1: "icmp",
  2: "igmp",
  6: "tcp",
  17: "udp",
  41: "ipv6",
  47: "gre",
  50: "esp",
  51: "ah",
  58: "icmpv6",
  89: "ospf",
  132: "sctp",
};

const IPV4 = (bytes: Uint8Array, offset: number): string =>
  `${bytes[offset]}.${bytes[offset + 1]}.${bytes[offset + 2]}.${bytes[offset + 3]}`;

const IPV6 = (bytes: Uint8Array, offset: number): string => {
  const groups: string[] = [];
  for (let i = 0; i < 16; i += 2) {
    groups.push(((bytes[offset + i] << 8) | bytes[offset + i + 1]).toString(16));
  }
  // Compress the longest run of zero groups, as RFC 5952 asks.
  let bestStart = -1;
  let bestLength = 0;
  for (let i = 0; i < groups.length; i += 1) {
    if (groups[i] !== "0") continue;
    let end = i;
    while (end < groups.length && groups[end] === "0") end += 1;
    if (end - i > bestLength) {
      bestLength = end - i;
      bestStart = i;
    }
    i = end;
  }
  if (bestLength < 2) return groups.join(":");
  const head = groups.slice(0, bestStart).join(":");
  const tail = groups.slice(bestStart + bestLength).join(":");
  return `${head}::${tail}`;
};

export function readPcap(bytes: Uint8Array): ToolOutcome<CaptureReport> {
  if (bytes.length < 24) return fail("That is too short to be a capture: a pcap header is 24 bytes.");

  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const magicBe = view.getUint32(0, false);
  if (magicBe === 0x0a0d0d0a) {
    return fail("That is a pcapng file. Re-save or convert it to classic pcap first; this reader handles the classic format.");
  }

  let little: boolean;
  let nanosecond = false;
  if (magicBe === 0xa1b2c3d4) little = false;
  else if (magicBe === 0xd4c3b2a1) little = true;
  else if (magicBe === 0xa1b23c4d) {
    little = false;
    nanosecond = true;
  } else if (magicBe === 0x4d3cb2a1) {
    little = true;
    nanosecond = true;
  } else {
    return fail(`Unknown magic 0x${magicBe.toString(16)}. This is not a pcap file.`);
  }

  const get32 = (offset: number): number => view.getUint32(offset, little);
  const snaplen = get32(16);
  const linkType = get32(20);
  const linkName = LINK_TYPES[linkType] ?? `link type ${linkType}`;

  const packets: CapturePacket[] = [];
  const protocolMap = new Map<string, { count: number; bytes: number }>();
  const portMap = new Map<string, { port: number; protocol: string; count: number }>();
  const talkerMap = new Map<string, { count: number; bytes: number }>();
  const warnings: string[] = [];
  let truncated = 0;
  let offset = 24;
  let firstPacket = 0;
  let lastPacket = 0;
  let index = 0;

  while (offset + 16 <= bytes.length) {
    const seconds = get32(offset);
    const fraction = get32(offset + 4);
    const inclLen = get32(offset + 8);
    const origLen = get32(offset + 12);
    offset += 16;
    if (offset + inclLen > bytes.length) {
      truncated += 1;
      break;
    }
    const frame = bytes.subarray(offset, offset + inclLen);
    offset += inclLen;
    index += 1;

    const time = seconds * 1000 + (nanosecond ? fraction / 1_000_000 : fraction / 1000);
    if (firstPacket === 0) firstPacket = time;
    lastPacket = time;

    let packet: CapturePacket = {
      index,
      time,
      length: origLen,
      captured: inclLen,
      link: linkName,
      protocol: "unknown",
      src: null,
      dst: null,
      srcPort: null,
      dstPort: null,
    };

    let networkOffset = -1;
    let etherType = 0;
    if (linkType === 1 && frame.length >= 14) {
      etherType = (frame[12] << 8) | frame[13];
      networkOffset = 14;
      let guard = 0;
      while ((etherType === 0x8100 || etherType === 0x88a8) && guard < 4 && frame.length >= networkOffset + 4) {
        etherType = (frame[networkOffset + 2] << 8) | frame[networkOffset + 3];
        networkOffset += 4;
        guard += 1;
      }
    } else if (linkType === 101) {
      networkOffset = 0;
      etherType = frame[0] >> 4 === 4 ? 0x0800 : 0x86dd;
    } else if (linkType === 113 && frame.length >= 16) {
      networkOffset = 16;
      etherType = ((frame[14] << 8) | frame[15]) & 0xffff;
    } else if (linkType === 276 && frame.length >= 20) {
      networkOffset = 20;
      etherType = (frame[0] << 8) | frame[1];
    } else if (linkType === 0 && frame.length >= 4) {
      networkOffset = 4;
      etherType = frame[4] >> 4 === 4 ? 0x0800 : 0x86dd;
      if (frame.length > 4 && frame[4] >> 4 === 6) etherType = 0x86dd;
    }

    if (networkOffset > 0 && frame.length > networkOffset) {
      if (etherType === 0x0800 && frame.length >= networkOffset + 20) {
        const ihl = (frame[networkOffset] & 0x0f) * 4;
        const protocol = frame[networkOffset + 9];
        const src = IPV4(frame, networkOffset + 12);
        const dst = IPV4(frame, networkOffset + 16);
        packet = { ...packet, protocol: IP_PROTOCOLS[protocol] ?? `ip/${protocol}`, src, dst };
        if ((protocol === 6 || protocol === 17) && frame.length >= networkOffset + ihl + 4) {
          const l4 = networkOffset + ihl;
          packet.srcPort = (frame[l4] << 8) | frame[l4 + 1];
          packet.dstPort = (frame[l4 + 2] << 8) | frame[l4 + 3];
        }
      } else if (etherType === 0x86dd && frame.length >= networkOffset + 40) {
        const next = frame[networkOffset + 6];
        const src = IPV6(frame, networkOffset + 8);
        const dst = IPV6(frame, networkOffset + 24);
        packet = { ...packet, protocol: IP_PROTOCOLS[next] ?? `ipv6/${next}`, src, dst };
        if ((next === 6 || next === 17) && frame.length >= networkOffset + 44) {
          const l4 = networkOffset + 40;
          packet.srcPort = (frame[l4] << 8) | frame[l4 + 1];
          packet.dstPort = (frame[l4 + 2] << 8) | frame[l4 + 3];
        }
      } else if (etherType === 0x0806) {
        packet = { ...packet, protocol: "arp" };
      }
    }

    packets.push(packet);

    const protocolEntry = protocolMap.get(packet.protocol) ?? { count: 0, bytes: 0 };
    protocolEntry.count += 1;
    protocolEntry.bytes += origLen;
    protocolMap.set(packet.protocol, protocolEntry);

    for (const port of [packet.srcPort, packet.dstPort]) {
      if (port == null) continue;
      const key = `${packet.protocol}:${port}`;
      const portEntry = portMap.get(key) ?? { port, protocol: packet.protocol, count: 0 };
      portEntry.count += 1;
      portMap.set(key, portEntry);
    }

    if (packet.src && packet.dst) {
      const pair = `${packet.src} ⇄ ${packet.dst}`;
      const talkerEntry = talkerMap.get(pair) ?? { count: 0, bytes: 0 };
      talkerEntry.count += 1;
      talkerEntry.bytes += origLen;
      talkerMap.set(pair, talkerEntry);
    }
  }

  if (packets.length === 0) {
    return fail(
      truncated > 0
        ? "The capture ends mid-record and holds no complete packets. Re-take or repair it."
        : "The header parsed but no packet records followed."
    );
  }

  if (linkType === 1 && packets.every((packet) => packet.protocol === "unknown")) {
    warnings.push("No packet could be decoded past the link layer; the capture may be truncated or use a non-IP protocol.");
  }
  if (truncated > 0) warnings.push("The last record claims more bytes than the file holds: the capture was cut short.");

  const byProtocol = [...protocolMap.entries()]
    .map(([protocol, value]) => ({ protocol, ...value }))
    .sort((a, b) => b.bytes - a.bytes);
  const byPort = [...portMap.values()].sort((a, b) => b.count - a.count).slice(0, 20);
  const talkers = [...talkerMap.entries()]
    .map(([pair, value]) => ({ pair, ...value }))
    .sort((a, b) => b.bytes - a.bytes)
    .slice(0, 15);

  return ok({
    byteOrder: little ? "little" : "big",
    nanosecond,
    linkType,
    linkName,
    snaplen,
    packets,
    truncated,
    firstPacket,
    lastPacket,
    byProtocol,
    byPort,
    talkers,
    warnings,
  });
}

const iso = (ms: number): string => (ms > 0 ? new Date(ms).toISOString().replace(".000Z", "Z") : "—");

export function formatCaptureReport(report: CaptureReport): string {
  const totalBytes = report.packets.reduce((sum, packet) => sum + packet.length, 0);
  const out: string[] = [];
  out.push(`Packets           ${report.packets.length}`);
  out.push(`On the wire       ${(totalBytes / 1024).toFixed(1)} KiB`);
  out.push(`Link type         ${report.linkName} (${report.linkType})`);
  out.push(`Byte order        ${report.byteOrder}${report.nanosecond ? ", nanosecond stamps" : ""}`);
  out.push(`Snap length       ${report.snaplen}`);
  out.push(`Window            ${iso(report.firstPacket)} → ${iso(report.lastPacket)}`);
  out.push("");
  out.push("BY PROTOCOL");
  for (const entry of report.byProtocol) out.push(`  ${entry.protocol.padEnd(10)}${String(entry.count).padStart(6)}  ${(entry.bytes / 1024).toFixed(1)} KiB`);
  out.push("");
  out.push("BUSIEST PORTS");
  for (const entry of report.byPort.slice(0, 12)) out.push(`  ${entry.protocol.padEnd(5)}${String(entry.port).padStart(6)}  ${entry.count}`);
  out.push("");
  out.push("TALKERS (by bytes)");
  for (const entry of report.talkers) out.push(`  ${entry.pair.padEnd(44)}${String(entry.count).padStart(6)}  ${(entry.bytes / 1024).toFixed(1)} KiB`);
  if (report.warnings.length) {
    out.push("");
    out.push("WARNINGS");
    for (const warning of report.warnings) out.push(`  ! ${warning}`);
  }
  return out.join("\n");
}
