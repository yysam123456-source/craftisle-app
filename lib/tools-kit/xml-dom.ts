/**
 * A small, strict-enough XML DOM for the B5 data tools.
 *
 * Why not `fast-xml-parser` (already in the repo, used by `xml-tools.ts`)?
 * That parser is built for tolerance — it happily repairs unclosed tags — and
 * the XPath tester, the XSD validator and the XML→JSON converter all need a
 * tree that preserves element order, mixed text and attribute order. This file
 * parses once into that tree and reports real errors with a byte offset.
 *
 * Scope, deliberately: elements, attributes, text, CDATA, comments, processing
 * instructions (dropped), doctype (dropped), and the five predefined entities
 * plus numeric character references. No DTD entity definitions, no namespaces
 * (prefixes are kept as part of the name).
 */

import { fail, ok, type ToolOutcome } from "./types";

export type XmlAttribute = { name: string; value: string };
export type XmlElement = {
  kind: "element";
  name: string;
  attributes: XmlAttribute[];
  children: XmlNode[];
};
export type XmlText = { kind: "text"; value: string };
export type XmlComment = { kind: "comment"; value: string };
export type XmlNode = XmlElement | XmlText | XmlComment;
export type XmlDocument = { kind: "document"; children: XmlNode[] };

const NAMED_ENTITIES: Record<string, string> = {
  amp: "&",
  lt: "<",
  gt: ">",
  quot: '"',
  apos: "'",
};

/** Decode the five predefined entities and numeric references. */
export function decodeEntities(text: string): string {
  return text.replace(/&(#x?[0-9a-fA-F]+|[a-zA-Z]+);/g, (whole, body: string) => {
    if (body.startsWith("#x") || body.startsWith("#X")) {
      const code = Number.parseInt(body.slice(2), 16);
      return Number.isFinite(code) && code > 0 ? String.fromCodePoint(code) : whole;
    }
    if (body.startsWith("#")) {
      const code = Number.parseInt(body.slice(1), 10);
      return Number.isFinite(code) && code > 0 ? String.fromCodePoint(code) : whole;
    }
    return NAMED_ENTITIES[body] ?? whole;
  });
}

const NAME_START = /[A-Za-z_:]/;
const NAME_CHAR = /[A-Za-z0-9_:.\-]/;

/**
 * Parse an XML string into a document tree.
 * The first error wins: the parser stops and reports offset + a short reason,
 * which is what a person needs to fix the pasted text.
 */
