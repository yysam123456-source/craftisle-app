/**
 * X.509 reading on top of the DER walker: one certificate, or a chain of them.
 * Fields are located by structure rather than by byte offset, so any certificate
 * that DER-parses is readable, including ones with unfamiliar extensions.
 */

import { base64ToBytes, decodeString, decodeTime, hex, oidName, parseDer, type DerNode } from "./der";
import { fail, ok, type ToolOutcome } from "./types";

export type NamePart = { oid: string; label: string; value: string };

export type Certificate = {
  pem: string;
  version: number;
  serial: string;
  signatureAlgorithm: string;
  issuer: string;
  issuerParts: NamePart[];
  subject: string;
  subjectParts: NamePart[];
  notBefore: string | null;
  notAfter: string | null;
  publicKeyAlgorithm: string;
  publicKeyBits: number | null;
  curve: string | null;
  san: string[];
  keyUsage: string[];
  extKeyUsage: string[];
  isCA: boolean;
  pathLength: number | null;
  isSelfSigned: boolean;
  signatureBytes: number;
  warnings: string[];
};

const KEY_USAGE_BITS = [
  "digitalSignature", "nonRepudiation", "keyEncipherment", "dataEncipherment",
  "keyAgreement", "keyCertSign", "cRLSign", "encipherOnly", "decipherOnly",
];

const child = (node: DerNode | undefined, index: number): DerNode | undefined => node?.children[index];

function readName(node: DerNode | undefined): NamePart[] {
  if (!node) return [];
  const parts: NamePart[] = [];
  for (const set of node.children) {
    for (const attribute of set.children) {
      const oidNode = attribute.children[0];
      const valueNode = attribute.children[1];
      if (!oidNode || !valueNode) continue;
      const oid = decodeString(oidNode);
      parts.push({ oid, label: oidName(oid), value: decodeString(valueNode) });
    }
  }
  return parts;
}

const formatName = (parts: NamePart[]): string =>
  parts.length === 0 ? "(empty)" : parts.map((part) => `${part.label}=${part.value}`).join(", ");

/** RSA modulus length in bits, from the SPKI bit string. */
function rsaBits(spki: DerNode | undefined): number | null {
  const bitString = child(spki, 1);
  if (!bitString || bitString.tag !== 0x03) return null;
  const inner = parseDer(bitString.bytes.subarray(1));
  if (!inner.ok) return null;
  const modulus = child(inner.value, 0);
  if (!modulus) return null;
  let bytes = [...modulus.bytes];
  while (bytes.length > 0 && bytes[0] === 0) bytes = bytes.slice(1);
  return bytes.length * 8;
}

function readExtensions(tbs: DerNode): {
  san: string[];
  keyUsage: string[];
  extKeyUsage: string[];
  isCA: boolean;
  pathLength: number | null;
} {
  const result = { san: [] as string[], keyUsage: [] as string[], extKeyUsage: [] as string[], isCA: false, pathLength: null as number | null };
  const wrapper = tbs.children.find((node) => node.tag === 0xa3);
  const list = wrapper ? child(wrapper, 0) : undefined;
  if (!list) return result;

  for (const extension of list.children) {
    const oidNode = child(extension, 0);
    const valueNode = extension.children[extension.children.length - 1];
    if (!oidNode || !valueNode || valueNode.tag !== 0x04) continue;
    const oid = decodeString(oidNode);
    const parsed = parseDer(valueNode.bytes);
    if (!parsed.ok) continue;
    const root = parsed.value;

    if (oid === "2.5.29.17") {
      for (const name of root.children) {
        const value = decodeString(name);
        if (name.tag === 0x82) result.san.push(`DNS:${value}`);
        else if (name.tag === 0x81) result.san.push(`email:${value}`);
        else if (name.tag === 0x86) result.san.push(`URI:${value}`);
        else if (name.tag === 0x87 && name.bytes.length === 4) {
          result.san.push(`IP:${[...name.bytes].join(".")}`);
        } else if (name.tag === 0x87 && name.bytes.length === 16) {
          const groups: string[] = [];
          for (let i = 0; i < 16; i += 2) groups.push(((name.bytes[i] << 8) | name.bytes[i + 1]).toString(16));
          result.san.push(`IP:${groups.join(":")}`);
        } else result.san.push(`unknown:${hex(name.bytes)}`);
      }
    } else if (oid === "2.5.29.19") {
      const ca = root.children.find((node) => node.tag === 0x01);
      result.isCA = Boolean(ca && ca.bytes[0]);
      const length = root.children.find((node) => node.tag === 0x02);
      if (length) result.pathLength = Number(decodeString(length));
    } else if (oid === "2.5.29.15") {
      const bits = root.bytes.subarray(1);
      for (let i = 0; i < bits.length; i += 1) {
        for (let bit = 0; bit < 8; bit += 1) {
          if (bits[i] & (0x80 >> bit)) {
            const index = i * 8 + bit;
            result.keyUsage.push(KEY_USAGE_BITS[index] ?? `bit${index}`);
          }
        }
      }
    } else if (oid === "2.5.29.37") {
      for (const usage of root.children) result.extKeyUsage.push(oidName(decodeString(usage)));
    }
  }
  return result;
}

