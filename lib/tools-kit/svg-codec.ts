/**
 * A tolerant, dependency-free SVG tokenizer plus the three transforms the SVG
 * tools need: optimise, sprite, React component.
 *
 * 🔴 Why a hand-written tokenizer instead of DOMParser: `DOMParser` only exists
 * in a browser, so nothing could be unit-tested (vitest runs in a node
 * environment here, no jsdom). A small state machine over the source string is
 * testable and gives us byte-level control for the optimiser.
 *
 * 🔴 What `optimizeSvg` is NOT: it is not SVGO. It does not rewrite path data
 * (`M10 10` will not become relative), it does not touch `<style>` contents and
 * it keeps `<title>`/`<desc>` for accessibility. Every step it does perform is
 * recorded in `changes[]` so the saving is auditable.
 */

import { fail, ok, type ToolOutcome } from "./types";

export interface SvgAttr {
  name: string;
  /** Decoded value. */
  value: string;
  /** Original quote character, so we can re-emit exactly. */
  quote: '"' | "'" | "";
}

export type SvgToken =
  | { type: "open"; name: string; attrs: SvgAttr[]; selfClosing: boolean; raw: string }
  | { type: "close"; name: string; raw: string }
  | { type: "text"; value: string; raw: string }
  | { type: "comment"; raw: string }
  | { type: "cdata"; raw: string }
  | { type: "decl"; raw: string }
  | { type: "doctype"; raw: string };

function decodeEntities(value: string): string {
  return value
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&amp;/g, "&");
}

function encodeAttr(value: string, quote: '"' | "'" | ""): string {
  const escaped = value.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
  if (quote === "'") return `'${escaped.replace(/'/g, "&apos;")}'`;
  return `"${escaped.replace(/"/g, "&quot;")}"`;
}

/** Split an attribute blob into name/value pairs. */
function parseAttrs(blob: string): SvgAttr[] {
  const attrs: SvgAttr[] = [];
  let i = 0;
  while (i < blob.length) {
    while (i < blob.length && /\s/.test(blob[i])) i += 1;
    if (i >= blob.length) break;
    let end = i;
    while (end < blob.length && !/[\s=/>]/.test(blob[end])) end += 1;
    const name = blob.slice(i, end);
    i = end;
    while (i < blob.length && /\s/.test(blob[i])) i += 1;
    if (blob[i] !== "=") {
      if (name) attrs.push({ name, value: "", quote: "" });
      continue;
    }
    i += 1;
    while (i < blob.length && /\s/.test(blob[i])) i += 1;
    const opener = blob[i];
    if (opener === '"' || opener === "'") {
      const close = blob.indexOf(opener, i + 1);
      const value = close < 0 ? blob.slice(i + 1) : blob.slice(i + 1, close);
      attrs.push({ name, value: decodeEntities(value), quote: opener });
      i = close < 0 ? blob.length : close + 1;
    } else {
      let stop = i;
      while (stop < blob.length && !/[\s/>]/.test(blob[stop])) stop += 1;
      attrs.push({ name, value: decodeEntities(blob.slice(i, stop)), quote: "" });
      i = stop;
    }
  }
  return attrs;
}

