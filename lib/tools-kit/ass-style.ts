/**
 * The styling half of ASS/SSA: script resolution, style table and placement.
 *
 * Cues come from the shared subtitle parser; this module answers "what font,
 * what colour, where on the frame", which is everything a renderer needs.
 */

export type AssColour = { r: number; g: number; b: number; a: number };

export type AssStyle = {
  name: string;
  fontName: string;
  fontSize: number;
  primary: AssColour;
  outlineColour: AssColour;
  backColour: AssColour;
  bold: boolean;
  italic: boolean;
  /** ASS alignment: 1–3 bottom, 4–6 middle, 7–9 top; 1/4/7 left, 2/5/8 centre, 3/6/9 right. */
  alignment: number;
  marginL: number;
  marginR: number;
  marginV: number;
  outline: number;
  shadow: number;
  borderStyle: number;
};

export type AssScript = {
  playResX: number;
  playResY: number;
  styles: Record<string, AssStyle>;
  styleOrder: string[];
};

/** `&HAABBGGRR` or `&HBBGGRR` (ASS stores colours back to front). */
export function parseAssColour(raw: string): AssColour {
  const match = /&?H?([0-9a-f]{1,8})/i.exec(raw.trim());
  if (!match) return { r: 255, g: 255, b: 255, a: 255 };
  const hex = match[1].padStart(8, "0");
  const alpha = parseInt(hex.slice(0, 2), 16);
  const blue = parseInt(hex.slice(2, 4), 16);
  const green = parseInt(hex.slice(4, 6), 16);
  const red = parseInt(hex.slice(6, 8), 16);
  return { r: red, g: green, b: blue, a: alpha };
}

/** ASS alpha is inverted: 00 is opaque, FF is invisible. */
export function assColourToCss(colour: AssColour): string {
  const alpha = 1 - colour.a / 255;
  return `rgba(${colour.r}, ${colour.g}, ${colour.b}, ${Number(alpha.toFixed(3))})`;
}

function splitFields(payload: string, count: number): string[] {
  const out: string[] = [];
  let cursor = 0;
  for (let index = 0; index < count - 1; index += 1) {
    const comma = payload.indexOf(",", cursor);
    if (comma < 0) break;
    out.push(payload.slice(cursor, comma));
    cursor = comma + 1;
  }
  out.push(payload.slice(cursor));
  return out;
}

const DEFAULT_STYLE: AssStyle = {
  name: "Default",
  fontName: "Arial",
  fontSize: 48,
  primary: { r: 255, g: 255, b: 255, a: 0 },
  outlineColour: { r: 0, g: 0, b: 0, a: 0 },
  backColour: { r: 0, g: 0, b: 0, a: 128 },
  bold: false,
  italic: false,
  alignment: 2,
  marginL: 10,
  marginR: 10,
  marginV: 10,
  outline: 2,
  shadow: 0,
  borderStyle: 1,
};

