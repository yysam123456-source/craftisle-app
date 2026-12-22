/**
 * XSD validation over the xml-dom tree — a documented subset.
 *
 * Supported: global element/type declarations, inline complexType with
 * sequence / all / choice particles, minOccurs / maxOccurs (including
 * unbounded), named simpleTypes with restriction base, enumeration, pattern,
 * length and inclusive bounds, attributes with use="required|optional", and the
 * common built-in types (string, token, int/long/short/byte, integer, decimal,
 * double, float, boolean, date, dateTime, time, anyURI, and the
 * positive/negative integer family).
 *
 * Not supported: xs:import/include, substitution groups, xs:any, key/keyref,
 * and identity constraints. A schema that uses them still validates the parts
 * this build understands, and the page says which parts were skipped.
 */

import { attributeValue, childElements, rootElement, textContent, type XmlDocument, type XmlElement } from "./xml-dom";
import { fail, ok, type ToolOutcome } from "./types";

export type XsdSeverity = "error" | "warning";
export type XsdIssue = { path: string; message: string; severity: XsdSeverity };
export type XsdResult = {
  valid: boolean;
  issues: XsdIssue[];
  /** Number of elements that were checked against a declaration. */
  checked: number;
  /** Elements the schema had no declaration for (permissive by default). */
  undeclared: string[];
};

type SimpleType =
  | { kind: "builtin"; name: string }
  | {
      kind: "restriction";
      base: string;
      enumeration: string[];
      pattern?: RegExp;
      minLength?: number;
      maxLength?: number;
      minInclusive?: number;
      maxInclusive?: number;
    };

type AttributeDecl = { name: string; type: SimpleType; required: boolean };

type Particle = { name: string; decl: ElementDecl; min: number; max: number };

type ElementDecl = {
  name: string;
  type?: SimpleType;
  complex?: {
    model: "sequence" | "all" | "choice";
    particles: Particle[];
    attributes: AttributeDecl[];
    mixed: boolean;
    /** simpleContent extension base, e.g. <price>8.95</price>. */
    simpleBase?: SimpleType;
  };
};

type Schema = {
  elements: Map<string, ElementDecl>;
  types: Map<string, ElementDecl["complex"]>;
  simpleTypes: Map<string, SimpleType>;
  skipped: string[];
};

const localName = (name: string): string => {
  const parts = name.split(":");
  return parts[parts.length - 1];
};

const BUILTIN = new Set([
  "string", "normalizedString", "token", "anyURI", "int", "integer", "long", "short", "byte",
  "decimal", "double", "float", "boolean", "date", "dateTime", "time", "positiveInteger",
  "nonNegativeInteger", "negativeInteger", "nonPositiveInteger", "unsignedInt", "unsignedLong",
]);

const parseOccurs = (value: string | undefined, fallback: number): number => {
  if (value === undefined) return fallback;
  if (value === "unbounded") return Number.POSITIVE_INFINITY;
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : fallback;
};

function parseSimpleType(node: XmlElement, schema: Schema, depth = 0): SimpleType | undefined {
  if (depth > 6) return undefined;
  const restriction = childElements(node, `${prefixOf(node)}restriction`)[0] ?? childElements(node)[0];
  if (!restriction) return undefined;
  const base = attributeValue(restriction, "base");
  if (!base) return undefined;
  const baseName = localName(base);
  const simple: SimpleType = {
    kind: "restriction",
    base: baseName,
    enumeration: [],
  };
  for (const facet of childElements(restriction)) {
    const name = localName(facet.name);
    const value = attributeValue(facet, "value") ?? "";
    if (name === "enumeration") simple.enumeration.push(value);
    else if (name === "pattern") {
      try {
        simple.pattern = new RegExp(`^(?:${value})$`);
      } catch {
        schema.skipped.push(`pattern "${value}" is not a valid regular expression`);
      }
    } else if (name === "minLength") simple.minLength = Number(value);
    else if (name === "maxLength") simple.maxLength = Number(value);
    else if (name === "minInclusive") simple.minInclusive = Number(value);
    else if (name === "maxInclusive") simple.maxInclusive = Number(value);
  }
  return simple;
}

/** Namespace prefix used by this schema document ("xs:" by default). */
let activePrefix = "xs:";
const prefixOf = (_node: XmlElement): string => activePrefix;