/** Tokenize SVG source. Throws an Error with a position on malformed markup. */
export function tokenizeSvg(source: string): SvgToken[] {
  const tokens: SvgToken[] = [];
  let i = 0;

  while (i < source.length) {
    const lt = source.indexOf("<", i);
    if (lt < 0) {
      const raw = source.slice(i);
      if (raw) tokens.push({ type: "text", value: decodeEntities(raw), raw });
      break;
    }
    if (lt > i) {
      const raw = source.slice(i, lt);
      tokens.push({ type: "text", value: decodeEntities(raw), raw });
    }

    if (source.startsWith("<!--", lt)) {
      const end = source.indexOf("-->", lt + 4);
      if (end < 0) throw new Error(`Unterminated comment at offset ${lt}.`);
      tokens.push({ type: "comment", raw: source.slice(lt, end + 3) });
      i = end + 3;
      continue;
    }
    if (source.startsWith("<![CDATA[", lt)) {
      const end = source.indexOf("]]>", lt + 9);
      if (end < 0) throw new Error(`Unterminated CDATA section at offset ${lt}.`);
      tokens.push({ type: "cdata", raw: source.slice(lt, end + 3) });
      i = end + 3;
      continue;
    }
    if (source.startsWith("<?", lt)) {
      const end = source.indexOf("?>", lt + 2);
      if (end < 0) throw new Error(`Unterminated processing instruction at offset ${lt}.`);
      tokens.push({ type: "decl", raw: source.slice(lt, end + 2) });
      i = end + 2;
      continue;
    }
    if (source.startsWith("<!", lt)) {
      const end = source.indexOf(">", lt + 2);
      if (end < 0) throw new Error(`Unterminated declaration at offset ${lt}.`);
      tokens.push({ type: "doctype", raw: source.slice(lt, end + 1) });
      i = end + 1;
      continue;
    }

    const gt = source.indexOf(">", lt);
    if (gt < 0) throw new Error(`Unterminated tag at offset ${lt}.`);
    const inner = source.slice(lt + 1, gt).trim();

    if (inner.startsWith("/")) {
      tokens.push({ type: "close", name: inner.slice(1).trim(), raw: source.slice(lt, gt + 1) });
      i = gt + 1;
      continue;
    }

    const selfClosing = inner.endsWith("/");
    const body = selfClosing ? inner.slice(0, -1) : inner;
    const spaceAt = body.search(/[\s/]/);
    const name = spaceAt < 0 ? body : body.slice(0, spaceAt);
    const attrBlob = spaceAt < 0 ? "" : body.slice(spaceAt);
    if (!name) throw new Error(`Empty tag name at offset ${lt}.`);

    tokens.push({
      type: "open",
      name,
      attrs: parseAttrs(attrBlob),
      selfClosing,
      raw: source.slice(lt, gt + 1),
    });
    i = gt + 1;
  }

  return tokens;
}

function serializeAttr(attr: SvgAttr): string {
  if (attr.quote === "" && attr.value === "") return attr.value === "" ? attr.name : `${attr.name}="${attr.value}"`;
  return `${attr.name}=${encodeAttr(attr.value, attr.quote || '"')}`;
}

function serializeOpen(token: Extract<SvgToken, { type: "open" }>): string {
  const attrs = token.attrs.map(serializeAttr).join(" ");
  return `<${token.name}${attrs ? ` ${attrs}` : ""}${token.selfClosing ? "/>" : ">"}`;
}

// ---------------------------------------------------------------------------
// Optimise
// ---------------------------------------------------------------------------

export interface OptimizeOptions {
  removeComments?: boolean;
  removeXmlDecl?: boolean;
  removeMetadata?: boolean;
  /** Round purely numeric attribute values to N decimals; 0 disables. */
  roundDigits?: number;
  removeEmptyAttrs?: boolean;
  collapseWhitespace?: boolean;
  removeDefaultXmlns?: boolean;
}

export interface OptimizeResult {
  svg: string;
  before: number;
  after: number;
  changes: string[];
}

const SIZE_ATTRS = new Set([
  "x",
  "y",
  "x1",
  "y1",
  "x2",
  "y2",
  "width",
  "height",
  "cx",
  "cy",
  "r",
  "rx",
  "ry",
  "stroke-width",
  "font-size",
  "opacity",
  "fill-opacity",
  "stroke-opacity",
  "stop-opacity",
  "offset",
  "dx",
  "dy",
]);

