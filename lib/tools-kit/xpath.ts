/**
 * XPath 1.0 subset over the xml-dom tree.
 *
 * Supported, and stated on the page: absolute and relative paths, `//`
 * (descendant-or-self), `*`, `@attr`, `@*`, `text()`, `node()`, `.`, `..`,
 * and predicates with a position (`[2]`, `[last()]`), an attribute or child
 * existence test, string equality/inequality on an attribute or on text,
 * numeric comparison on an attribute, and `contains()` / `starts-with()`.
 *
 * Not supported: other axes (`following-sibling`, `ancestor`…), namespace
 * prefixes, `count()`/`sum()`/`string()` style functions, and unions. Those
 * return a readable "not supported" error instead of a wrong answer.
 */

import {
  allElements,
  childElements,
  rootElement,
  textContent,
  type XmlDocument,
  type XmlElement,
  type XmlNode,
  type XmlText,
} from "./xml-dom";
import { fail, ok, type ToolOutcome } from "./types";

type Axis = "child" | "descendant" | "self" | "parent" | "attribute";
type NameTest = { kind: "name"; name: string } | { kind: "any" } | { kind: "text" } | { kind: "node" };

type Predicate =
  | { kind: "index"; value: number }
  | { kind: "lastOffset"; offset: number }
  | { kind: "positionEquals"; value: number }
  | { kind: "attrExists"; name: string }
  | { kind: "attrCompare"; name: string; op: "=" | "!=" | ">" | "<" | ">=" | "<="; value: string }
  | { kind: "childExists"; name: string }
  | { kind: "childCompare"; name: string; op: "=" | "!=" | ">" | "<" | ">=" | "<="; value: string }
  | { kind: "textCompare"; op: "=" | "!="; value: string }
  | { kind: "stringFn"; fn: "contains" | "starts-with"; source: string; value: string };

type Step = { axis: Axis; test: NameTest; predicates: Predicate[]; throughDescendant?: boolean };

export type XPathMatch = {
  path: string;
  kind: "element" | "attribute" | "text";
  name: string;
  value: string;
};

type Candidate =
  | { kind: "element"; node: XmlElement }
  | { kind: "document"; node: XmlDocument }
  | { kind: "attribute"; owner: XmlElement; name: string; value: string }
  | { kind: "text"; node: XmlText; owner: XmlElement };