/** Extract every PEM block from a text file. */
export function extractPemBlocks(text: string): string[] {
  const blocks: string[] = [];
  const pattern = /-----BEGIN (?:TRUSTED )?CERTIFICATE-----([\s\S]*?)-----END (?:TRUSTED )?CERTIFICATE-----/g;
  let match = pattern.exec(text);
  while (match) {
    blocks.push(match[0]);
    match = pattern.exec(text);
  }
  return blocks;
}

/** Parse one PEM or bare base64 certificate. */
export function parseCertificate(input: string): ToolOutcome<Certificate> {
  const trimmed = input.trim();
  const pem = trimmed.includes("-----BEGIN") ? trimmed : trimmed;
  const body = trimmed.includes("-----BEGIN") ? trimmed.replace(/-----[^-]+-----/g, "") : trimmed;
  const bytes = base64ToBytes(body);
  if (!bytes.ok) return bytes;

  const parsed = parseDer(bytes.value);
  if (!parsed.ok) return parsed;
  const root = parsed.value;
  if (root.tag !== 0x30) return fail("A certificate is a DER SEQUENCE at the top level.");

  const tbs = child(root, 0);
  if (!tbs || tbs.tag !== 0x30) return fail("No tbsCertificate found: this is probably not an X.509 certificate.");

  let cursor = 0;
  let version = 1;
  const versionWrapper = tbs.children[0];
  if (versionWrapper && versionWrapper.tag === 0xa0) {
    const value = child(versionWrapper, 0);
    if (value) version = Number(decodeString(value)) + 1;
    cursor = 1;
  }

  const serialNode = tbs.children[cursor];
  const signatureNode = tbs.children[cursor + 1];
  const issuerNode = tbs.children[cursor + 2];
  const validityNode = tbs.children[cursor + 3];
  const subjectNode = tbs.children[cursor + 4];
  const spkiNode = tbs.children[cursor + 5];

  const serial = serialNode ? hex(serialNode.bytes, "").replace(/^0+/, "") || "0" : "—";
  const issuerParts = readName(issuerNode);
  const subjectParts = readName(subjectNode);
  const notBefore = validityNode ? decodeTime(validityNode.children[0]) : null;
  const notAfter = validityNode ? decodeTime(validityNode.children[1]) : null;

  const algorithmNode = spkiNode ? child(spkiNode, 0) : undefined;
  const algorithmOid = algorithmNode ? decodeString(algorithmNode.children[0]) : "unknown";
  const params = algorithmNode ? algorithmNode.children[1] : undefined;
  const curve = params && params.tag === 0x06 ? oidName(decodeString(params)) : null;

  const extensions = readExtensions(tbs);
  const signatureValue = child(root, 2);
  const warnings: string[] = [];

  const now = Date.now();
  if (notAfter && Date.parse(notAfter) < now) warnings.push(`The certificate expired on ${notAfter}.`);
  if (notBefore && Date.parse(notBefore) > now) warnings.push(`The certificate is not valid until ${notBefore}.`);

  const subjectText = formatName(subjectParts);
  const issuerText = formatName(issuerParts);
  const isSelfSigned = subjectText === issuerText;

  if (version === 1) warnings.push("This is a version 1 certificate: it cannot carry extensions, including subjectAltName.");

  const cn = subjectParts.filter((part) => part.label === "CN").map((part) => part.value);
  const sanDns = extensions.san.filter((entry) => entry.startsWith("DNS:")).map((entry) => entry.slice(4));
  if (cn.length > 0 && sanDns.length === 0 && !extensions.isCA) {
    warnings.push("There is no subjectAltName extension; modern browsers ignore the CN for hostname matching.");
  }
  if (cn.length > 0 && sanDns.length > 0 && !sanDns.some((name) => cn.includes(name))) {
    warnings.push(`The CN (${cn.join(", ")}) is not in the subjectAltName list, so the SAN wins.`);
  }
  if (extensions.keyUsage.length > 0 && !extensions.keyUsage.includes("digitalSignature") && !extensions.keyUsage.includes("keyEncipherment")) {
    warnings.push("The key usage extension allows neither digitalSignature nor keyEncipherment, so the key cannot serve a TLS handshake.");
  }

  return ok({
    pem,
    version,
    serial,
    signatureAlgorithm: signatureNode ? oidName(decodeString(signatureNode.children[0])) : "unknown",
    issuer: issuerText,
    issuerParts,
    subject: subjectText,
    subjectParts,
    notBefore,
    notAfter,
    publicKeyAlgorithm: oidName(algorithmOid),
    publicKeyBits: algorithmOid.startsWith("1.2.840.113549.1.1.1") ? rsaBits(spkiNode) : null,
    curve,
    san: extensions.san,
    keyUsage: extensions.keyUsage,
    extKeyUsage: extensions.extKeyUsage,
    isCA: extensions.isCA,
    pathLength: extensions.pathLength,
    isSelfSigned,
    signatureBytes: signatureValue ? signatureValue.length : 0,
    warnings,
  });
}