/** Optimise an SVG string. Never rewrites path data; never touches `<style>`. */
export function optimizeSvg(source: string, options: OptimizeOptions = {}): ToolOutcome<OptimizeResult> {
  const src = (source || "").trim();
  if (!src) return fail("Paste an SVG first.");

  let tokens: SvgToken[];
  try {
    tokens = tokenizeSvg(src);
  } catch (error) {
    return fail(error instanceof Error ? error.message : "This SVG could not be parsed.");
  }

  if (!tokens.some((token) => token.type === "open" && token.name === "svg")) {
    return fail("No <svg> element was found — paste the whole SVG file, not just its paths.");
  }

  const changes: string[] = [];
  const out: string[] = [];
  let skipDepth = 0;
  let inStyle = false;
  let bytesSaved = 0;

  for (const token of tokens) {
    if (skipDepth > 0) {
      if (token.type === "open" && !token.selfClosing) skipDepth += 1;
      if (token.type === "close") skipDepth -= 1;
      continue;
    }

    if (token.type === "close" && token.name === "style") inStyle = false;

    if (token.type === "comment") {
      if (options.removeComments) {
        bytesSaved += token.raw.length;
        continue;
      }
      out.push(token.raw);
      continue;
    }

    if (token.type === "decl") {
      if (options.removeXmlDecl) {
        bytesSaved += token.raw.length;
        continue;
      }
      out.push(token.raw);
      continue;
    }

    if (token.type === "doctype") {
      if (options.removeXmlDecl) {
        bytesSaved += token.raw.length;
        continue;
      }
      out.push(token.raw);
      continue;
    }

    if (token.type === "cdata") {
      out.push(token.raw);
      continue;
    }

    if (token.type === "text") {
      if (inStyle) {
        out.push(token.raw);
      } else if (options.collapseWhitespace) {
        const collapsed = token.value.replace(/\s+/g, " ");
        if (collapsed.trim() === "") continue;
        out.push(collapsed);
      } else {
        out.push(token.raw);
      }
      continue;
    }

    if (token.type === "close") {
      out.push(`</${token.name}>`);
      continue;
    }

    // open tag
    if (token.name === "metadata" && options.removeMetadata) {
      bytesSaved += token.raw.length;
      if (!token.selfClosing) skipDepth = 1;
      continue;
    }
    if (token.name === "style") inStyle = true;

    const attrs: SvgAttr[] = [];
    for (const attr of token.attrs) {
      if (options.removeDefaultXmlns && attr.name === "xmlns" && attr.value === "http://www.w3.org/2000/svg") {
        bytesSaved += attr.name.length + attr.value.length + 4;
        continue;
      }
      if (options.removeEmptyAttrs && attr.value.trim() === "") {
        bytesSaved += attr.name.length + 3;
        continue;
      }
      if (options.roundDigits && SIZE_ATTRS.has(attr.name) && /^-?\d*\.?\d+$/.test(attr.value)) {
        const rounded = Number(Number(attr.value).toFixed(options.roundDigits));
        if (String(rounded) !== attr.value) {
          bytesSaved += attr.value.length - String(rounded).length;
          attrs.push({ ...attr, value: String(rounded) });
          continue;
        }
      }
      attrs.push(attr);
    }

    out.push(serializeOpen({ ...token, attrs }));
  }

  const svg = out.join("").trim();
  if (options.roundDigits) {
    changes.push(`rounded numeric geometry attributes to ${options.roundDigits} decimal place(s)`);
  }
  if (options.removeComments) changes.push("removed comments");
  if (options.removeXmlDecl) changes.push("removed the XML declaration and DOCTYPE");
  if (options.removeMetadata) changes.push("removed <metadata> blocks");
  if (options.removeEmptyAttrs) changes.push("removed attributes with an empty value");
  if (options.collapseWhitespace) changes.push("collapsed insignificant whitespace");
  if (options.removeDefaultXmlns) changes.push("removed the default xmlns (only valid for inline SVG)");
  if (changes.length === 0) {
    // Never claim "byte-identical" without actually comparing: the tokenizer
    // normalises self-closing slashes and attribute spacing on the way out, so
    // a no-option run can still differ from the input.
    changes.push(
      svg === src
        ? "no options were enabled and the re-serialised markup matched the input byte for byte"
        : "no options were enabled, but the markup was re-serialised (self-closing slashes and whitespace normalised)"
    );
  }
  if (bytesSaved < 0) bytesSaved = 0;

  return ok({ svg, before: src.length, after: svg.length, changes });
}

