"use client";

/** .env → JSON / shell / YAML / docker-compose, with the warnings kept visible. */

import { useState } from "react";
import { DualTextShell } from "@/components/tools/shells/DualTextShell";
import { looksSecret, parseEnv, toDockerList, toJson, toShell, toYaml } from "@/lib/tools-kit/envfile";
import { ok, type ToolOutcome } from "@/lib/tools-kit/types";

type Target = "json" | "shell" | "yaml" | "docker";

const TARGETS: { value: Target; label: string; name: string; mime: string }[] = [
  { value: "json", label: "JSON", name: "env.json", mime: "application/json" },
  { value: "shell", label: "Shell export", name: "env.sh", mime: "text/x-shellscript" },
  { value: "yaml", label: "YAML", name: "env.yaml", mime: "text/yaml" },
  { value: "docker", label: "docker-compose", name: "compose-env.txt", mime: "text/plain" },
];

export default function EnvConverterTool() {
  const [target, setTarget] = useState<Target>("json");
  const active = TARGETS.find((entry) => entry.value === target) ?? TARGETS[0];

  const run = (input: string): ToolOutcome<string> => {
    const doc = parseEnv(input);
    if (!doc.entries.length) {
      return { ok: false, issues: doc.issues.length ? doc.issues.map((message) => ({ message })) : [{ message: "没有解析出任何键值对。" }] };
    }
    const body =
      target === "json" ? toJson(doc.entries)
        : target === "shell" ? toShell(doc.entries)
        : target === "yaml" ? toYaml(doc.entries)
        : toDockerList(doc.entries);
    const header = doc.issues.length ? `# ${doc.issues.length} 条提醒：\n${doc.issues.map((issue) => `# - ${issue}`).join("\n")}\n` : "";
    return ok(`${header}${body}`.trimEnd() + (target === "shell" || target === "yaml" ? "" : ""));
  };

  return (
    <DualTextShell
      inputLabel=".env 内容"
      outputLabel={`${active.label} 输出`}
      inputPlaceholder={"DATABASE_URL=postgres://user:pass@db:5432/app\nAPI_KEY=\"sk-live-123\"  # 生产用\nexport DEBUG=false"}
      onRun={run}
      runLabel="转换"
      downloadName={active.name}
      downloadMime={active.mime}
      options={
        <div className="flex flex-wrap items-center gap-2 text-sm">
          <span className="text-muted-foreground">输出格式</span>
          {TARGETS.map((entry) => (
            <button
              key={entry.value}
              type="button"
              onClick={() => setTarget(entry.value)}
              aria-pressed={target === entry.value}
              className={`rounded-md border px-2 py-1 text-xs ${target === entry.value ? "border-primary bg-primary text-primary-foreground" : "hover:bg-muted"}`}
            >
              {entry.label}
            </button>
          ))}
          <span className="w-full text-xs text-muted-foreground">
            保留引号、行内注释与重复键顺序；遇到疑似密钥（SECRET / TOKEN / PASSWORD / API_KEY）会在输出顶部提醒，方便你在提交前处理。
          </span>
        </div>
      }
      derive={(input) => {
        const doc = parseEnv(input);
        if (!doc.entries.length) return null;
        const secrets = doc.entries.filter((entry) => looksSecret(entry.key));
        return (
          <div className="space-y-2 text-sm">
            <p className="text-muted-foreground">
              读到 {doc.entries.length} 个键，其中 {new Set(doc.entries.map((entry) => entry.key)).size} 个不同键。
            </p>
            {secrets.length ? (
              <p className="rounded-md border border-amber-300 bg-amber-50 px-3 py-2 text-amber-900 dark:border-amber-800 dark:bg-amber-950/40 dark:text-amber-200">
                疑似密钥：{secrets.map((entry) => entry.key).join("、")}。转换结果里会是明文，别直接粘进公开仓库。
              </p>
            ) : null}
          </div>
        );
      }}
    />
  );
}