export function parseXml(text: string): ToolOutcome<XmlDocument> {
  const source = text ?? "";
  if (!source.trim()) return fail("Paste some XML first.");

  let pos = 0;
  const stack: XmlElement[] = [];
  const document: XmlDocument = { kind: "document", children: [] };

  const top = () => stack[stack.length - 1];
  const pushNode = (node: XmlNode) => {
    const parent = top();
    if (parent) parent.children.push(node);
    else document.children.push(node);
  };
  const where = (index: number) => {
    const before = source.slice(0, index);
    const line = before.split("\n").length;
    const column = index - before.lastIndexOf("\n");
    return `line ${line}, column ${column}`;
  };

  while (pos < source.length) {
    const lt = source.indexOf("<", pos);
    if (lt < 0) {
      const tail = source.slice(pos);
      if (tail.trim()) pushNode({ kind: "text", value: decodeEntities(tail) });
      pos = source.length;
      break;
    }
    if (lt > pos) {
      const chunk = source.slice(pos, lt);
      if (chunk.trim() || stack.length) pushNode({ kind: "text", value: decodeEntities(chunk) });
      pos = lt;
    }

    // Comment
    if (source.startsWith("<!--", pos)) {
      const end = source.indexOf("-->", pos + 4);
      if (end < 0) return fail(`Malformed XML: comment is not closed (${where(pos)}).`);
      pushNode({ kind: "comment", value: source.slice(pos + 4, end) });
      pos = end + 3;
      continue;
    }
    // CDATA
    if (source.startsWith("<![CDATA[", pos)) {
      const end = source.indexOf("]]>", pos + 9);
      if (end < 0) return fail(`Malformed XML: CDATA section is not closed (${where(pos)}).`);
      pushNode({ kind: "text", value: source.slice(pos + 9, end) });
      pos = end + 3;
      continue;
    }
    // Doctype / other declaration
    if (source.startsWith("<!", pos)) {
      const end = source.indexOf(">", pos + 2);
      if (end < 0) return fail(`Malformed XML: declaration is not closed (${where(pos)}).`);
      pos = end + 1;
      continue;
    }
    // Processing instruction
    if (source.startsWith("<?", pos)) {
      const end = source.indexOf("?>", pos + 2);
      if (end < 0) return fail(`Malformed XML: processing instruction is not closed (${where(pos)}).`);
      pos = end + 2;
      continue;
    }

    // Closing tag
    if (source.startsWith("</", pos)) {
      const end = source.indexOf(">", pos + 2);
      if (end < 0) return fail(`Malformed XML: closing tag is not terminated (${where(pos)}).`);
      const name = source.slice(pos + 2, end).trim();
      const open = stack.pop();
      if (!open) return fail(`Malformed XML: </${name}> closes nothing (${where(pos)}).`);
      if (open.name !== name) {
        return fail(`Malformed XML: </${name}> closes <${open.name}> (${where(pos)}).`);
      }
      pos = end + 1;
      continue;
    }

    // Opening tag
    pos += 1; // consume "<"
    if (pos >= source.length || !NAME_START.test(source[pos])) {
      return fail(`Malformed XML: unexpected < at ${where(pos - 1)}. Escape a literal less-than as &lt;.`);
    }
    const nameStart = pos;
    while (pos < source.length && NAME_CHAR.test(source[pos])) pos += 1;
    const name = source.slice(nameStart, pos);
    const element: XmlElement = { kind: "element", name, attributes: [], children: [] };

    // Attributes
    for (;;) {
      while (pos < source.length && /\s/.test(source[pos])) pos += 1;
      if (pos >= source.length) return fail(`Malformed XML: <${name}> is not closed (${where(nameStart)}).`);
      if (source[pos] === ">" || source.startsWith("/>", pos)) break;
      const attrStart = pos;
      while (pos < source.length && NAME_CHAR.test(source[pos])) pos += 1;
      const attrName = source.slice(attrStart, pos);
      if (!attrName) return fail(`Malformed XML: attribute name missing in <${name}> (${where(pos)}).`);
      while (pos < source.length && /\s/.test(source[pos])) pos += 1;
      if (source[pos] !== "=") {
        return fail(`Malformed XML: attribute "${attrName}" in <${name}> has no value (${where(attrStart)}).`);
      }
      pos += 1;
      while (pos < source.length && /\s/.test(source[pos])) pos += 1;
      const quote = source[pos];
      if (quote !== '"' && quote !== "'") {
        return fail(`Malformed XML: attribute "${attrName}" in <${name}> is not quoted (${where(pos)}).`);
      }
      const valueEnd = source.indexOf(quote, pos + 1);
      if (valueEnd < 0) return fail(`Malformed XML: attribute "${attrName}" in <${name}> is not terminated.`);
      element.attributes.push({ name: attrName, value: decodeEntities(source.slice(pos + 1, valueEnd)) });
      pos = valueEnd + 1;
    }

    if (source.startsWith("/>", pos)) {
      pos += 2;
      pushNode(element);
      continue;
    }
    pos += 1; // consume ">"
    pushNode(element);
    stack.push(element);
  }

  if (stack.length) {
    const open = stack.map((node) => `<${node.name}>`).join(" > ");
    return fail(`Malformed XML: unclosed element(s): ${open}.`);
  }
  const rootCount = document.children.filter((node) => node.kind === "element").length;
  if (rootCount === 0) return fail("That text contains no XML element.");
  return ok(document);
}

/** Element children only, optionally filtered by tag name. */
export function childElements(node: XmlElement, name?: string): XmlElement[] {
  return node.children.filter(
    (child): child is XmlElement => child.kind === "element" && (!name || child.name === name)
  );
}

/** First child element with this name, or `undefined`. */
export function firstChild(node: XmlElement, name: string): XmlElement | undefined {
  return node.children.find((child): child is XmlElement => child.kind === "element" && child.name === name);
}

/** Attribute value, or `undefined`. */
export function attributeValue(node: XmlElement, name: string): string | undefined {
  return node.attributes.find((attribute) => attribute.name === name)?.value;
}

/** All text inside an element, ignoring nested markup. */
export function textContent(node: XmlNode | XmlDocument, trim = true): string {
  if (node.kind === "text") return node.value;
  if (node.kind === "comment") return "";
  const text = node.children.map((child) => textContent(child, false)).join("");
  return trim ? text.trim() : text;
}

/** The single root element, or `undefined` for an empty document. */
export function rootElement(document: XmlDocument): XmlElement | undefined {
  return document.children.find((node): node is XmlElement => node.kind === "element");
}

/** Depth-first list of every element, in document order. */
export function allElements(node: XmlNode | XmlDocument): XmlElement[] {
  if (node.kind !== "element" && node.kind !== "document") return [];
  const out: XmlElement[] = [];
  const walk = (current: XmlElement | XmlDocument) => {
    for (const child of current.children) {
      if (child.kind === "element") {
        out.push(child);
        walk(child);
      }
    }
  };
  walk(node);
  return out;
}

/** Short summary used by the tools' headers: element count and max depth. */
export function describeDocument(document: XmlDocument): { elements: number; depth: number; root: string } {
  const elements = allElements(document);
  let depth = 0;
  const measure = (node: XmlElement, level: number) => {
    depth = Math.max(depth, level);
    for (const child of childElements(node)) measure(child, level + 1);
  };
  const root = rootElement(document);
  if (root) measure(root, 1);
  return { elements: elements.length, depth, root: root?.name ?? "—" };
}