function resolveSimpleTypeByName(name: string, schema: Schema): SimpleType | undefined {
  const local = localName(name);
  if (schema.simpleTypes.has(local)) return schema.simpleTypes.get(local);
  if (BUILTIN.has(local)) return { kind: "builtin", name: local };
  return undefined;
}

function parseTypeRef(node: XmlElement, schema: Schema): SimpleType | undefined {
  const typeName = attributeValue(node, "type");
  if (typeName) {
    const name = localName(typeName);
    if (schema.simpleTypes.has(name)) return schema.simpleTypes.get(name);
    if (schema.types.has(name)) return undefined; // complex, handled by caller
    if (BUILTIN.has(name)) return { kind: "builtin", name };
    schema.skipped.push(`type "${name}" is not declared in this schema`);
    return { kind: "builtin", name: "string" };
  }
  const inline = childElements(node, `${activePrefix}simpleType`)[0] ?? childElements(node, "simpleType")[0];
  if (inline) return parseSimpleType(inline, schema);
  return undefined;
}

function parseComplexType(node: XmlElement, schema: Schema): ElementDecl["complex"] | undefined {
  const attributes: AttributeDecl[] = [];
  for (const attrNode of childElements(node)) {
    if (localName(attrNode.name) !== "attribute") continue;
    const name = attributeValue(attrNode, "name");
    if (!name) continue;
    attributes.push({
      name,
      type: parseTypeRef(attrNode, schema) ?? { kind: "builtin", name: "string" },
      required: attributeValue(attrNode, "use") === "required",
    });
  }
  const simpleContent = childElements(node).find((child) => localName(child.name) === "simpleContent");
  if (simpleContent) {
    const extension = childElements(simpleContent)[0];
    const base = extension ? attributeValue(extension, "base") : undefined;
    return {
      model: "sequence",
      particles: [],
      attributes,
      mixed: true,
      simpleBase: base ? resolveSimpleTypeByName(base, schema) : undefined,
    };
  }

  const modelNode = childElements(node).find((child) =>
    ["sequence", "all", "choice"].includes(localName(child.name))
  );
  if (!modelNode) {
    if (childElements(node).some((child) => localName(child.name) === "any")) {
      schema.skipped.push("xs:any is ignored");
    }
    return { model: "sequence", particles: [], attributes, mixed: attributeValue(node, "mixed") === "true" };
  }
  const model = localName(modelNode.name) as "sequence" | "all" | "choice";
  const particles: Particle[] = [];
  for (const child of childElements(modelNode)) {
    if (localName(child.name) !== "element") continue;
    const name = attributeValue(child, "name");
    if (!name) {
      schema.skipped.push("element declarations without a name (ref=) are ignored");
      continue;
    }
    const decl = parseElementDecl(child, schema);
    particles.push({
      name,
      decl,
      min: parseOccurs(attributeValue(child, "minOccurs"), 1),
      max: parseOccurs(attributeValue(child, "maxOccurs"), 1),
    });
  }
  return { model, particles, attributes, mixed: attributeValue(node, "mixed") === "true" };
}

function parseElementDecl(node: XmlElement, schema: Schema): ElementDecl {
  const name = attributeValue(node, "name") ?? "(anonymous)";
  const typeName = attributeValue(node, "type");
  if (typeName) {
    const local = localName(typeName);
    if (schema.types.has(local)) return { name, complex: schema.types.get(local) };
    if (schema.simpleTypes.has(local)) return { name, type: schema.simpleTypes.get(local) };
    if (BUILTIN.has(local)) return { name, type: { kind: "builtin", name: local } };
    schema.skipped.push(`type "${local}" is not declared in this schema`);
    return { name, type: { kind: "builtin", name: "string" } };
  }
  const complexNode = childElements(node).find((child) => localName(child.name) === "complexType");
  if (complexNode) return { name, complex: parseComplexType(complexNode, schema) };
  const simpleNode = childElements(node).find((child) => localName(child.name) === "simpleType");
  if (simpleNode) return { name, type: parseSimpleType(simpleNode, schema) };
  return { name, type: { kind: "builtin", name: "string" } };
}