export function formatCertificate(cert: Certificate): string {
  const out: string[] = [];
  out.push(`Subject           ${cert.subject}`);
  out.push(`Issuer            ${cert.issuer}`);
  out.push(`Serial            ${cert.serial}`);
  out.push(`Version           v${cert.version}`);
  out.push(`Valid from        ${cert.notBefore ?? "—"}`);
  out.push(`Valid to          ${cert.notAfter ?? "—"}`);
  out.push(`Signature         ${cert.signatureAlgorithm}`);
  out.push(`Public key        ${cert.publicKeyAlgorithm}${cert.publicKeyBits ? ` ${cert.publicKeyBits} bit` : ""}${cert.curve ? ` (${cert.curve})` : ""}`);
  out.push(`CA                ${cert.isCA ? `yes${cert.pathLength !== null ? `, path length ${cert.pathLength}` : ""}` : "no"}`);
  out.push(`Self-signed       ${cert.isSelfSigned ? "yes" : "no"}`);
  out.push("");
  out.push(`SUBJECT ALT NAMES (${cert.san.length})`);
  if (cert.san.length === 0) out.push("  none");
  for (const name of cert.san) out.push(`  ${name}`);
  if (cert.keyUsage.length) {
    out.push("");
    out.push(`KEY USAGE         ${cert.keyUsage.join(", ")}`);
  }
  if (cert.extKeyUsage.length) {
    out.push(`EXTENDED USAGE    ${cert.extKeyUsage.join(", ")}`);
  }
  if (cert.warnings.length) {
    out.push("");
    out.push("WARNINGS");
    for (const warning of cert.warnings) out.push(`  ! ${warning}`);
  }
  return out.join("\n");
}

export type ChainReport = {
  certificates: Certificate[];
  order: number[];
  links: { from: number; to: number; ok: boolean; reason: string }[];
  anchorSelfSigned: boolean;
  warnings: string[];
};

