/**
 * `docker run …` → compose service. Covers the flags people actually type;
 * anything unknown is reported instead of being dropped silently.
 */

export type RunFlag = {
  key: string;
  value: string | null;
  compose: "ports" | "volumes" | "environment" | "name" | "restart" | "network" | "detach" | "rm" | "other" | "ignored";
};

export type ComposeResult = {
  service: string;
  image: string;
  command: string[];
  ports: string[];
  volumes: string[];
  environment: string[];
  restart: string | null;
  network: string | null;
  detach: boolean;
  autoRemove: boolean;
  ignored: RunFlag[];
  issues: string[];
  yaml: string;
};

const VALUE_FLAGS: Record<string, string[]> = {
  "-p": ["ports"], "--publish": ["ports"],
  "-v": ["volumes"], "--volume": ["volumes"],
  "-e": ["environment"], "--env": ["environment"],
  "--name": ["name"],
  "--restart": ["restart"],
  "--network": ["network"],
  "--net": ["network"],
  "-w": ["other"], "--workdir": ["other"],
  "-u": ["other"], "--user": ["other"],
  "--entrypoint": ["other"],
  "-m": ["other"], "--memory": ["other"],
  "--cpus": ["other"],
  "--hostname": ["other"],
  "-l": ["other"], "--label": ["other"],
};

const BOOL_FLAGS: Record<string, string[]> = {
  "-d": ["detach"], "--detach": ["detach"],
  "--rm": ["rm"],
  "-i": ["ignored"], "-t": ["ignored"], "-it": ["ignored"], "-dit": ["ignored"], "--interactive": ["ignored"], "--tty": ["ignored"],
  "--privileged": ["other"],
};