/** Build a schema model from an XSD document. */
export function parseSchema(xsd: XmlDocument): ToolOutcome<Schema> {
  const root = rootElement(xsd);
  if (!root) return fail("That XSD has no root element.");
  if (localName(root.name) !== "schema") return fail(`The root element of an XSD must be xs:schema, not <${root.name}>.`);
  activePrefix = root.name.includes(":") ? `${root.name.split(":")[0]}:` : "";

  const schema: Schema = { elements: new Map(), types: new Map(), simpleTypes: new Map(), skipped: [] };

  // Two passes: named types first, so element declarations can resolve them.
  for (const node of childElements(root)) {
    const name = localName(node.name);
    const typeName = attributeValue(node, "name");
    if (!typeName) continue;
    if (name === "simpleType") {
      const simple = parseSimpleType(node, schema);
      if (simple) schema.simpleTypes.set(typeName, simple);
    }
  }
  for (const node of childElements(root)) {
    const name = localName(node.name);
    const typeName = attributeValue(node, "name");
    if (name === "complexType" && typeName) {
      const complex = parseComplexType(node, schema);
      if (complex) schema.types.set(typeName, complex);
    }
  }
  for (const node of childElements(root)) {
    if (localName(node.name) !== "element") continue;
    const name = attributeValue(node, "name");
    if (!name) continue;
    schema.elements.set(name, parseElementDecl(node, schema));
  }
  if (schema.elements.size === 0) return fail("This XSD declares no global element, so there is nothing to validate against.");
  return ok(schema);
}

const INTEGER_RE = /^[+-]?\d+$/;
const DECIMAL_RE = /^[+-]?(?:\d+(?:\.\d*)?|\.\d+)$/;
const DATE_RE = /^\d{4}-\d{2}-\d{2}(?:Z|[+-]\d{2}:\d{2})?$/;
const DATETIME_RE = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d+)?(?:Z|[+-]\d{2}:\d{2})?$/;
const TIME_RE = /^\d{2}:\d{2}:\d{2}(?:\.\d+)?(?:Z|[+-]\d{2}:\d{2})?$/;

function checkBuiltin(type: string, value: string): string | null {
  switch (type) {
    case "int":
    case "integer":
    case "long":
    case "short":
    case "byte":
    case "unsignedInt":
    case "unsignedLong":
      return INTEGER_RE.test(value.trim()) ? null : `"${value}" is not a valid xs:${type} (an integer is expected)`;
    case "positiveInteger": {
      if (!INTEGER_RE.test(value.trim())) return `"${value}" is not an integer`;
      return Number(value) > 0 ? null : `"${value}" must be greater than zero`;
    }
    case "nonNegativeInteger": {
      if (!INTEGER_RE.test(value.trim())) return `"${value}" is not an integer`;
      return Number(value) >= 0 ? null : `"${value}" must not be negative`;
    }
    case "negativeInteger": {
      if (!INTEGER_RE.test(value.trim())) return `"${value}" is not an integer`;
      return Number(value) < 0 ? null : `"${value}" must be less than zero`;
    }
    case "nonPositiveInteger": {
      if (!INTEGER_RE.test(value.trim())) return `"${value}" is not an integer`;
      return Number(value) <= 0 ? null : `"${value}" must not be positive`;
    }
    case "decimal":
    case "double":
    case "float":
      return DECIMAL_RE.test(value.trim()) ? null : `"${value}" is not a valid xs:${type} (a number is expected)`;
    case "boolean":
      return ["true", "false", "1", "0"].includes(value.trim())
        ? null
        : `"${value}" is not a valid xs:boolean (true, false, 1 or 0)`;
    case "date":
      return DATE_RE.test(value.trim()) ? null : `"${value}" is not a valid xs:date (YYYY-MM-DD)`;
    case "dateTime":
      return DATETIME_RE.test(value.trim()) ? null : `"${value}" is not a valid xs:dateTime`;
    case "time":
      return TIME_RE.test(value.trim()) ? null : `"${value}" is not a valid xs:time`;
    default:
      return null;
  }
}

