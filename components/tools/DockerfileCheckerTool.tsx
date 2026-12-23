"use client";

/** Review a Dockerfile: stages, base tags, root user, apt cache, build secrets. */

import { DualTextShell } from "@/components/tools/shells/DualTextShell";
import { parseDockerfile, reviewDockerfile, summarize } from "@/lib/tools-kit/dockerfile";
import { ok, type ToolOutcome } from "@/lib/tools-kit/types";

const SAMPLE = [
  "FROM node:20-alpine",
  "WORKDIR /app",
  "COPY package*.json ./",
  "RUN npm ci --omit=dev",
  "COPY . .",
  "ENV NODE_ENV=production",
  "USER node",
  "EXPOSE 3000",
  'CMD ["node", "server.js"]',
].join("\n");

function report(input: string): ToolOutcome<string> {
  if (!input.trim()) return ok("");
  if (!parseDockerfile(input).length) {
    return { ok: false, issues: [{ message: "没读出任何指令，确认是 Dockerfile 内容。" }] };
  }
  const result = reviewDockerfile(input);
  const lines: string[] = [summarize(result), ""];

  lines.push("阶段：");
  for (const stage of result.stages) {
    lines.push(`  #${stage.index + 1} ${stage.base}${stage.alias ? ` AS ${stage.alias}` : ""}（${stage.instructions.length} 条指令）`);
  }

  const order = { error: 0, warning: 1, note: 2 } as const;
  const label = { error: "错误", warning: "警告", note: "建议" } as const;
  const sorted = [...result.findings].sort((a, b) => order[a.severity] - order[b.severity] || a.line - b.line);
  if (sorted.length) {
    lines.push("", "发现：");
    for (const finding of sorted) {
      lines.push(`  [${label[finding.severity]}]${finding.line ? ` 第 ${finding.line} 行` : " 全文"}  ${finding.message}`);
    }
  } else {
    lines.push("", "没有发现问题。");
  }

  lines.push("", `基础镜像：${result.baseImages.map((image) => `${image.image}${image.tag ? `:${image.tag}` : ""}`).join(" / ") || "—"}`);
  return ok(lines.join("\n"));
}

export default function DockerfileCheckerTool() {
  return (
    <DualTextShell
      inputLabel="Dockerfile"
      outputLabel="审查结果"
      inputPlaceholder={SAMPLE}
      initialInput=""
      onRun={report}
      runLabel="审查"
      downloadName="dockerfile-review.txt"
      downloadMime="text/plain"
      options={
        <p className="text-xs text-muted-foreground">
          检查项：基础镜像是否浮动、是否用 latest、有无 USER、ADD 的用法、apt 缓存与 update/install 是否同层、curl | sh、构建期密钥、重复 CMD/ENTRYPOINT、缺 HEALTHCHECK 与 WORKDIR。
          只做静态阅读，不会构建镜像，也不联网拉取任何东西。
        </p>
      }
    />
  );
}