// ---------------------------------------------------------------------------
// Sprite
// ---------------------------------------------------------------------------

export interface SpriteFile {
  name: string;
  src: string;
}

export interface SpriteResult {
  sprite: string;
  symbols: { id: string; name: string; viewBox: string; useSnippet: string }[];
  warnings: string[];
}

function slugifyId(name: string): string {
  return (
    name
      .replace(/\.[^.]+$/, "")
      .replace(/[^A-Za-z0-9_-]+/g, "-")
      .replace(/^-+|-+$/g, "")
      .toLowerCase() || "icon"
  );
}

/** Pull viewBox (or derive it from width/height) and the inner markup. */
function extractSymbolSource(src: string): { viewBox: string; inner: string } | null {
  let tokens: SvgToken[];
  try {
    tokens = tokenizeSvg(src);
  } catch {
    return null;
  }

  const openIndex = tokens.findIndex((token) => token.type === "open" && token.name === "svg");
  if (openIndex < 0) return null;
  const open = tokens[openIndex] as Extract<SvgToken, { type: "open" }>;

  const attr = (nameValue: string) => open.attrs.find((entry) => entry.name === nameValue)?.value;
  let viewBox = attr("viewBox") ?? "";
  if (!viewBox) {
    const width = attr("width");
    const height = attr("height");
    if (width && height && /^[\d.]+$/.test(width) && /^[\d.]+$/.test(height)) {
      viewBox = `0 0 ${width} ${height}`;
    }
  }
  if (!viewBox) return null;

  // Inner markup = everything between the opening <svg> and its closing </svg>.
  let depth = 0;
  const inner: string[] = [];
  for (let i = openIndex; i < tokens.length; i += 1) {
    const token = tokens[i];
    if (i === openIndex) {
      depth = 1;
      continue;
    }
    if (token.type === "open") {
      depth += 1;
      inner.push(token.raw);
      if (token.selfClosing) depth -= 1;
      continue;
    }
    if (token.type === "close") {
      depth -= 1;
      if (depth === 0) break;
      inner.push(token.raw);
      continue;
    }
    inner.push(token.raw);
  }

  return { viewBox, inner: inner.join("").trim() };
}

/** Combine SVG files into one sprite of `<symbol>` elements. */
export function svgToSprite(files: SpriteFile[], options: { prefix?: string } = {}): ToolOutcome<SpriteResult> {
  if (files.length === 0) return fail("Add at least one SVG file.");
  if (files.length > 50) return fail("A sprite is limited to 50 icons here.");

  const warnings: string[] = [];
  const built: { id: string; name: string; viewBox: string; inner: string }[] = [];
  const seen = new Set<string>();
  const prefix = options.prefix ? `${slugifyId(options.prefix)}-` : "";

  for (const file of files) {
    let id = `${prefix}${slugifyId(file.name)}`;
    if (seen.has(id)) {
      warnings.push(
        `"${file.name}" produced the id "${id}", which is already used — renamed to avoid a collision.`
      );
      let suffix = 2;
      while (seen.has(`${id}-${suffix}`)) suffix += 1;
      id = `${id}-${suffix}`;
    }

    const extracted = extractSymbolSource(file.src);
    if (!extracted) {
      warnings.push(`"${file.name}" was skipped: no <svg> element with a viewBox (or width/height) was found.`);
      continue;
    }
    if (/<image\b|xlink:href="http|href="http/.test(extracted.inner)) {
      warnings.push(
        `"${file.name}" references an external image or URL — a sprite is inline, so inline that asset first.`
      );
    }
    if (/<script\b/i.test(extracted.inner)) {
      warnings.push(`"${file.name}" contains a <script> tag, which is not valid inside a <symbol> and was kept as-is.`);
    }

    seen.add(id);
    built.push({ id, name: file.name, viewBox: extracted.viewBox, inner: extracted.inner });
  }

  if (built.length === 0) {
    return fail("None of the files could be used — every one of them was missing an <svg> element or a viewBox.");
  }

  const body = built
    .map((entry) => `<symbol id="${entry.id}" viewBox="${entry.viewBox}">${entry.inner}</symbol>`)
    .join("");

  const sprite = `<svg xmlns="http://www.w3.org/2000/svg" style="display:none" aria-hidden="true">${body}</svg>`;

  return ok({
    sprite,
    symbols: built.map((entry) => ({
      id: entry.id,
      name: entry.name,
      viewBox: entry.viewBox,
      useSnippet: `<svg><use href="#${entry.id}"></use></svg>`,
    })),
    warnings,
  });
}

