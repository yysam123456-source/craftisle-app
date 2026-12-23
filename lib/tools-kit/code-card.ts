/**
 * Turn a snippet into a presentable PNG: a rounded card, three window dots,
 * line numbers and just enough colouring to read the code (keywords, strings,
 * comments, numbers). Layout maths is pure so it can be unit-tested.
 */

export type TokenKind = "plain" | "keyword" | "string" | "comment" | "number" | "punct";

export type Token = { text: string; kind: TokenKind };

export type Language = "ts" | "js" | "json" | "python" | "bash" | "sql" | "css" | "text";

const KEYWORDS: Record<Language, string[]> = {
  ts: ["const", "let", "var", "function", "return", "if", "else", "for", "while", "import", "from", "export", "default", "class", "extends", "new", "await", "async", "interface", "type", "as", "try", "catch", "throw", "null", "undefined", "true", "false", "typeof", "of", "in"],
  js: ["const", "let", "var", "function", "return", "if", "else", "for", "while", "import", "from", "export", "default", "class", "extends", "new", "await", "async", "try", "catch", "throw", "null", "undefined", "true", "false", "typeof", "of", "in"],
  json: ["true", "false", "null"],
  python: ["def", "class", "return", "if", "elif", "else", "for", "while", "import", "from", "as", "with", "try", "except", "finally", "raise", "yield", "lambda", "None", "True", "False", "and", "or", "not", "in", "is", "pass", "async", "await"],
  bash: ["if", "then", "else", "elif", "fi", "for", "while", "do", "done", "case", "esac", "function", "export", "local", "return", "echo", "cd", "sudo", "npm", "pnpm", "yarn", "git", "docker", "curl"],
  sql: ["select", "from", "where", "join", "left", "right", "inner", "outer", "on", "group", "by", "order", "having", "limit", "offset", "insert", "into", "values", "update", "set", "delete", "create", "table", "index", "as", "and", "or", "not", "null", "distinct"],
  css: ["important", "media", "supports", "from", "to", "and"],
  text: [],
};

const COMMENT_STARTS: Record<Language, string[]> = {
  ts: ["//", "/*", "*"], js: ["//", "/*", "*"], json: ["//"], python: ["#"],
  bash: ["#"], sql: ["--"], css: ["/*", "*"], text: [],
};

/** Colour a single line. Not a parser — good enough for a screenshot. */
export function highlightLine(line: string, language: Language): Token[] {
  const keywords = new Set(KEYWORDS[language] ?? []);
  const commentStarts = COMMENT_STARTS[language] ?? [];
  const tokens: Token[] = [];
  let index = 0;
  let plain = "";

  const flush = () => {
    if (plain) {
      tokens.push({ text: plain, kind: "plain" });
      plain = "";
    }
  };

  const startsWithAny = (starts: string[]): string | null => {
    for (const start of starts) if (line.startsWith(start, index)) return start;
    return null;
  };

  while (index < line.length) {
    const char = line[index];

    if (commentStarts.length) {
      const start = startsWithAny(commentStarts);
      if (start) {
        flush();
        tokens.push({ text: line.slice(index), kind: "comment" });
        return tokens;
      }
    }

    if (char === '"' || char === "'" || char === "`") {
      const quote = char;
      let end = index + 1;
      while (end < line.length && line[end] !== quote) {
        if (line[end] === "\\") end += 1;
        end += 1;
      }
      flush();
      tokens.push({ text: line.slice(index, Math.min(end + 1, line.length)), kind: "string" });
      index = end + 1;
      continue;
    }

    if (/[0-9]/.test(char) && !/[A-Za-z_$]/.test(line[index - 1] ?? "")) {
      let end = index;
      while (end < line.length && /[0-9a-fA-FxX._]/.test(line[end])) end += 1;
      flush();
      tokens.push({ text: line.slice(index, end), kind: "number" });
      index = end;
      continue;
    }

    if (/[A-Za-z_$]/.test(char)) {
      let end = index;
      while (end < line.length && /[A-Za-z0-9_$]/.test(line[end])) end += 1;
      const word = line.slice(index, end);
      const isKeyword = keywords.has(language === "sql" ? word.toLowerCase() : word);
      if (isKeyword) {
        flush();
        tokens.push({ text: word, kind: "keyword" });
      } else {
        plain += word;
      }
      index = end;
      continue;
    }

    if (/[{}()[\].,;:=+\-*/<>!&|?]/.test(char)) {
      flush();
      tokens.push({ text: char, kind: "punct" });
      index += 1;
      continue;
    }

    plain += char;
    index += 1;
  }

  flush();
  return tokens;
}

export type CodeCardOptions = {
  fontSize: number;
  lineHeight: number;
  padding: number;
  gutter: number;
  lineNumbers: boolean;
  theme: "dark" | "light";
  title: string;
};

export const DEFAULT_CARD: CodeCardOptions = {
  fontSize: 16,
  lineHeight: 24,
  padding: 28,
  gutter: 44,
  lineNumbers: true,
  theme: "dark",
  title: "",
};