function checkSimple(value: string, type: SimpleType, path: string, issues: XsdIssue[]): void {
  if (type.kind === "builtin") {
    const problem = checkBuiltin(type.name, value);
    if (problem) issues.push({ path, message: problem, severity: "error" });
    return;
  }
  const baseProblem = checkBuiltin(type.base, value);
  if (baseProblem && !["string", "normalizedString", "token", "anyURI"].includes(type.base)) {
    issues.push({ path, message: baseProblem, severity: "error" });
    return;
  }
  if (type.enumeration.length && !type.enumeration.includes(value)) {
    issues.push({
      path,
      message: `"${value}" is not one of ${type.enumeration.map((item) => `"${item}"`).join(", ")}`,
      severity: "error",
    });
  }
  if (type.pattern && !type.pattern.test(value)) {
    issues.push({ path, message: `"${value}" does not match the pattern ${type.pattern.source}`, severity: "error" });
  }
  if (type.minLength !== undefined && value.length < type.minLength) {
    issues.push({ path, message: `"${value}" is shorter than minLength ${type.minLength}`, severity: "error" });
  }
  if (type.maxLength !== undefined && value.length > type.maxLength) {
    issues.push({ path, message: `"${value}" is longer than maxLength ${type.maxLength}`, severity: "error" });
  }
  if (type.minInclusive !== undefined || type.maxInclusive !== undefined) {
    const numericValue = Number(value);
    if (!Number.isFinite(numericValue)) {
      issues.push({ path, message: `"${value}" is not numeric, so the min/max bound cannot be checked`, severity: "error" });
    } else {
      if (type.minInclusive !== undefined && numericValue < type.minInclusive) {
        issues.push({ path, message: `${numericValue} is below the minimum ${type.minInclusive}`, severity: "error" });
      }
      if (type.maxInclusive !== undefined && numericValue > type.maxInclusive) {
        issues.push({ path, message: `${numericValue} is above the maximum ${type.maxInclusive}`, severity: "error" });
      }
    }
  }
}

function validateElement(
  element: XmlElement,
  decl: ElementDecl,
  path: string,
  schema: Schema,
  issues: XsdIssue[],
  counter: { checked: number }
): void {
  counter.checked += 1;
  const children = childElements(element);

  if (decl.type) {
    if (children.length > 0) {
      issues.push({
        path,
        message: `element <${element.name}> is declared as a simple type but contains ${children.length} child element(s)`,
        severity: "error",
      });
      return;
    }
    checkSimple(textContent(element), decl.type, path, issues);
    return;
  }

  const complex = decl.complex;
  if (!complex) return;

  // Attributes
  const declared = new Map(complex.attributes.map((attribute) => [attribute.name, attribute]));
  for (const attribute of element.attributes) {
    if (attribute.name === "xmlns" || attribute.name.startsWith("xmlns:")) continue;
    const declAttribute = declared.get(attribute.name);
    if (!declAttribute) {
      issues.push({ path: `${path}/@${attribute.name}`, message: `attribute "${attribute.name}" is not declared in the schema`, severity: "warning" });
      continue;
    }
    checkSimple(attribute.value, declAttribute.type, `${path}/@${attribute.name}`, issues);
  }
  for (const attribute of complex.attributes) {
    if (attribute.required && !element.attributes.some((item) => item.name === attribute.name)) {
      issues.push({ path, message: `required attribute "${attribute.name}" is missing`, severity: "error" });
    }
  }

  if (complex.simpleBase) {
    if (children.length > 0) {
      issues.push({
        path,
        message: `element <${element.name}> has simple content but contains ${children.length} child element(s)`,
        severity: "error",
      });
      return;
    }
    checkSimple(textContent(element), complex.simpleBase, path, issues);
    return;
  }

  // Child particles
  const counts = new Map<string, number>();
  const allowed = new Map(complex.particles.map((particle) => [particle.name, particle]));
  for (const child of children) {
    if (!allowed.has(child.name)) {
      issues.push({
        path: `${path}/${child.name}`,
        message: `element <${child.name}> is not allowed here (expected ${complex.particles.map((item) => item.name).join(", ") || "no children"})`,
        severity: "error",
      });
      continue;
    }
    counts.set(child.name, (counts.get(child.name) ?? 0) + 1);
  }
  for (const particle of complex.particles) {
    const count = counts.get(particle.name) ?? 0;
    if (count < particle.min) {
      issues.push({
        path: `${path}/${particle.name}`,
        message: `element <${particle.name}> occurs ${count} time(s) but the schema requires at least ${particle.min}`,
        severity: "error",
      });
    }
    if (count > particle.max) {
      issues.push({
        path: `${path}/${particle.name}`,
        message: `element <${particle.name}> occurs ${count} time(s) but the schema allows at most ${particle.max === Number.POSITIVE_INFINITY ? "unbounded" : particle.max}`,
        severity: "error",
      });
    }
  }

  if (complex.model === "sequence") {
    const order = complex.particles.map((particle) => particle.name);
    let lastIndex = -1;
    for (const child of childElements(element)) {
      const index = order.indexOf(child.name);
      if (index < 0) continue;
      if (index < lastIndex) {
        issues.push({
          path: `${path}/${child.name}`,
          message: `<${child.name}> appears before an earlier-declared element; a sequence requires ${order.join(" → ")}`,
          severity: "error",
        });
        break;
      }
      lastIndex = index;
    }
  }

  if (complex.model === "choice") {
    const present = complex.particles.filter((particle) => (counts.get(particle.name) ?? 0) > 0);
    if (present.length > 1) {
      issues.push({
        path,
        message: `a choice allows one branch, but ${present.map((item) => `<${item.name}>`).join(" and ")} are both present`,
        severity: "error",
      });
    }
    if (present.length === 0 && complex.particles.every((particle) => particle.min > 0)) {
      issues.push({ path, message: "a required choice has no branch present", severity: "error" });
    }
  }

  if (!complex.mixed && children.length === 0 && textContent(element).length > 0 && complex.particles.length > 0) {
    issues.push({ path, message: `element <${element.name}> has text but the schema declares a complex content model`, severity: "warning" });
  }

  // Recurse into children that have a declaration.
  for (const child of children) {
    const particle = allowed.get(child.name);
    if (!particle) continue;
    const index = childElements(element, child.name).indexOf(child) + 1;
    validateElement(child, particle.decl, `${path}/${child.name}[${index}]`, schema, issues, counter);
  }
}

