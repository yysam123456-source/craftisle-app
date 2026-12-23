/**
 * Dockerfile review: split into stages, then check the mistakes that cost the
 * most — a floating base tag, a root user, an apt cache left in the layer.
 */

export type Instruction = { keyword: string; args: string; line: number; text: string };

export type DockerStage = { index: number; base: string; alias: string | null; instructions: Instruction[] };

export type Finding = { line: number; severity: "error" | "warning" | "note"; rule: string; message: string };

export type DockerReport = {
  stages: DockerStage[];
  findings: Finding[];
  baseImages: { image: string; tag: string; digest: boolean }[];
  flags: { hasUser: boolean; hasHealthcheck: boolean; hasWorkdir: boolean; usesAdd: boolean; multiStage: boolean };
};

const KEYWORDS = [
  "FROM", "RUN", "CMD", "LABEL", "EXPOSE", "ENV", "ADD", "COPY", "ENTRYPOINT", "VOLUME", "USER",
  "WORKDIR", "ARG", "ONBUILD", "STOPSIGNAL", "HEALTHCHECK", "SHELL", "MAINTAINER",
];

/** Split a Dockerfile into instructions, joining backslash continuations. */
export function parseDockerfile(source: string): Instruction[] {
  const lines = (source || "").replace(/\r\n?/g, "\n").split("\n");
  const instructions: Instruction[] = [];
  let buffer = "";
  let startLine = 0;
  lines.forEach((raw, index) => {
    const line = raw.replace(/\s+$/, "");
    if (!buffer && (!line.trim() || line.trim().startsWith("#"))) return;
    if (!buffer) startLine = index + 1;
    if (line.endsWith("\\")) {
      buffer += `${line.slice(0, -1)} `;
      return;
    }
    buffer += line;
    const text = buffer.trim();
    buffer = "";
    const match = /^([A-Za-z]+)\s*(.*)$/s.exec(text);
    if (!match) return;
    const keyword = match[1].toUpperCase();
    if (!KEYWORDS.includes(keyword)) return;
    instructions.push({ keyword, args: match[2].trim(), line: startLine, text });
  });
  return instructions;
}

function splitImage(args: string): { image: string; tag: string; digest: boolean } {
  const first = args.split(/\s+/)[0] ?? "";
  const digest = first.includes("@");
  const at = first.indexOf(":");
  const slash = first.lastIndexOf("/");
  if (digest) return { image: first.split("@")[0], tag: "digest", digest: true };
  if (at > slash) return { image: first.slice(0, at), tag: first.slice(at + 1), digest: false };
  return { image: first, tag: "", digest: false };
}