/** Read [Script Info] and the style table; falls back to broadcast-ish defaults. */
export function parseAssScript(source: string): AssScript {
  const normalized = source.replace(/\r\n?/g, "\n");
  const script: AssScript = { playResX: 384, playResY: 288, styles: {}, styleOrder: [] };

  const resX = /PlayResX:\s*(\d+)/i.exec(normalized);
  const resY = /PlayResY:\s*(\d+)/i.exec(normalized);
  if (resX) script.playResX = Number(resX[1]) || script.playResX;
  if (resY) script.playResY = Number(resY[1]) || script.playResY;

  const styleBlock = normalized.split(/\[V4\+?\s*Styles\]|\[V4 Styles\]/i)[1];
  if (styleBlock) {
    const section = styleBlock.split(/^\s*\[/m)[0];
    let fields = ["name", "fontname", "fontsize", "primarycolour", "secondarycolour", "outlinecolour", "backcolour", "bold", "italic", "underline", "strikeout", "scalex", "scaley", "spacing", "angle", "borderstyle", "outline", "shadow", "alignment", "marginl", "marginr", "marginv", "encoding"];
    for (const raw of section.split("\n")) {
      const line = raw.trim();
      if (/^Format:/i.test(line)) {
        fields = line.slice(line.indexOf(":") + 1).split(",").map((field) => field.trim().toLowerCase().replace(/\s+/g, ""));
        continue;
      }
      if (!/^Style:/i.test(line)) continue;
      const parts = splitFields(line.slice(line.indexOf(":") + 1).trimStart(), fields.length);
      const map: Record<string, string> = {};
      fields.forEach((field, index) => {
        map[field] = (parts[index] ?? "").trim();
      });
      const name = map.name || `Style${script.styleOrder.length + 1}`;
      const style: AssStyle = {
        ...DEFAULT_STYLE,
        name,
        fontName: map.fontname || DEFAULT_STYLE.fontName,
        fontSize: Number(map.fontsize) || DEFAULT_STYLE.fontSize,
        primary: parseAssColour(map.primarycolour || "&H00FFFFFF"),
        outlineColour: parseAssColour(map.outlinecolour || "&H00000000"),
        backColour: parseAssColour(map.backcolour || "&H80000000"),
        bold: map.bold === "-1" || map.bold === "1",
        italic: map.italic === "-1" || map.italic === "1",
        alignment: Number(map.alignment) || DEFAULT_STYLE.alignment,
        marginL: Number(map.marginl) || 0,
        marginR: Number(map.marginr) || 0,
        marginV: Number(map.marginv) || 0,
        outline: Number(map.outline) || 0,
        shadow: Number(map.shadow) || 0,
        borderStyle: Number(map.borderstyle) || 1,
      };
      script.styles[name] = style;
      script.styleOrder.push(name);
    }
  }

  if (!script.styleOrder.length) {
    script.styles[DEFAULT_STYLE.name] = DEFAULT_STYLE;
    script.styleOrder.push(DEFAULT_STYLE.name);
  }
  return script;
}

/** Drop `{\...}` override blocks; ASS uses \N and \n for hard and soft breaks. */
export function stripAssTags(text: string): string {
  return text
    .replace(/\{[^}]*\}/g, "")
    .replace(/\\N/gi, "\n")
    .replace(/\\n/g, "\n")
    .replace(/\\h/gi, " ")
    .trim();
}

export type AssLayout = {
  lines: string[];
  fontSize: number;
  x: number;
  y: number;
  align: "left" | "center" | "right";
  /** y is measured from the top of the text block. */
  color: string;
  outlineColor: string;
  outlineWidth: number;
  shadowOffset: number;
};

/** Place a cue on a canvas, scaling the script's coordinate space to the frame. */
export function layoutAssCue(
  text: string,
  style: AssStyle,
  script: AssScript,
  width: number,
  height: number,
  measure: (line: string, fontSize: number) => number,
): AssLayout {
  const scale = width / (script.playResX || width);
  const fontSize = Math.max(8, style.fontSize * scale);
  const lines = stripAssTags(text).split("\n").filter((line) => line.length > 0);
  const widest = lines.reduce((max, line) => Math.max(max, measure(line, fontSize)), 0);
  const lineHeight = fontSize * 1.18;
  const blockHeight = lines.length * lineHeight;
  const alignment = style.alignment;
  const horizontal = ((alignment - 1) % 3) + 1; // 1 left, 2 centre, 3 right
  const vertical = Math.ceil(alignment / 3); // 1 bottom, 2 middle, 3 top
  const marginL = style.marginL * scale;
  const marginR = style.marginR * scale;
  const marginV = style.marginV * scale;

  let x = width / 2;
  let align: AssLayout["align"] = "center";
  if (horizontal === 1) {
    x = marginL;
    align = "left";
  } else if (horizontal === 3) {
    x = width - marginR;
    align = "right";
  }

  let y = height - marginV - blockHeight;
  if (vertical === 3) y = marginV;
  else if (vertical === 2) y = (height - blockHeight) / 2;

  return {
    lines,
    fontSize,
    x,
    y,
    align,
    color: assColourToCss(style.primary),
    outlineColor: assColourToCss(style.outlineColour),
    outlineWidth: Math.max(0, style.outline * scale),
    shadowOffset: Math.max(0, style.shadow * scale),
  };
}

/** Style for a cue, honouring the cue's style name and falling back to the first style. */
export function styleForCue(script: AssScript, styleName?: string): AssStyle {
  if (styleName && script.styles[styleName]) return script.styles[styleName];
  if (styleName) {
    const lower = styleName.toLowerCase();
    for (const key of script.styleOrder) {
      if (key.toLowerCase() === lower) return script.styles[key];
    }
  }
  return script.styles[script.styleOrder[0]] ?? DEFAULT_STYLE;
}

/** Text width of the widest line, used by the report panel. */
export function widestLine(layout: AssLayout, measure: (line: string, fontSize: number) => number): number {
  return layout.lines.reduce((max, line) => Math.max(max, measure(line, layout.fontSize)), 0);
}