const QUOTE = /^(['"])(.*)\1$/;

function unquote(token: string): string {
  const match = QUOTE.exec(token);
  return match ? match[2] : token;
}

/** Split a shell-ish command line, honouring single and double quotes. */
export function tokenize(input: string): string[] {
  const tokens: string[] = [];
  let current = "";
  let quote: string | null = null;
  let started = false;
  for (const char of input.replace(/\r?\n/g, " ")) {
    if (quote) {
      if (char === quote) quote = null;
      else current += char;
      continue;
    }
    if (char === '"' || char === "'") {
      quote = char;
      started = true;
      continue;
    }
    if (/\s/.test(char)) {
      if (started || current) {
        tokens.push(current);
        current = "";
        started = false;
      }
      continue;
    }
    if (char === "\\") {
      current += char;
      continue;
    }
    current += char;
  }
  if (current || started) tokens.push(current);
  return tokens;
}

/** Convert a docker run command line into a compose service plus YAML. */
export function dockerRunToCompose(input: string, serviceName = ""): { ok: true; value: ComposeResult } | { ok: false; issues: string[] } {
  const line = (input || "").trim().replace(/^docker\s+(container\s+)?run\s+/, "");
  if (!line.trim() || line === (input || "").trim()) {
    return { ok: false, issues: ["先粘贴一条 docker run 命令。" ] };
  }
  const tokens = tokenize(line);
  const issues: string[] = [];
  const ports: string[] = [];
  const volumes: string[] = [];
  const environment: string[] = [];
  const ignored: RunFlag[] = [];
  let name = "";
  let restart: string | null = null;
  let network: string | null = null;
  let detach = false;
  let autoRemove = false;
  let image = "";
  const command: string[] = [];

  for (let index = 0; index < tokens.length; index += 1) {
    const token = tokens[index];
    if (image) {
      command.push(unquote(token));
      continue;
    }
    if (!token.startsWith("-")) {
      image = unquote(token);
      continue;
    }
    const equals = token.indexOf("=");
    const flag = equals > 0 && token.startsWith("--") ? token.slice(0, equals) : token;
    const inline = equals > 0 && token.startsWith("--") ? token.slice(equals + 1) : null;
    const boolKind = BOOL_FLAGS[flag]?.[0];
    if (boolKind) {
      if (boolKind === "detach") detach = true;
      if (boolKind === "rm") autoRemove = true;
      if (boolKind === "other" || boolKind === "ignored") ignored.push({ key: flag, value: null, compose: "ignored" });
      continue;
    }
    const valueKind = VALUE_FLAGS[flag]?.[0];
    if (!valueKind) {
      issues.push(`不认识的参数 ${flag}，已跳过。`);
      continue;
    }
    const value = inline ?? tokens[index + 1] ?? "";
    if (inline === null) index += 1;
    if (!value) {
      issues.push(`${flag} 后面没有值。`);
      continue;
    }
    const clean = unquote(value);
    if (valueKind === "ports") ports.push(normalizePort(clean, issues));
    else if (valueKind === "volumes") volumes.push(normalizeVolume(clean, issues));
    else if (valueKind === "environment") environment.push(clean);
    else if (valueKind === "name") name = clean;
    else if (valueKind === "restart") restart = clean;
    else if (valueKind === "network") network = clean;
    else ignored.push({ key: flag, value: clean, compose: "other" });
  }

  if (!image) return { ok: false, issues: [...issues, "命令里没有镜像名。"] };
  if (image.includes(":") === false && image.includes("@") === false) {
    issues.push(`${image} 没写标签，compose 里会等价于 :latest。`);
  }

  const service = serviceName.trim() || name || image.split("/").pop()?.split(":")[0] || "app";
  const yaml = buildComposeYaml({ service, image, command, ports, volumes, environment, restart, network, autoRemove, detach, name });

  return {
    ok: true,
    value: {
      service, image, command, ports, volumes, environment, restart, network, autoRemove, detach,
      ignored, issues, yaml,
    },
  };
}

function normalizePort(value: string, issues: string[]): string {
  const trimmed = value.replace(/^['"]|['"]$/g, "");
  if (/^\d+$/.test(trimmed)) {
    issues.push(`端口 ${trimmed} 只写了容器端口，compose 需要 host:container。`);
    return `${trimmed}:${trimmed}`;
  }
  if (/:$/.test(trimmed)) {
    issues.push(`端口 ${trimmed} 没写容器端口。`);
  }
  return trimmed;
}

function normalizeVolume(value: string, issues: string[]): string {
  const parts = value.split(":");
  if (parts.length < 2) {
    issues.push(`挂载 ${value} 只给了容器路径，compose 需要 源:目标。`);
    return value;
  }
  if (parts[0].startsWith("/") || parts[0].startsWith(".")) return value;
  return value;
}

function yamlList(key: string, values: string[], indent = "    "): string {
  if (!values.length) return "";
  return `${indent}${key}:\n${values.map((value) => `${indent}  - ${quoteYaml(value)}`).join("\n")}\n`;
}

function quoteYaml(value: string): string {
  if (/^[A-Za-z0-9_@%+=:,./§-]+$/.test(value) && !/^[\d.]+$/.test(value)) return value;
  return JSON.stringify(value);
}

function buildComposeYaml(input: {
  service: string; image: string; command: string[]; ports: string[]; volumes: string[];
  environment: string[]; restart: string | null; network: string | null; autoRemove: boolean; detach: boolean; name: string;
}): string {
  const lines: string[] = ["services:", `  ${input.service}:`, `    image: ${input.image}`];
  if (input.name) lines.push(`    container_name: ${input.name}`);
  if (input.restart && input.restart !== "no") lines.push(`    restart: ${input.restart}`);
  if (input.network) lines.push(`    network_mode: ${input.network}`);
  const ports = yamlList("ports", input.ports);
  if (ports) lines.push(ports.trimEnd());
  const volumes = yamlList("volumes", input.volumes);
  if (volumes) lines.push(volumes.trimEnd());
  const env = yamlList("environment", input.environment);
  if (env) lines.push(env.trimEnd());
  if (input.command.length) lines.push(`    command: ${quoteYaml(input.command.join(" "))}`);
  return `${lines.join("\n")}\n`;
}