/** Group instructions into build stages and collect the usual review findings. */
export function reviewDockerfile(source: string): DockerReport {
  const instructions = parseDockerfile(source);
  const stages: DockerStage[] = [];
  const findings: Finding[] = [];
  const baseImages: DockerReport["baseImages"] = [];
  const flags = { hasUser: false, hasHealthcheck: false, hasWorkdir: false, usesAdd: false, multiStage: false };

  for (const instruction of instructions) {
    if (instruction.keyword === "FROM") {
      const aliasMatch = /\sAS\s+([A-Za-z0-9_.-]+)$/i.exec(instruction.args);
      const spec = splitImage(aliasMatch ? instruction.args.replace(/\sAS\s+.*$/i, "") : instruction.args);
      baseImages.push(spec);
      stages.push({ index: stages.length, base: spec.image, alias: aliasMatch ? aliasMatch[1] : null, instructions: [] });
      if (!spec.tag && !spec.digest) {
        findings.push({
          line: instruction.line, severity: "warning", rule: "from-floating",
          message: `基础镜像 ${spec.image} 没有写标签，等于拉 latest；构建结果会随上游变动。`,
        });
      }
      if (spec.tag === "latest") {
        findings.push({ line: instruction.line, severity: "warning", rule: "from-latest", message: "显式用了 :latest，回滚时无法确定构建了什么。" });
      }
      continue;
    }
    const stage = stages[stages.length - 1];
    if (!stage) {
      findings.push({ line: instruction.line, severity: "error", rule: "no-from", message: "第一条指令不是 FROM，Docker 会直接报错。" });
      continue;
    }
    stage.instructions.push(instruction);

    switch (instruction.keyword) {
      case "USER":
        flags.hasUser = true;
        if (/^(root|0)$/i.test(instruction.args.trim())) {
          findings.push({ line: instruction.line, severity: "warning", rule: "user-root", message: "显式切回 root，容器进程会以 UID 0 运行。" });
        }
        break;
      case "ADD":
        flags.usesAdd = true;
        if (/^https?:\/\//i.test(instruction.args)) {
          findings.push({ line: instruction.line, severity: "warning", rule: "add-url", message: "ADD 拉远程 URL 不会校验内容，也不会用构建缓存；下下来再用 COPY 更可控。" });
        } else if (!/\.tar(\.(gz|bz2|xz))?(\s|$)/i.test(instruction.args)) {
          findings.push({ line: instruction.line, severity: "note", rule: "add-plain", message: "这里没有压缩包，用 COPY 语义更清楚。" });
        }
        break;
      case "HEALTHCHECK":
        flags.hasHealthcheck = true;
        break;
      case "WORKDIR":
        flags.hasWorkdir = true;
        break;
      case "RUN": {
        const apt = /apt-get\s+install/i.test(instruction.args);
        if (apt && !/rm\s+-rf\s+\/var\/lib\/apt\/lists/i.test(instruction.args)) {
          findings.push({ line: instruction.line, severity: "warning", rule: "apt-cache", message: "apt-get install 之后没有清 /var/lib/apt/lists，镜像会白白大几十 MB。" });
        }
        if (/apt-get\s+update/i.test(instruction.args) && !apt) {
          findings.push({ line: instruction.line, severity: "warning", rule: "apt-split", message: "apt-get update 单独一层会被缓存复用，装包时会 404；和 install 写进同一个 RUN。" });
        }
        if (/curl[^|]*\|\s*(ba)?sh/i.test(instruction.args)) {
          findings.push({ line: instruction.line, severity: "error", rule: "curl-pipe-sh", message: "curl | sh 无法校验，也破坏了分层缓存；下载后校验再执行。" });
        }
        if (/--no-install-recommends/.test(instruction.args) === false && apt) {
          findings.push({ line: instruction.line, severity: "note", rule: "apt-recommends", message: "加 --no-install-recommends 通常能少装一半依赖。" });
        }
        break;
      }
      case "ENV":
      case "ARG": {
        if (/(SECRET|TOKEN|PASSWORD|PASSWD|API_?KEY|PRIVATE_KEY)/i.test(instruction.args)) {
          findings.push({ line: instruction.line, severity: "error", rule: "secret-in-build", message: "构建参数里出现疑似密钥，它会留在镜像层的元数据里；用挂载密钥或运行时注入。" });
        }
        break;
      }
      default:
        break;
    }
  }

  const cmds = instructions.filter((instruction) => instruction.keyword === "CMD");
  if (cmds.length > 1) {
    const stageCount = new Set(stages.map((stage) => stage.index)).size;
    if (cmds.length > stageCount) {
      findings.push({ line: cmds[1].line, severity: "warning", rule: "multi-cmd", message: "同一阶段写了多个 CMD，只有最后一个生效。" });
    }
  }
  const entrypoints = instructions.filter((instruction) => instruction.keyword === "ENTRYPOINT");
  if (entrypoints.length > 1 && stages.length === 1) {
    findings.push({ line: entrypoints[1].line, severity: "warning", rule: "multi-entrypoint", message: "多个 ENTRYPOINT 只有最后一个生效。" });
  }
  if (!flags.hasUser) {
    findings.push({ line: 0, severity: "warning", rule: "no-user", message: "整个文件没有 USER，容器默认以 root 运行。" });
  }
  if (!flags.hasHealthcheck) {
    findings.push({ line: 0, severity: "note", rule: "no-healthcheck", message: "没有 HEALTHCHECK，编排层只能看到进程活着，看不出服务是否可用。" });
  }
  if (!flags.hasWorkdir) {
    findings.push({ line: 0, severity: "note", rule: "no-workdir", message: "没有 WORKDIR，相对路径都落在 / 下，COPY 和 RUN 容易对不上。" });
  }
  flags.multiStage = stages.length > 1;

  return { stages, findings, baseImages, flags };
}

/** Stable one-line summary for the copy button. */
export function summarize(report: DockerReport): string {
  const errors = report.findings.filter((finding) => finding.severity === "error").length;
  const warnings = report.findings.filter((finding) => finding.severity === "warning").length;
  const notes = report.findings.filter((finding) => finding.severity === "note").length;
  return `${report.stages.length} 个阶段 · ${errors} 个错误 · ${warnings} 个警告 · ${notes} 条建议`;
}