const UNSUPPORTED_AXES = /[A-Za-z-]+\s*::|\b(count|sum|string|number|concat|normalize-space|local-name)\s*\(/;

/** Split on `/` but never inside brackets or quotes. */
function splitPath(expression: string): string[] {
  const parts: string[] = [];
  let current = "";
  let depth = 0;
  let quote = "";
  for (const char of expression) {
    if (quote) {
      current += char;
      if (char === quote) quote = "";
      continue;
    }
    if (char === "'" || char === '"') {
      quote = char;
      current += char;
      continue;
    }
    if (char === "[") depth += 1;
    if (char === "]") depth -= 1;
    if (char === "/" && depth === 0) {
      parts.push(current);
      current = "";
      continue;
    }
    current += char;
  }
  parts.push(current);
  return parts;
}

function parsePredicate(raw: string): Predicate | null {
  const text = raw.trim();
  if (!text) return null;
  // [2]
  if (/^-?\d+$/.test(text)) return { kind: "index", value: Number(text) };
  // [last()] and [last()-1]
  const lastMatch = text.match(/^last\(\)\s*(?:-\s*(\d+))?$/);
  if (lastMatch) return { kind: "lastOffset", offset: lastMatch[1] ? Number(lastMatch[1]) : 0 };
  const positionMatch = text.match(/^position\(\)\s*=\s*(\d+)$/);
  if (positionMatch) return { kind: "positionEquals", value: Number(positionMatch[1]) };
  // [@attr]
  const attrExists = text.match(/^@([A-Za-z_:][\w:.-]*)$/);
  if (attrExists) return { kind: "attrExists", name: attrExists[1] };
  // [@attr='value'] / [@attr!='value'] / numeric comparisons
  const attrCompare = text.match(/^@([A-Za-z_:][\w:.-]*)\s*(!=|>=|<=|=|>|<)\s*('[^']*'|"[^"]*"|-?\d+(?:\.\d+)?)$/);
  if (attrCompare) {
    const rawValue = attrCompare[3];
    const value = /^['"]/.test(rawValue) ? rawValue.slice(1, -1) : rawValue;
    return { kind: "attrCompare", name: attrCompare[1], op: attrCompare[2] as "=", value };
  }
  // [child]
  const childExists = text.match(/^([A-Za-z_:][\w:.-]*)$/);
  if (childExists) return { kind: "childExists", name: childExists[1] };
  // [price>10] / [title='Alpha']
  const childCompare = text.match(
    /^([A-Za-z_:][\w:.-]*)\s*(!=|>=|<=|=|>|<)\s*('[^']*'|"[^"]*"|-?\d+(?:\.\d+)?)$/
  );
  if (childCompare) {
    const raw = childCompare[3];
    return {
      kind: "childCompare",
      name: childCompare[1],
      op: childCompare[2] as "=",
      value: /^['"]/.test(raw) ? raw.slice(1, -1) : raw,
    };
  }
  // [text()='value']
  const textCompare = text.match(/^text\(\)\s*(!=|=)\s*('[^']*'|"[^"]*")$/);
  if (textCompare) {
    return { kind: "textCompare", op: textCompare[1] as "=", value: textCompare[2].slice(1, -1) };
  }
  // [contains(@attr,'v')] / [starts-with(@attr,'v')] / [contains(text(),'v')]
  const stringFn = text.match(/^(contains|starts-with)\(\s*(@[A-Za-z_:][\w:.-]*|text\(\))\s*,\s*('[^']*'|"[^"]*")\s*\)$/);
  if (stringFn) {
    return { kind: "stringFn", fn: stringFn[1] as "contains", source: stringFn[2], value: stringFn[3].slice(1, -1) };
  }
  return null;
}

function parseStep(raw: string, axis: Axis): Step | null {
  let body = raw.trim();
  if (!body) return null;
  if (body === ".") return { axis: "self", test: { kind: "node" }, predicates: [] };
  if (body === "..") return { axis: "parent", test: { kind: "node" }, predicates: [] };

  const predicates: Predicate[] = [];
  // Trailing predicates, possibly more than one.
  for (;;) {
    const match = body.match(/\[([^\]]*)\]\s*$/);
    if (!match) break;
    const predicate = parsePredicate(match[1]);
    if (!predicate) return null;
    predicates.unshift(predicate);
    body = body.slice(0, match.index).trim();
    if (!body) return null;
  }

  if (body.startsWith("@")) {
    const name = body.slice(1);
    return {
      axis: "attribute",
      test: name === "*" ? { kind: "any" } : { kind: "name", name },
      predicates,
      throughDescendant: axis === "descendant",
    };
  }
  if (body === "*") return { axis, test: { kind: "any" }, predicates };
  if (body === "text()") return { axis, test: { kind: "text" }, predicates };
  if (body === "node()") return { axis, test: { kind: "node" }, predicates };
  if (/^[A-Za-z_:][\w:.-]*$/.test(body)) return { axis, test: { kind: "name", name: body }, predicates };
  return null;
}

function parsePath(expression: string): Step[] | null {
  const trimmed = expression.trim();
  if (!trimmed) return null;
  const parts = splitPath(trimmed);
  const steps: Step[] = [];
  let pendingDescendant = false;
  parts.forEach((part, index) => {
    // A leading empty part comes from a leading "/"; any later empty part means "//".
    if (part === "") {
      if (index > 0) pendingDescendant = true;
      return;
    }
    const axis: Axis = pendingDescendant ? "descendant" : "child";
    pendingDescendant = false;
    const step = parseStep(part, axis);
    if (!step) {
      steps.push({ axis, test: { kind: "name", name: `__BAD__${part}` }, predicates: [] });
      return;
    }
    steps.push(step);
  });
  return steps;
}

function buildParents(document: XmlDocument): Map<XmlNode, XmlElement | XmlDocument> {
  const parents = new Map<XmlNode, XmlElement | XmlDocument>();
  const walk = (parent: XmlElement | XmlDocument) => {
    for (const child of parent.children) {
      parents.set(child, parent);
      if (child.kind === "element") walk(child);
    }
  };
  walk(document);
  return parents;
}

function elementLabel(element: XmlElement, parents: Map<XmlNode, XmlElement | XmlDocument>): string {
  const parent = parents.get(element);
  if (!parent) return `/${element.name}`;
  const sameName = parent.children.filter(
    (child): child is XmlElement => child.kind === "element" && child.name === element.name
  );
  const index = sameName.indexOf(element) + 1;
  const base = parent.kind === "document" ? "" : elementLabel(parent, parents);
  return `${base}/${element.name}${sameName.length > 1 ? `[${index}]` : ""}`;
}

function candidatePath(candidate: Candidate, parents: Map<XmlNode, XmlElement | XmlDocument>): string {
  if (candidate.kind === "document") return "/";
  if (candidate.kind === "element") return elementLabel(candidate.node, parents);
  if (candidate.kind === "attribute") return `${elementLabel(candidate.owner, parents)}/@${candidate.name}`;
  const owner = candidate.owner;
  return `${elementLabel(owner, parents)}/text()`;
}

function childrenOf(candidate: Candidate): Candidate[] {
  if (candidate.kind === "document") {
    return candidate.node.children
      .filter((node): node is XmlElement => node.kind === "element")
      .map((node) => ({ kind: "element", node }) as Candidate);
  }
  if (candidate.kind !== "element") return [];
  return candidate.node.children
    .filter((node): node is XmlElement => node.kind === "element")
    .map((node) => ({ kind: "element", node }) as Candidate);
}

function descendantsOf(candidate: Candidate): Candidate[] {
  const out: Candidate[] = [];
  const visit = (current: Candidate) => {
    for (const child of childrenOf(current)) {
      out.push(child);
      visit(child);
    }
  };
  visit(candidate);
  return out;
}

function textNodesOf(candidate: Candidate): XmlText[] {
  if (candidate.kind === "document") {
    return candidate.node.children.filter((node): node is XmlText => node.kind === "text");
  }
  if (candidate.kind !== "element") return [];
  return candidate.node.children.filter((node): node is XmlText => node.kind === "text");
}

function matchesTest(candidate: Candidate, test: NameTest): boolean {
  if (test.kind === "any") return true;
  if (test.kind === "node") return true;
  if (test.kind === "text") return candidate.kind === "text";
  if (candidate.kind === "element") return candidate.node.name === test.name;
  if (candidate.kind === "attribute") return candidate.name === test.name;
  return false;
}

const numeric = (value: string): number => {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : Number.NaN;
};

function predicateHolds(predicate: Predicate, candidate: Candidate, position: number, size: number): boolean {
  switch (predicate.kind) {
    case "index":
      return predicate.value < 0 ? position === size + predicate.value + 1 : position === predicate.value;
    case "lastOffset":
      return position === size - predicate.offset;
    case "positionEquals":
      return position === predicate.value;
    case "attrExists":
      return candidate.kind === "element" && candidate.node.attributes.some((attr) => attr.name === predicate.name);
    case "attrCompare": {
      if (candidate.kind !== "element") return false;
      const attr = candidate.node.attributes.find((item) => item.name === predicate.name);
      if (!attr) return false;
      if (predicate.op === "=" || predicate.op === "!=") {
        const equal = attr.value === predicate.value;
        return predicate.op === "=" ? equal : !equal;
      }
      const left = numeric(attr.value);
      const right = numeric(predicate.value);
      if (Number.isNaN(left) || Number.isNaN(right)) return false;
      if (predicate.op === ">") return left > right;
      if (predicate.op === "<") return left < right;
      if (predicate.op === ">=") return left >= right;
      return left <= right;
    }
    case "childExists":
      return candidate.kind === "element" && childElements(candidate.node, predicate.name).length > 0;
    case "childCompare": {
      if (candidate.kind !== "element") return false;
      const child = childElements(candidate.node, predicate.name)[0];
      if (!child) return false;
      const text = textContent(child);
      if (predicate.op === "=" || predicate.op === "!=") {
        const equal = text === predicate.value;
        return predicate.op === "=" ? equal : !equal;
      }
      const left = numeric(text);
      const right = numeric(predicate.value);
      if (Number.isNaN(left) || Number.isNaN(right)) return false;
      if (predicate.op === ">") return left > right;
      if (predicate.op === "<") return left < right;
      if (predicate.op === ">=") return left >= right;
      return left <= right;
    }
    case "textCompare": {
      if (candidate.kind !== "element" && candidate.kind !== "text") return false;
      const text = candidate.kind === "text" ? candidate.node.value.trim() : textContent(candidate.node);
      return predicate.op === "=" ? text === predicate.value : text !== predicate.value;
    }
    case "stringFn": {
      if (candidate.kind !== "element") return false;
      let source: string | undefined;
      if (predicate.source === "text()") source = textContent(candidate.node);
      else source = candidate.node.attributes.find((item) => item.name === predicate.source.slice(1))?.value;
      if (source === undefined) return false;
      return predicate.fn === "contains" ? source.includes(predicate.value) : source.startsWith(predicate.value);
    }
    default:
      return false;
  }
}

function applyPredicates(candidates: Candidate[], predicates: Predicate[]): Candidate[] {
  let current = candidates;
  for (const predicate of predicates) {
    const size = current.length;
    current = current.filter((candidate, index) => predicateHolds(predicate, candidate, index + 1, size));
  }
  return current;
}

/** Evaluate a path and return every node it selects, with a readable path. */
export function evaluateXPath(document: XmlDocument, expression: string): ToolOutcome<{ matches: XPathMatch[] }> {
  const source = expression.trim();
  if (!source) return fail("Type an expression, for example /catalog/book/title.");
  if (UNSUPPORTED_AXES.test(source)) {
    return fail("That expression uses an axis or function this tester does not implement. Supported: /, //, *, @attr, text(), node(), ., .. and predicates with position, attribute, text, contains() and starts-with().");
  }
  const steps = parsePath(source);
  if (!steps) return fail("That expression could not be parsed. Check the brackets and quotes.");
  const broken = steps.find((step) => step.test.kind === "name" && step.test.name.startsWith("__BAD__"));
  if (broken && broken.test.kind === "name") {
    return fail(`"${broken.test.name.replace("__BAD__", "")}" is not a step this tester understands.`);
  }
  if (!rootElement(document)) return fail("That XML has no root element.");

  const parents = buildParents(document);
  let candidates: Candidate[] = [{ kind: "document", node: document }];

  for (const step of steps) {
    let next: Candidate[] = [];
    for (const candidate of candidates) {
      if (step.axis === "self") {
        next.push(candidate);
      } else if (step.axis === "parent") {
        const node = candidate.kind === "element" ? candidate.node : candidate.kind === "text" ? candidate.node : null;
        const parent = node ? parents.get(node) : undefined;
        if (parent) next.push(parent.kind === "document" ? { kind: "document", node: parent } : { kind: "element", node: parent });
      } else if (step.axis === "attribute") {
        const owners: XmlElement[] =
          candidate.kind === "document"
            ? allElements(candidate.node)
            : candidate.kind === "element"
              ? step.throughDescendant
                ? [
                    candidate.node,
                    ...descendantsOf(candidate).flatMap((item) => (item.kind === "element" ? [item.node] : [])),
                  ]
                : [candidate.node]
              : [];
        for (const owner of owners) {
          for (const attribute of owner.attributes) {
            const asCandidate: Candidate = {
              kind: "attribute",
              owner,
              name: attribute.name,
              value: attribute.value,
            };
            if (matchesTest(asCandidate, step.test)) next.push(asCandidate);
          }
        }
      } else {
        const pool = step.axis === "descendant" ? descendantsOf(candidate) : childrenOf(candidate);
        for (const child of pool) if (matchesTest(child, step.test)) next.push(child);
        if (step.test.kind === "text") {
          const owners: XmlElement[] =
            step.axis === "descendant" && candidate.kind === "element"
              ? [candidate.node, ...descendantsOf(candidate).flatMap((item) => (item.kind === "element" ? [item.node] : []))]
              : candidate.kind === "element"
                ? [candidate.node]
                : [];
          for (const owner of owners) {
            for (const node of textNodesOf({ kind: "element", node: owner })) {
              if (node.value.trim()) next.push({ kind: "text", node, owner });
            }
          }
        }
      }
    }
    next = applyPredicates(next, step.predicates);
    candidates = next;
    if (candidates.length === 0) break;
  }

  const matches: XPathMatch[] = candidates.map((candidate) => {
    if (candidate.kind === "document") {
      return { path: "/", kind: "element", name: "#document", value: "" };
    }
    if (candidate.kind === "element") {
      return {
        path: candidatePath(candidate, parents),
        kind: "element",
        name: candidate.node.name,
        value: textContent(candidate.node),
      };
    }
    if (candidate.kind === "attribute") {
      return { path: candidatePath(candidate, parents), kind: "attribute", name: candidate.name, value: candidate.value };
    }
    return { path: candidatePath(candidate, parents), kind: "text", name: "text()", value: candidate.node.value.trim() };
  });

  return ok({ matches });
}

export const XPATH_NOTES = [
  "Supported: / and // paths, *, @attr, @*, text(), node(), . and ..",
  "Predicates: [2], [last()], [@id], [@id='x'], [price>10], [name], [text()='A'], [contains(@class,'x')], [starts-with(@id,'b')]",
  "Not supported: other axes, namespace prefixes, count()/sum()/string() style functions and unions.",
  "Paths in the result are absolute and carry an index when a name repeats, so they can be pasted back.",
] as const;