export const THEMES = {
  dark: {
    background: "#0f172a",
    card: "#111c33",
    border: "#1f2f4d",
    gutter: "#64748b",
    text: "#e2e8f0",
    keyword: "#c084fc",
    string: "#86efac",
    comment: "#64748b",
    number: "#fbbf24",
    punct: "#94a3b8",
    dots: ["#f87171", "#fbbf24", "#34d399"],
    title: "#94a3b8",
  },
  light: {
    background: "#eef2f7",
    card: "#ffffff",
    border: "#d8dee9",
    gutter: "#94a3b8",
    text: "#1f2937",
    keyword: "#7c3aed",
    string: "#15803d",
    comment: "#94a3b8",
    number: "#b45309",
    punct: "#6b7280",
    dots: ["#f87171", "#fbbf24", "#34d399"],
    title: "#6b7280",
  },
} as const;

export type CodeLayout = {
  width: number;
  height: number;
  lines: string[];
  headerHeight: number;
  bodyTop: number;
  textLeft: number;
  monospace: number;
};

/**
 * Compute the card size for the given text. `measure` returns the width of a
 * string in the chosen font, so the caller owns the font loading.
 */
export function layoutCard(
  text: string,
  options: CodeCardOptions,
  measure: (value: string, fontSize: number) => number
): CodeLayout {
  const lines = (text || "").replace(/\r\n?/g, "\n").replace(/\t/g, "  ").split("\n");
  const monospace = measure("M", options.fontSize);
  const widest = lines.reduce((max, line) => Math.max(max, measure(line, options.fontSize)), 0);
  const numberWidth = options.lineNumbers ? measure(String(lines.length), options.fontSize) : 0;
  const gutter = options.lineNumbers ? Math.max(options.gutter, numberWidth + 22) : 0;
  const headerHeight = options.title ? 44 : 34;
  const width = Math.ceil(options.padding * 2 + gutter + widest + 8);
  const height = Math.ceil(options.padding * 2 + headerHeight + lines.length * options.lineHeight);
  return {
    width,
    height,
    lines,
    headerHeight,
    bodyTop: options.padding + headerHeight,
    textLeft: options.padding + gutter,
    monospace,
  };
}

/** Draw the card into a 2D context; returns the logical size used. */
export function drawCard(
  ctx: CanvasRenderingContext2D,
  text: string,
  options: CodeCardOptions,
  measure: (value: string, fontSize: number) => number
): CodeLayout {
  const theme = THEMES[options.theme];
  const layout = layoutCard(text, options, measure);

  ctx.fillStyle = theme.background;
  ctx.fillRect(0, 0, layout.width, layout.height);

  const radius = 18;
  ctx.fillStyle = theme.card;
  ctx.strokeStyle = theme.border;
  ctx.lineWidth = 2;
  roundRect(ctx, 1, 1, layout.width - 2, layout.height - 2, radius);
  ctx.fill();
  ctx.stroke();

  const dotY = options.padding + 10;
  theme.dots.forEach((colour, index) => {
    ctx.fillStyle = colour;
    ctx.beginPath();
    ctx.arc(options.padding + 12 + index * 20, dotY, 6, 0, Math.PI * 2);
    ctx.fill();
  });

  ctx.font = `${options.fontSize}px ui-monospace, SFMono-Regular, Menlo, monospace`;
  if (options.title) {
    ctx.fillStyle = theme.title;
    ctx.textAlign = "right";
    ctx.textBaseline = "middle";
    ctx.fillText(options.title, layout.width - options.padding, dotY);
    ctx.textAlign = "left";
  }

  layout.lines.forEach((line, row) => {
    const y = layout.bodyTop + row * options.lineHeight + options.lineHeight / 2 + 6;
    if (options.lineNumbers) {
      ctx.fillStyle = theme.gutter;
      ctx.textAlign = "right";
      ctx.fillText(String(row + 1), options.padding + layout.textLeft - options.padding - 10, y);
      ctx.textAlign = "left";
    }
    let x = layout.textLeft;
    for (const token of highlightLine(line, languageOf(options))) {
      ctx.fillStyle =
        token.kind === "keyword" ? theme.keyword
          : token.kind === "string" ? theme.string
          : token.kind === "comment" ? theme.comment
          : token.kind === "number" ? theme.number
          : token.kind === "punct" ? theme.punct
          : theme.text;
      ctx.fillText(token.text, x, y);
      x += ctx.measureText(token.text).width;
    }
  });

  return layout;
}

/** The title carries the language (`app.ts`), which is where we read it from. */
function languageOf(options: CodeCardOptions): Language {
  const match = /\.(ts|tsx|js|jsx|json|py|sh|bash|sql|css|html)$/i.exec(options.title);
  if (!match) return "text";
  const ext = match[1].toLowerCase();
  if (ext === "ts" || ext === "tsx") return "ts";
  if (ext === "js" || ext === "jsx") return "js";
  if (ext === "json") return "json";
  if (ext === "py") return "python";
  if (ext === "sh" || ext === "bash") return "bash";
  if (ext === "sql") return "sql";
  if (ext === "css" || ext === "html") return "css";
  return "text";
}

function roundRect(ctx: CanvasRenderingContext2D, x: number, y: number, width: number, height: number, radius: number): void {
  const r = Math.min(radius, width / 2, height / 2);
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + width - r, y);
  ctx.quadraticCurveTo(x + width, y, x + width, y + r);
  ctx.lineTo(x + width, y + height - r);
  ctx.quadraticCurveTo(x + width, y + height, x + width - r, y + height);
  ctx.lineTo(x + r, y + height);
  ctx.quadraticCurveTo(x, y + height, x, y + height - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
}
