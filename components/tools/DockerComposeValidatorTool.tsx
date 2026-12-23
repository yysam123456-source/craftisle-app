"use client";

/** Read docker-compose.yml: services, ports, volumes, and the findings that stop a start. */

import { DualTextShell } from "@/components/tools/shells/DualTextShell";
import { parseCompose, summarizeCompose, validateCompose, type Finding } from "@/lib/tools-kit/compose";
import { ok, type ToolOutcome } from "@/lib/tools-kit/types";

const SAMPLE = [
  "services:",
  "  web:",
  "    image: nginx",
  "    ports:",
  '      - "8080:80"',
  "    volumes:",
  "      - data:/var/cache",
  "    depends_on:",
  "      - api",
  "    restart: always",
  "  api:",
  "    build: ./api",
  "    environment:",
  "      PORT: 3000",
  "volumes:",
  "  data: {}",
].join("\n");

const LABEL = { error: "错误", warning: "警告", note: "建议" } as const;

function render(findings: Finding[]): string[] {
  if (!findings.length) return ["没有发现问题。"];
  const lines: string[] = [];
  for (const finding of findings) {
    lines.push(`[${LABEL[finding.severity]}] ${finding.where} — ${finding.message}`);
  }
  return lines;
}

function report(input: string): ToolOutcome<string> {
  if (!input.trim()) return ok("");
  const parsed = parseCompose(input);
  if (!parsed.ok) return { ok: false, issues: parsed.issues.map((message) => ({ message })) };
  const summary = validateCompose(parsed.doc);
  const lines: string[] = [summarizeCompose(summary), ""];

  lines.push("服务：");
  for (const service of summary.services) {
    const source = service.image || (service.build ? `build ${service.build}` : "（无 image / build）");
    const ports = service.ports.length ? ` · 端口 ${service.ports.join(" ")}` : "";
    const deps = service.dependsOn.length ? ` · 依赖 ${service.dependsOn.join(" ")}` : "";
    lines.push(`  ${service.name} → ${source}${ports}${deps}`);
  }
  if (summary.networks.length) lines.push("", `网络：${summary.networks.join(" / ")}`);
  if (summary.volumes.length) lines.push(`卷：${summary.volumes.join(" / ")}`);
  if (summary.hasVersion) lines.push("", "提示：version 字段已废弃。");

  lines.push("", "发现：");
  lines.push(...render(summary.findings).map((line) => `  ${line}`));
  return ok(lines.join("\n"));
}

export default function DockerComposeValidatorTool() {
  return (
    <DualTextShell
      inputLabel="docker-compose.yml"
      outputLabel="校验结果"
      inputPlaceholder={SAMPLE}
      onRun={report}
      runLabel="校验"
      downloadName="compose-review.txt"
      derive={(input) => {
        const parsed = parseCompose(input);
        if (!parsed.ok) return null;
        const summary = validateCompose(parsed.doc);
        return (
          <p className="text-xs text-muted-foreground">
            {summary.services.length} 个服务 · {summary.findings.filter((finding) => finding.severity === "error").length} 错误
          </p>
        );
      }}
    />
  );
}
