"use client";

/** Review a Kubernetes YAML bundle: object list, selector mismatches, probes, limits, secrets. */

import { DualTextShell } from "@/components/tools/shells/DualTextShell";
import { parseManifests, reviewManifests, summarizeK8s, type Finding } from "@/lib/tools-kit/k8s";
import { ok, type ToolOutcome } from "@/lib/tools-kit/types";

const SAMPLE = [
  "apiVersion: apps/v1",
  "kind: Deployment",
  "metadata:",
  "  name: web",
  "spec:",
  "  replicas: 2",
  "  selector:",
  "    matchLabels:",
  "      app: web",
  "  template:",
  "    metadata:",
  "      labels:",
  "        app: web",
  "    spec:",
  "      containers:",
  "        - name: web",
  "          image: nginx:1.27",
  "          resources:",
  "            limits:",
  "              memory: 256Mi",
  "          readinessProbe:",
  "            httpGet:",
  "              path: /",
  "              port: 80",
  "---",
  "apiVersion: v1",
  "kind: Service",
  "metadata:",
  "  name: web",
  "spec:",
  "  selector:",
  "    app: web",
  "  ports:",
  "    - port: 80",
  "      targetPort: 80",
].join("\n");

const LABEL = { error: "错误", warning: "警告", note: "建议" } as const;

function render(findings: Finding[]): string[] {
  if (!findings.length) return ["没有发现问题。"];
  return findings.map((finding) => `[${LABEL[finding.severity]}] ${finding.where} — ${finding.message}`);
}

function report(input: string): ToolOutcome<string> {
  if (!input.trim()) return ok("");
  const parsed = parseManifests(input);
  if (!parsed.ok) return { ok: false, issues: parsed.issues.map((message) => ({ message })) };
  const review = reviewManifests(parsed.docs);
  const lines: string[] = [summarizeK8s(review), ""];

  lines.push("对象：");
  for (const manifest of review.manifests) {
    const namespace = manifest.namespace ? ` (${manifest.namespace})` : "";
    lines.push(`  #${manifest.index + 1} ${manifest.kind || "（缺 kind）"}/${manifest.name || "（缺 name）"}${namespace} · ${manifest.apiVersion || "（缺 apiVersion）"}`);
  }
  if (review.kinds.length) {
    lines.push("", `按类型：${review.kinds.map((entry) => `${entry.kind}×${entry.count}`).join("，")}`);
  }

  lines.push("", "发现：");
  lines.push(...render(review.findings).map((line) => `  ${line}`));
  return ok(lines.join("\n"));
}

export default function KubernetesYamlValidatorTool() {
  return (
    <DualTextShell
      inputLabel="Kubernetes YAML"
      outputLabel="校验结果"
      inputPlaceholder={SAMPLE}
      onRun={report}
      runLabel="校验清单"
      downloadName="k8s-review.txt"
      rows={16}
      derive={(input) => {
        const parsed = parseManifests(input);
        if (!parsed.ok) return null;
        const review = reviewManifests(parsed.docs);
        return (
          <p className="text-xs text-muted-foreground">
            {review.manifests.length} 个对象 · {review.findings.filter((finding) => finding.severity === "error").length} 错误
          </p>
        );
      }}
    />
  );
}