/** Analyse a bundle as a chain: link it, then report what does not line up. */
export function analyseChain(text: string): ToolOutcome<ChainReport> {
  const blocks = extractPemBlocks(text);
  const inputs = blocks.length > 0 ? blocks : text.split(/\n{2,}/).filter((chunk) => chunk.trim().length > 64);
  if (inputs.length === 0) return fail("No certificates found. Paste PEM blocks or one base64 certificate per paragraph.");

  const certificates: Certificate[] = [];
  for (const block of inputs) {
    const parsed = parseCertificate(block);
    if (!parsed.ok) {
      return fail(`Certificate ${certificates.length + 1} could not be parsed: ${parsed.issues[0].message}`);
    }
    certificates.push(parsed.value);
  }

  // Link each certificate to the one that issued it, by subject/issuer match.
  const links: ChainReport["links"] = [];
  const order: number[] = [];
  const used = new Set<number>();

  let current = certificates.findIndex((cert) => !certificates.some((other) => other !== cert && other.subject === cert.issuer));
  if (current === -1) current = 0;

  for (let step = 0; step < certificates.length; step += 1) {
    const cert = certificates[current];
    order.push(current);
    used.add(current);
    const parentIndex = certificates.findIndex((other, index) => index !== current && other.subject === cert.issuer);
    if (parentIndex === -1) {
      links.push({ from: current, to: -1, ok: false, reason: cert.isSelfSigned ? "self-signed root: the chain ends here" : `no certificate in the bundle has subject "${cert.issuer}"` });
      break;
    }
    links.push({ from: current, to: parentIndex, ok: true, reason: "issuer subject matches" });
    if (used.has(parentIndex)) break;
    current = parentIndex;
  }

  for (let index = 0; index < certificates.length; index += 1) {
    if (!used.has(index)) order.push(index);
  }

  const warnings: string[] = [];
  const anchorSelfSigned = certificates.some((cert) => cert.isSelfSigned && cert.isCA);
  if (!anchorSelfSigned) warnings.push("No self-signed CA is present: the chain stops at an intermediate, which is normal for a served bundle but means trust must come from the client store.");

  for (const link of links) {
    if (!link.ok) {
      warnings.push(`Chain break after ${certificates[link.from].subject}: ${link.reason}.`);
      continue;
    }
    const parent = certificates[link.to];
    if (!parent.isCA) warnings.push(`${parent.subject} signs a certificate but is not marked as a CA.`);
    const childCert = certificates[link.from];
    if (childCert.notAfter && parent.notAfter && Date.parse(childCert.notAfter) > Date.parse(parent.notAfter)) {
      warnings.push(`${childCert.subject} is valid past its issuer's expiry (${parent.notAfter}).`);
    }
  }

  const leaf = certificates[order[0]];
  if (leaf && leaf.isCA) warnings.push("The first certificate in the chain is marked as a CA; a served chain should start with the leaf.");

  return ok({ certificates, order, links, anchorSelfSigned, warnings });
}

export function formatChain(report: ChainReport): string {
  const out: string[] = [];
  out.push(`Certificates      ${report.certificates.length}`);
  out.push(`Anchor            ${report.anchorSelfSigned ? "self-signed root present" : "no root in bundle"}`);
  out.push("");
  report.order.forEach((index, position) => {
    const cert = report.certificates[index];
    const role = position === 0 ? "leaf" : cert.isCA ? "intermediate" : "extra";
    out.push(`${position + 1}. ${role.padEnd(13)}${cert.subject}`);
    out.push(`     issuer ${cert.issuer}`);
    out.push(`     valid  ${cert.notBefore ?? "—"} → ${cert.notAfter ?? "—"}${cert.isCA ? ", CA" : ""}`);
  });
  if (report.warnings.length) {
    out.push("");
    out.push("WARNINGS");
    for (const warning of report.warnings) out.push(`  ! ${warning}`);
  }
  return out.join("\n");
}