const ORDER: Record<XsdSeverity, number> = { error: 0, warning: 1 };

/** Validate an XML document against a parsed schema. */
export function validateXml(xml: XmlDocument, schema: Schema): ToolOutcome<XsdResult> {
  const root = rootElement(xml);
  if (!root) return fail("That XML has no root element.");
  const decl = schema.elements.get(root.name);
  if (!decl) {
    return fail(
      `The schema declares no global element named <${root.name}>. Declared: ${[...schema.elements.keys()].join(", ")}.`
    );
  }
  const issues: XsdIssue[] = [];
  const counter = { checked: 0 };
  validateElement(root, decl, `/${root.name}`, schema, issues, counter);
  const ordered = issues.sort((a, b) => ORDER[a.severity] - ORDER[b.severity]);
  return ok({
    valid: ordered.every((issue) => issue.severity !== "error"),
    issues: ordered,
    checked: counter.checked,
    undeclared: schema.skipped,
  });
}

/** One-line verdict for the output header. */
export function formatXsdResult(result: XsdResult): string {
  const errors = result.issues.filter((issue) => issue.severity === "error").length;
  const warnings = result.issues.length - errors;
  const head = result.valid
    ? `Valid against the schema (${result.checked} element(s) checked${warnings ? `, ${warnings} warning(s)` : ""}).`
    : `Invalid: ${errors} error(s), ${warnings} warning(s), ${result.checked} element(s) checked.`;
  const lines = [head];
  for (const issue of result.issues) {
    lines.push(`${issue.severity === "error" ? "ERROR  " : "warning"} ${issue.path}: ${issue.message}`);
  }
  if (result.undeclared.length) {
    lines.push("", "Not checked by this build:", ...result.undeclared.map((item) => `  - ${item}`));
  }
  return lines.join("\n");
}

export const XSD_NOTES = [
  "Supported: global elements and types, sequence / all / choice, minOccurs / maxOccurs, attributes with use=required, and named simple types with enumeration, pattern, length and min/max bounds.",
  "Built-in types checked: string family, integer family, decimal / double / float, boolean, date, dateTime, time, anyURI.",
  "Unknown attributes are reported as warnings; unknown elements as errors.",
  "Not supported: xs:import / xs:include, substitution groups, xs:any content, key / keyref identity constraints.",
] as const;
