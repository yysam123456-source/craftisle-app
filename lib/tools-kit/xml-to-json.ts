/**
 * XML → JSON with a documented, reversible-enough mapping.
 *
 * The rules are stated on the tool page and implemented here, nothing implicit:
 *   - attributes become `@name` keys;
 *   - an element with only text becomes that string;
 *   - an element with children and its own non-blank text keeps that text in
 *     `#text`;
 *   - repeated sibling names become an array, in document order;
 *   - the document becomes `{ rootName: value }`.
 */

import { childElements, rootElement, textContent, type XmlDocument, type XmlElement } from "./xml-dom";

export type XmlToJsonOptions = {
  /** Prefix for attribute keys. Empty string drops attributes. */
  attributePrefix: string;
  /** Key used for text that sits beside child elements. */
  textKey: string;
  /** Convert "12", "1.5", "true" and "false" to JSON values. */
  coerceTypes: boolean;
  /** Interleave repeated keys as arrays (always true in this build). */
  repeatedAsArray: boolean;
};

export const DEFAULT_XML_OPTIONS: XmlToJsonOptions = {
  attributePrefix: "@",
  textKey: "#text",
  coerceTypes: false,
  repeatedAsArray: true,
};

const NUMBER_RE = /^-?(?:0|[1-9]\d*)(?:\.\d+)?(?:[eE][+-]?\d+)?$/;

function coerce(text: string): unknown {
  const trimmed = text.trim();
  if (trimmed === "true") return true;
  if (trimmed === "false") return false;
  if (NUMBER_RE.test(trimmed)) {
    const value = Number(trimmed);
    if (Number.isSafeInteger(value) || Number.isFinite(value)) return value;
  }
  return text;
}

function convertElement(element: XmlElement, options: XmlToJsonOptions): unknown {
  const attributes = options.attributePrefix ? element.attributes : [];
  const children = childElements(element);
  const ownText = element.children
    .filter((node) => node.kind === "text")
    .map((node) => (node.kind === "text" ? node.value : ""))
    .join("");
  const trimmed = ownText.trim();

  if (children.length === 0) {
    if (attributes.length === 0) {
      return options.coerceTypes && trimmed ? coerce(trimmed) : trimmed;
    }
    const record: Record<string, unknown> = {};
    for (const attribute of attributes) {
      record[`${options.attributePrefix}${attribute.name}`] = options.coerceTypes
        ? coerce(attribute.value)
        : attribute.value;
    }
    if (trimmed) record[options.textKey] = options.coerceTypes ? coerce(trimmed) : trimmed;
    return record;
  }

  const record: Record<string, unknown> = {};
  for (const attribute of attributes) {
    record[`${options.attributePrefix}${attribute.name}`] = options.coerceTypes
      ? coerce(attribute.value)
      : attribute.value;
  }
  if (trimmed) record[options.textKey] = options.coerceTypes ? coerce(trimmed) : trimmed;

  const buckets = new Map<string, unknown[]>();
  for (const child of children) {
    const value = convertElement(child, options);
    const list = buckets.get(child.name);
    if (list) list.push(value);
    else buckets.set(child.name, [value]);
  }
  for (const [name, values] of buckets) {
    record[name] = values.length === 1 ? values[0] : values;
  }
  return record;
}

/** Convert a parsed document to a plain JSON value. */
export function xmlToJson(document: XmlDocument, options: XmlToJsonOptions = DEFAULT_XML_OPTIONS): unknown {
  const root = rootElement(document);
  if (!root) return {};
  return { [root.name]: convertElement(root, options) };
}

/** Pretty-printed JSON text for the tool's output pane. */
export function xmlToJsonText(document: XmlDocument, options: XmlToJsonOptions = DEFAULT_XML_OPTIONS): string {
  return JSON.stringify(xmlToJson(document, options), null, 2);
}

/** One-line description of the tree, used as the output header. */
export function xmlSummary(document: XmlDocument): string {
  const root = rootElement(document);
  const name = root?.name ?? "document";
  const elements = countElements(document);
  return `${name}: ${elements} element${elements === 1 ? "" : "s"}, ${textContent(document, true).length} characters of text`;
}

function countElements(document: XmlDocument): number {
  let count = 0;
  const walk = (node: XmlElement) => {
    count += 1;
    for (const child of childElements(node)) walk(child);
  };
  const root = rootElement(document);
  if (root) walk(root);
  return count;
}

export const XML_TO_JSON_NOTES = [
  "Attributes become @name keys; the prefix is configurable and an empty prefix drops them.",
  "An element with only text becomes a string — the usual case for leaf values.",
  "A repeated sibling name becomes an array, in document order; a single one stays a value.",
  "Mixed content puts the element's own text under #text so it is never silently lost.",
  "Numbers and booleans are kept as strings unless type conversion is enabled.",
] as const;