// ---------------------------------------------------------------------------
// React component
// ---------------------------------------------------------------------------

export interface ReactComponentOptions {
  name?: string;
  typescript?: boolean;
  memo?: boolean;
}

const ATTR_MAP: Record<string, string> = {
  class: "className",
  for: "htmlFor",
  "xlink:href": "xlinkHref",
  "xmlns:xlink": "xmlnsXlink",
  "xml:space": "xmlSpace",
  "xml:lang": "xmlLang",
  tabindex: "tabIndex",
  viewbox: "viewBox",
  preserveaspectratio: "preserveAspectRatio",
  gradientunits: "gradientUnits",
  gradienttransform: "gradientTransform",
  patternunits: "patternUnits",
  patterntransform: "patternTransform",
  clippathunits: "clipPathUnits",
  maskunits: "maskUnits",
  maskcontentunits: "maskContentUnits",
  filterunits: "filterUnits",
  refx: "refX",
  refy: "refY",
  markerwidth: "markerWidth",
  markerheight: "markerHeight",
  markerunits: "markerUnits",
  startoffset: "startOffset",
  textanchor: "textAnchor",
  dominantbaseline: "dominantBaseline",
  strokedasharray: "strokeDasharray",
  strokedashoffset: "strokeDashoffset",
  strokelinecap: "strokeLinecap",
  strokelinejoin: "strokeLinejoin",
  strokemiterlimit: "strokeMiterlimit",
  strokewidth: "strokeWidth",
  strokeopacity: "strokeOpacity",
  fillopacity: "fillOpacity",
  fillrule: "fillRule",
  clippath: "clipPath",
  cliprule: "clipRule",
  fontfamily: "fontFamily",
  fontsize: "fontSize",
  fontweight: "fontWeight",
  fontstyle: "fontStyle",
  letterspacing: "letterSpacing",
  textdecoration: "textDecoration",
  stopcolor: "stopColor",
  stopopacity: "stopOpacity",
  floodcolor: "floodColor",
  floodopacity: "floodOpacity",
  colorinterpolationfilters: "colorInterpolationFilters",
  vectorEffect: "vectorEffect",
  "vector-effect": "vectorEffect",
};

/** camelCase for kebab names; the explicit table wins where it differs. */
function reactAttrName(name: string): string {
  const lower = name.toLowerCase();
  if (ATTR_MAP[lower]) return ATTR_MAP[lower];
  if (ATTR_MAP[name]) return ATTR_MAP[name];
  if (!name.includes("-")) return name;
  return name.replace(/-([a-z])/g, (_, char: string) => char.toUpperCase());
}

function quoteJsxValue(value: string): string {
  if (value.includes('"')) return `{"${value.replace(/"/g, '\\"')}"}`;
  return `"${value}"`;
}

