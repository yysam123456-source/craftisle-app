/**
 * `.env` files in and out: JSON, shell exports, YAML and docker-compose lists.
 *
 * The parser keeps what it saw: quote style, inline comments and duplicates,
 * so the report can warn instead of silently rewriting a value.
 */

export type EnvEntry = {
  key: string;
  value: string;
  quote: "none" | "single" | "double";
  comment: string | null;
  line: number;
  exported: boolean;
};

export type EnvDocument = { entries: EnvEntry[]; issues: string[] };

/** Read a `.env` document, keeping order and duplicate keys. */
export function parseEnv(text: string): EnvDocument {
  const entries: EnvEntry[] = [];
  const issues: string[] = [];
  const seen = new Set<string>();
  const lines = (text || "").replace(/\r\n?/g, "\n").split("\n");

  lines.forEach((raw, index) => {
    const line = raw.trim();
    if (!line || line.startsWith("#")) return;
    const exported = /^export\s+/i.test(line);
    const body = exported ? line.replace(/^export\s+/i, "") : line;
    const match = /^([A-Za-z_][A-Za-z0-9_.]*)\s*=\s*(.*)$/.exec(body);
    if (!match) {
      issues.push(`第 ${index + 1} 行不是 KEY=VALUE，已跳过。`);
      return;
    }
    const key = match[1];
    let rest = match[2];
    let comment: string | null = null;
    let quote: EnvEntry["quote"] = "none";
    let value = "";

    if (rest.startsWith('"')) {
      const end = findClosing(rest, '"');
      if (end < 0) {
        issues.push(`第 ${index + 1} 行的双引号没有闭合。`);
        return;
      }
      quote = "double";
      value = rest.slice(1, end).replace(/\\n/g, "\n").replace(/\\"/g, '"').replace(/\\\\/g, "\\");
      const tail = rest.slice(end + 1).trim();
      if (tail.startsWith("#")) comment = tail.slice(1).trim();
      else if (tail) issues.push(`第 ${index + 1} 行引号后面还有内容，已忽略。`);
    } else if (rest.startsWith("'")) {
      const end = findClosing(rest, "'");
      if (end < 0) {
        issues.push(`第 ${index + 1} 行的单引号没有闭合。`);
        return;
      }
      quote = "single";
      value = rest.slice(1, end);
      const tail = rest.slice(end + 1).trim();
      if (tail.startsWith("#")) comment = tail.slice(1).trim();
    } else {
      const hash = rest.indexOf(" #");
      if (hash >= 0) {
        comment = rest.slice(hash + 2).trim();
        rest = rest.slice(0, hash);
      }
      value = rest.trim();
      if (/\s/.test(value)) issues.push(`第 ${index + 1} 行的值里有空格但没加引号，docker 会原样传给容器。`);
    }

    if (seen.has(key)) issues.push(`键 ${key} 在第 ${index + 1} 行重复出现，保留最后一次。`);
    seen.add(key);
    entries.push({ key, value, quote, comment, line: index + 1, exported });
  });

  return { entries, issues };
}

function findClosing(text: string, quote: string): number {
  for (let index = 1; index < text.length; index += 1) {
    if (text[index] === "\\" && quote === '"') {
      index += 1;
      continue;
    }
    if (text[index] === quote) return index;
  }
  return -1;
}

/** Last value wins, which is what dotenv and docker-compose both do. */
export function toRecord(entries: EnvEntry[]): Record<string, string> {
  const out: Record<string, string> = {};
  for (const entry of entries) out[entry.key] = entry.value;
  return out;
}

export function toJson(entries: EnvEntry[]): string {
  return `${JSON.stringify(toRecord(entries), null, 2)}\n`;
}

export function toShell(entries: EnvEntry[], exported = true): string {
  return entries
    .map((entry) => `${exported ? "export " : ""}${entry.key}=${quoteForShell(entry.value)}`)
    .join("\n")
    .concat("\n");
}

function quoteForShell(value: string): string {
  if (/^[A-Za-z0-9_@%+=:,./-]*$/.test(value)) return value;
  return `'${value.replace(/'/g, `'\\''`)}'`;
}

export function toYaml(entries: EnvEntry[]): string {
  return entries
    .map((entry) => `${entry.key}: ${needsYamlQuote(entry.value) ? JSON.stringify(entry.value) : entry.value}`)
    .join("\n")
    .concat("\n");
}

function needsYamlQuote(value: string): boolean {
  if (!value) return true;
  if (/^[-?:,[\]{}#&*!|>'"%@`]/.test(value)) return true;
  if (/[:#]\s/.test(value)) return true;
  return /^(true|false|null|yes|no|on|off|~)$/i.test(value) || /^[\d.]+$/.test(value);
}

export function toDockerList(entries: EnvEntry[]): string {
  return entries.map((entry) => `      - ${entry.key}=${entry.value}`).join("\n").concat("\n");
}

/** Names that look like a secret, so the report can flag accidental commits. */
export function looksSecret(key: string): boolean {
  return /(SECRET|TOKEN|PASSWORD|PASSWD|API_?KEY|PRIVATE|CREDENTIAL|DSN|CONN)/i.test(key);
}
