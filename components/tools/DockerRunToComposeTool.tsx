"use client";

/** docker run → compose service, with the flags it could not translate listed. */

import { useState } from "react";
import { DualTextShell } from "@/components/tools/shells/DualTextShell";
import { dockerRunToCompose } from "@/lib/tools-kit/docker-compose-convert";
import { fail, ok, type ToolOutcome } from "@/lib/tools-kit/types";

const SAMPLE = "docker run -d --name web -p 8080:80 -v /srv/site:/usr/share/nginx/html -e TZ=Asia/Shanghai --restart unless-stopped nginx:1.27";

export default function DockerRunToComposeTool() {
  const [service, setService] = useState("");

  const run = (input: string): ToolOutcome<string> => {
    if (!input.trim()) return ok("");
    const result = dockerRunToCompose(input, service);
    if (!result.ok) return fail(result.issues[0] ?? "无法解析这条命令。");
    const { value } = result;
    const notes: string[] = [];
    if (value.issues.length) notes.push(`# 提醒：\n${value.issues.map((issue) => `# - ${issue}`).join("\n")}`);
    if (value.ignored.length) {
      notes.push(`# 未转换的参数（需要手工搬到 compose）：\n${value.ignored.map((flag) => `# - ${flag.key}${flag.value ? ` ${flag.value}` : ""}`).join("\n")}`);
    }
    return ok([...notes, value.yaml].join("\n\n"));
  };

  return (
    <DualTextShell
      inputLabel="docker run 命令"
      outputLabel="docker-compose 片段"
      inputPlaceholder={SAMPLE}
      initialInput={SAMPLE}
      onRun={run}
      runLabel="转换"
      downloadName="docker-compose.yml"
      downloadMime="text/yaml"
      options={
        <div className="flex flex-wrap items-center gap-2 text-sm">
          <label className="flex items-center gap-2">
            <span className="text-muted-foreground">服务名</span>
            <input
              value={service}
              onChange={(event) => setService(event.target.value)}
              placeholder="留空则用 --name 或镜像名"
              className="h-8 w-56 rounded-md border bg-background px-2 text-sm"
            />
          </label>
          <span className="w-full text-xs text-muted-foreground">
            支持 -p/--publish、-v/--volume、-e/--env、--name、--restart、--network、-d、--rm，以及镜像后的启动命令。
            --user、--memory、--entrypoint 这类会列在注释里，提示你手工补，不会悄悄丢掉。
          </span>
        </div>
      }
    />
  );
}