/** Parse `fill:red;stroke-width:2` into a JSX object literal. */
function styleToObject(style: string): string {
  const entries = style
    .split(";")
    .map((part) => part.trim())
    .filter(Boolean)
    .map((part) => {
      const colon = part.indexOf(":");
      if (colon < 0) return null;
      const key = part.slice(0, colon).trim();
      const value = part.slice(colon + 1).trim();
      if (!key) return null;
      return `${reactAttrName(key)}: ${quoteJsxValue(value)}`;
    })
    .filter(Boolean);
  if (entries.length === 0) return "";
  return `{{ ${entries.join(", ")} }}`;
}

/** Turn an SVG file into a React component. */
export function svgToReactComponent(
  source: string,
  options: ReactComponentOptions = {}
): ToolOutcome<{ code: string; warnings: string[] }> {
  const src = (source || "").trim();
  if (!src) return fail("Paste an SVG first.");

  const rawName = (options.name || "SvgIcon").trim();
  const name = /^[A-Za-z_$][\w$]*$/.test(rawName) ? rawName : "SvgIcon";
  const typescript = options.typescript !== false;
  const warnings: string[] = [];

  let tokens: SvgToken[];
  try {
    tokens = tokenizeSvg(src);
  } catch (error) {
    return fail(error instanceof Error ? error.message : "This SVG could not be parsed.");
  }
  if (!tokens.some((token) => token.type === "open" && token.name === "svg")) {
    return fail("No <svg> element was found — paste the whole SVG file.");
  }

  const lines: string[] = [];
  const indentFor = (depth: number) => "  ".repeat(depth + 2);
  let depth = 0;
  let skipDepth = 0;

  for (const token of tokens) {
    if (skipDepth > 0) {
      if (token.type === "open" && !token.selfClosing) skipDepth += 1;
      if (token.type === "close") skipDepth -= 1;
      continue;
    }

    if (token.type === "open" && token.name === "script") {
      warnings.push("A <script> element was removed — components must not execute SVG scripts.");
      if (!token.selfClosing) skipDepth = 1;
      continue;
    }

    if (token.type === "comment" || token.type === "decl" || token.type === "doctype" || token.type === "cdata") {
      continue;
    }

    if (token.type === "text") {
      const text = token.value.replace(/\s+/g, " ");
      if (text.trim()) lines.push(`${indentFor(depth)}{${JSON.stringify(text)}}`);
      continue;
    }

    if (token.type === "close") {
      depth = Math.max(0, depth - 1);
      lines.push(`${indentFor(depth)}</${token.name}>`);
      continue;
    }

    const parts: string[] = [];
    for (const attr of token.attrs) {
      if (/^on/i.test(attr.name)) {
        warnings.push(`Event attribute "${attr.name}" was removed.`);
        continue;
      }
      if (attr.name === "xmlns" || attr.name === "xmlns:xlink") continue;
      if (attr.name === "style") {
        const object = styleToObject(attr.value);
        if (object) parts.push(`style=${object}`);
        continue;
      }
      parts.push(`${reactAttrName(attr.name)}=${quoteJsxValue(attr.value)}`);
    }

    // The root <svg> gets the props spread so callers can set className/size.
    if (depth === 0) parts.push("{...props}");

    const head = `<${token.name}${parts.length ? ` ${parts.join(" ")}` : ""}`;
    lines.push(`${indentFor(depth)}${head}${token.selfClosing ? " />" : ">"}`);
    if (!token.selfClosing) depth += 1;
  }

  const body = lines.join("\n");
  const signature = typescript ? "props: SVGProps<SVGSVGElement>" : "props";
  const imports = [
    options.memo ? "import { memo } from \"react\";" : null,
    typescript ? "import type { SVGProps } from \"react\";" : null,
  ]
    .filter(Boolean)
    .join("\n");

  const declaration = options.memo
    ? `const ${name}Base = (${signature}) => {\n  return (\n${body}\n  );\n};\n\nexport default memo(${name}Base);`
    : `export default function ${name}(${signature}) {\n  return (\n${body}\n  );\n}`;

  const code = `${imports ? `${imports}\n\n` : ""}${declaration}\n`;
  return ok({ code, warnings: [...new Set(warnings)] });
}
