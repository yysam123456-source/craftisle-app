/**
 * R8 / ProGuard mapping files: turn an obfuscated stack trace back into the
 * original class, method and line. Pure text in, text out — the mapping never
 * leaves the page, which matters because it is essentially the source layout.
 */

export type MappingMember = {
  /** Original declaration, e.g. `void load(java.lang.String)`. */
  original: string;
  /** Name after obfuscation. */
  obfuscated: string;
  /** Original method name without the return type or arguments. */
  originalName: string;
  /** Obfuscated line range → original line range, when the mapping has it. */
  lines: { start: number; end: number; originalStart: number; originalEnd: number }[];
};

export type MappingClass = {
  original: string;
  obfuscated: string;
  sourceFile: string;
  members: MappingMember[];
};

export type Mapping = {
  classes: Map<string, MappingClass>;
  classCount: number;
  memberCount: number;
  lineCount: number;
};

/** Split `void load(java.lang.String, int)` into its name. */
function methodName(signature: string): string {
  const withoutReturn = signature.replace(/^.*?\s(?=[\w$.<>]+\(|[\w$.<>]+$)/, "");
  const parenthesis = withoutReturn.indexOf("(");
  const base = parenthesis === -1 ? withoutReturn : withoutReturn.slice(0, parenthesis);
  const dot = base.lastIndexOf(".");
  return dot === -1 ? base : base.slice(dot + 1);
}

/** Parse a mapping.txt. Unknown or comment lines are skipped, not fatal. */
export function parseMapping(text: string): Mapping {
  const classes = new Map<string, MappingClass>();
  let current: MappingClass | null = null;
  let memberCount = 0;
  let lineCount = 0;

  for (const raw of text.split(/\r?\n/)) {
    const line = raw.trimEnd();
    const trimmed = line.trim();
    if (!trimmed) continue;
    if (trimmed.startsWith("#") && !/^#\s*\{/.test(trimmed)) continue;

    const classMatch = /^(\S.*?) -> (\S+):$/.exec(line.trim());
    if (classMatch && !line.startsWith(" ")) {
      const entry: MappingClass = { original: classMatch[1].trim(), obfuscated: classMatch[2], sourceFile: "", members: [] };
      classes.set(entry.obfuscated, entry);
      current = entry;
      continue;
    }
    if (!current) continue;

    const sourceFile = /^#\s*\{([^}]+)\}/.exec(trimmed);
    if (sourceFile) {
      const fileName = /"fileName"\s*:\s*"([^"]+)"/.exec(sourceFile[1]);
      current.sourceFile = fileName ? fileName[1] : sourceFile[1];
      continue;
    }

    const method = /^\s+(?:(\d+):(\d+):)?(\S[^:]*?)\s*->\s*(\S+)$/.exec(line);
    if (!method) {
      const withLines = /^\s+(\d+):(\d+):(.*?)->\s*(\S+)$/.exec(line);
      if (!withLines) continue;
      const signature = withLines[3].trim();
      const trailing = /^(.*?):(\d+):(\d+)$/.exec(signature);
      const member: MappingMember = {
        original: trailing ? trailing[1] : signature,
        obfuscated: withLines[4],
        originalName: methodName(trailing ? trailing[1] : signature),
        lines: trailing
          ? [{ start: Number(withLines[1]), end: Number(withLines[2]), originalStart: Number(trailing[2]), originalEnd: Number(trailing[3]) }]
          : [],
      };
      current.members.push(member);
      memberCount += 1;
      lineCount += member.lines.length;
      continue;
    }

    const signature = method[3].trim();
    const trailing = /^(.*?):(\d+):(\d+)$/.exec(signature);
    const member: MappingMember = {
      original: trailing ? trailing[1] : signature,
      obfuscated: method[4],
      originalName: methodName(trailing ? trailing[1] : signature),
      lines: trailing
        ? [{ start: Number(method[1]), end: Number(method[2]), originalStart: Number(trailing[2]), originalEnd: Number(trailing[3]) }]
        : [],
    };
    const existing = current.members.find((entry) => entry.obfuscated === member.obfuscated && entry.original === member.original);
    if (existing) {
      existing.lines.push(...member.lines);
    } else {
      current.members.push(member);
      memberCount += 1;
    }
    lineCount += member.lines.length;
  }

  return { classes, classCount: classes.size, memberCount, lineCount };
}

export type RetracedFrame = {
  raw: string;
  text: string;
  mapped: boolean;
  lineNote: string;
};

export type RetraceResult = {
  frames: RetracedFrame[];
  mapped: number;
  total: number;
};

function mapLine(member: MappingMember, line: number): number | null {
  for (const range of member.lines) {
    if (line >= range.start && line <= range.end) {
      const span = range.end - range.start;
      const originalSpan = range.originalEnd - range.originalStart;
      if (span <= 0) return range.originalStart;
      const offset = Math.round(((line - range.start) / span) * originalSpan);
      return range.originalStart + offset;
    }
  }
  return null;
}

/** Rewrite the `at ...` frames of a stack trace using the mapping. */
export function retrace(trace: string, mapping: Mapping): RetraceResult {
  const frames: RetracedFrame[] = [];
  let mapped = 0;

  for (const raw of trace.split(/\r?\n/)) {
    const trimmed = raw.trim();
    const frame = /^(?:at\s+)([\w$.]+)\.([\w$<>]+)\(([^)]*)\)$/.exec(trimmed);
    if (!frame) {
      if (trimmed) frames.push({ raw, text: raw, mapped: false, lineNote: "" });
      continue;
    }
    const [, obfClass, obfMethod, location] = frame;
    const entry = mapping.classes.get(obfClass);
    if (!entry) {
      frames.push({ raw, text: raw, mapped: false, lineNote: "" });
      continue;
    }
    const member = entry.members.find((candidate) => candidate.obfuscated === obfMethod);
    const lineMatch = /:(\d+)$/.exec(location);
    const line = lineMatch ? Number(lineMatch[1]) : null;
    const originalLine = member && line !== null ? mapLine(member, line) : null;

    const methodText = member ? `${entry.original}.${member.originalName}` : `${entry.original}.${obfMethod}`;
    const where = originalLine !== null ? location.replace(/:(\d+)$/, `:${originalLine}`) : location;
    const indent = raw.match(/^\s*/)?.[0] ?? "";
    const text = `${indent}at ${methodText}(${where})`;
    const notes: string[] = [];
    if (!member) notes.push(`方法 ${obfMethod} 不在映射里，类名已还原`);
    else if (line !== null) notes.push(originalLine !== null ? `行 ${line} → ${originalLine}` : `行 ${line} 没有映射范围`);
    if (member) notes.push(member.original);

    frames.push({ raw, text, mapped: true, lineNote: notes.join("；") });
    mapped += 1;
  }

  return { frames, mapped, total: frames.length };
}
