/**
 * Minimal DER reader for the certificate tools. It walks the tag-length-value
 * structure, decodes OIDs, times and strings, and stops there: no schema is
 * assumed, so callers index into the tree themselves.
 */

import { fail, ok, type ToolOutcome } from "./types";

export type DerNode = {
  tag: number;
  constructed: boolean;
  depth: number;
  start: number;
  length: number;
  children: DerNode[];
  bytes: Uint8Array;
};

const OID_NAMES: Record<string, string> = {
  "1.2.840.113549.1.1.1": "rsaEncryption",
  "1.2.840.113549.1.1.5": "sha1WithRSAEncryption",
  "1.2.840.113549.1.1.11": "sha256WithRSAEncryption",
  "1.2.840.113549.1.1.12": "sha384WithRSAEncryption",
  "1.2.840.113549.1.1.13": "sha512WithRSAEncryption",
  "1.2.840.113549.1.1.10": "rsassaPss",
  "1.2.840.10045.2.1": "id-ecPublicKey",
  "1.2.840.10045.4.3.2": "ecdsa-with-SHA256",
  "1.2.840.10045.4.3.3": "ecdsa-with-SHA384",
  "1.2.840.10045.3.1.7": "prime256v1 (P-256)",
  "1.3.132.0.34": "secp384r1 (P-384)",
  "1.3.132.0.35": "secp521r1 (P-521)",
  "1.3.101.112": "ed25519",
  "1.3.101.113": "ed448",
  "1.2.840.113549.1.9.1": "emailAddress",
  "1.2.840.113549.1.1.4": "md5WithRSAEncryption",
  "2.5.4.3": "CN",
  "2.5.4.4": "SN",
  "2.5.4.5": "serialNumber",
  "2.5.4.6": "C",
  "2.5.4.7": "L",
  "2.5.4.8": "ST",
  "2.5.4.9": "street",
  "2.5.4.10": "O",
  "2.5.4.11": "OU",
  "2.5.4.12": "title",
  "2.5.4.42": "GN",
  "2.5.4.97": "organizationIdentifier",
  "1.2.840.113549.1.9.2": "unstructuredName",
  "0.9.2342.19200300.100.1.25": "DC",
  "0.9.2342.19200300.100.1.1": "UID",
  "2.5.29.14": "subjectKeyIdentifier",
  "2.5.29.15": "keyUsage",
  "2.5.29.17": "subjectAltName",
  "2.5.29.18": "issuerAltName",
  "2.5.29.19": "basicConstraints",
  "2.5.29.31": "cRLDistributionPoints",
  "2.5.29.32": "certificatePolicies",
  "2.5.29.35": "authorityKeyIdentifier",
  "2.5.29.37": "extKeyUsage",
  "1.3.6.1.5.5.7.3.1": "serverAuth",
  "1.3.6.1.5.5.7.3.2": "clientAuth",
  "1.3.6.1.5.5.7.3.3": "codeSigning",
  "1.3.6.1.5.5.7.3.4": "emailProtection",
  "1.3.6.1.5.5.7.3.8": "timeStamping",
  "1.3.6.1.5.5.7.48.1": "OCSP",
  "1.3.6.1.5.5.7.48.2": "caIssuers",
  "1.3.6.1.5.5.7.1.1": "authorityInfoAccess",
  "1.3.6.1.4.1.11129.2.4.2": "signedCertificateTimestampList",
};

export const oidName = (oid: string): string => OID_NAMES[oid] ?? oid;

const TAG_NAMES: Record<number, string> = {
  0x01: "BOOLEAN",
  0x02: "INTEGER",
  0x03: "BIT STRING",
  0x04: "OCTET STRING",
  0x05: "NULL",
  0x06: "OID",
  0x0c: "UTF8String",
  0x13: "PrintableString",
  0x16: "IA5String",
  0x17: "UTCTime",
  0x18: "GeneralizedTime",
  0x1e: "BMPString",
  0x30: "SEQUENCE",
  0x31: "SET",
};

export const tagName = (tag: number): string => TAG_NAMES[tag] ?? `tag 0x${tag.toString(16)}`;

function readLength(bytes: Uint8Array, offset: number): { length: number; size: number } | null {
  if (offset >= bytes.length) return null;
  const first = bytes[offset];
  if (first < 0x80) return { length: first, size: 1 };
  const count = first & 0x7f;
  if (count === 0 || count > 4) return null;
  if (offset + 1 + count > bytes.length) return null;
  let length = 0;
  for (let i = 0; i < count; i += 1) length = (length << 8) | bytes[offset + 1 + i];
  return { length, size: 1 + count };
}

function walk(bytes: Uint8Array, offset: number, end: number, depth: number): DerNode[] {
  const nodes: DerNode[] = [];
  let cursor = offset;
  while (cursor < end) {
    const start = cursor;
    const tag = bytes[cursor];
    const lengthInfo = readLength(bytes, cursor + 1);
    if (!lengthInfo) break;
    const headerSize = 1 + lengthInfo.size;
    const valueStart = cursor + headerSize;
    const valueEnd = valueStart + lengthInfo.length;
    if (valueEnd > end) break;
    const constructed = (tag & 0x20) !== 0;
    const value = bytes.subarray(valueStart, valueEnd);
    nodes.push({
      tag,
      constructed,
      depth,
      start,
      length: lengthInfo.length,
      bytes: value,
      children: constructed ? walk(bytes, valueStart, valueEnd, depth + 1) : [],
    });
    cursor = valueEnd;
  }
  return nodes;
}

export function parseDer(bytes: Uint8Array): ToolOutcome<DerNode> {
  const nodes = walk(bytes, 0, bytes.length, 0);
  if (nodes.length === 0) return fail("No DER structures were found in those bytes.");
  const root = nodes[0];
  if (root.start !== 0) return fail("The first structure does not start at byte 0.");
  return ok(root);
}

/** Decode an OID from its DER content octets. */
export function decodeOid(bytes: Uint8Array): string {
  if (bytes.length === 0) return "";
  const parts: number[] = [];
  const first = bytes[0];
  parts.push(Math.floor(first / 40), first % 40);
  let value = 0;
  for (let i = 1; i < bytes.length; i += 1) {
    const byte = bytes[i];
    value = (value << 7) | (byte & 0x7f);
    if ((byte & 0x80) === 0) {
      parts.push(value);
      value = 0;
    }
  }
  return parts.join(".");
}

const utf8 = new TextDecoder("utf-8", { fatal: false });

export function decodeString(node: DerNode): string {
  if (node.tag === 0x1e) {
    let out = "";
    for (let i = 0; i + 1 < node.bytes.length; i += 2) {
      out += String.fromCharCode((node.bytes[i] << 8) | node.bytes[i + 1]);
    }
    return out;
  }
  if (node.tag === 0x03) return decodeString({ ...node, tag: 0x04, bytes: node.bytes.subarray(1) });
  if (node.tag === 0x02) {
    let value = 0n;
    for (const byte of node.bytes) value = (value << 8n) | BigInt(byte);
    return value.toString();
  }
  if (node.tag === 0x01) return node.bytes[0] ? "TRUE" : "FALSE";
  if (node.tag === 0x06) return decodeOid(node.bytes);
  return utf8.decode(node.bytes).replace(/\u0000+$/, "").trim();
}

/** Parse UTCTime / GeneralizedTime into an ISO string. */
export function decodeTime(node: DerNode): string | null {
  const raw = new TextDecoder("ascii").decode(node.bytes).trim();
  const utc = raw.match(/^(\d{2})(\d{2})(\d{2})(\d{2})(\d{2})(\d{2})?Z$/);
  if (node.tag === 0x17 && utc) {
    const year = Number(utc[1]) >= 50 ? `19${utc[1]}` : `20${utc[1]}`;
    const iso = `${year}-${utc[2]}-${utc[3]}T${utc[4]}:${utc[5]}:${utc[6] ?? "00"}Z`;
    return iso;
  }
  const gen = raw.match(/^(\d{4})(\d{2})(\d{2})(\d{2})(\d{2})(\d{2})(?:\.\d+)?Z$/);
  if (node.tag === 0x18 && gen) {
    return `${gen[1]}-${gen[2]}-${gen[3]}T${gen[4]}:${gen[5]}:${gen[6]}Z`;
  }
  return null;
}

export function hex(bytes: Uint8Array, separator = ":"): string {
  return [...bytes].map((byte) => byte.toString(16).padStart(2, "0")).join(separator);
}

export const base64ToBytes = (text: string): ToolOutcome<Uint8Array> => {
  const clean = text.replace(/[^A-Za-z0-9+/=]/g, "");
  if (clean.length === 0) return fail("No base64 content to decode.");
  try {
    const binary = atob(clean.padEnd(Math.ceil(clean.length / 4) * 4, "="));
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i += 1) bytes[i] = binary.charCodeAt(i);
    return ok(bytes);
  } catch {
    return fail("That is not valid base64.");
  }
};
