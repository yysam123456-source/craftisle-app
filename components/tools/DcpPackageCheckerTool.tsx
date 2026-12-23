"use client";

/** Check an unzipped DCP folder: ASSETMAP, CPL, PKL. */

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { FileDropShell } from "@/components/tools/shells/FileDropShell";
import { classifyDcpFiles, inspectDcp, type DcpReport } from "@/lib/tools-kit/dcp";
import { fmtBytes } from "@/lib/tools-kit/format";
import { MAX_BYTES } from "@/lib/tools-kit/types";

const LEVEL_STYLE: Record<string, string> = {
  error: "text-destructive",
  warn: "text-amber-600",
  info: "text-muted-foreground",
};

export default function DcpPackageCheckerTool() {
  return (
    <FileDropShell
      accept=".xml,.mxf,.txt,application/xml,text/xml"
      maxBytes={MAX_BYTES.audio}
      maxFiles={40}
      instructions="拖入解包后的 DCP 文件夹（ASSETMAP、CPL、PKL 与 mxf）。这里检查包结构、id 对不上、无声音轨、编辑率这些会让影院当场播不出来的问题。"
      renderResult={(files, { clear }) => <Checker files={files} clear={clear} />}
    />
  );
}

function Checker({ files, clear }: { files: File[]; clear: () => void }) {
  const [report, setReport] = useState<DcpReport | null>(null);
  const [picked, setPicked] = useState<string[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const run = async () => {
    setBusy(true);
    setError(null);
    try {
      const names = files.map((file) => (file as File & { webkitRelativePath?: string }).webkitRelativePath || file.name);
      const map = classifyDcpFiles(names);
      setPicked([map.assetmap ?? "", map.cpl ?? "", map.pkl ?? ""].filter(Boolean));
      const read = async (name?: string): Promise<string | undefined> => {
        if (!name) return undefined;
        const file = files.find((candidate) => ((candidate as File & { webkitRelativePath?: string }).webkitRelativePath || candidate.name) === name);
        return file ? await file.text() : undefined;
      };
      const [assetmap, cpl, pkl] = await Promise.all([read(map.assetmap), read(map.cpl), read(map.pkl)]);
      setReport(inspectDcp({ assetmap, cpl, pkl }));
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "解析失败。");
    } finally {
      setBusy(false);
    }
  };

  const errors = report?.issues.filter((issue) => issue.level === "error") ?? [];

  return (
    <div className="space-y-4">
      <p className="text-sm text-muted-foreground">
        {files.length} 个文件 · 合计 {fmtBytes(files.reduce((sum, file) => sum + file.size, 0))}
      </p>

      <Button onClick={run} disabled={busy}>
        {busy ? "正在检查…" : "检查这个 DCP"}
      </Button>
      {error ? <p className="text-sm text-destructive">{error}</p> : null}

      {picked.length ? (
        <p className="text-xs text-muted-foreground">识别到：{picked.join(" · ")}</p>
      ) : null}

      {report ? (
        <div className="space-y-4">
          <div className="grid gap-3 sm:grid-cols-4">
            <Cell label="片名" value={report.title || "未写"} />
            <Cell label="时长" value={report.durationSeconds ? formatRuntime(report.durationSeconds) : "未知"} />
            <Cell label="编辑率" value={report.editRate || "未知"} />
            <Cell label="Reel / 资产" value={`${report.reels.length} / ${report.assets.length}`} />
          </div>

          <div className={`rounded-lg border p-3 text-sm ${errors.length ? "border-destructive/40" : "border-emerald-500/40"}`}>
            {errors.length ? `${errors.length} 个会让放映失败的问题，先修这些。` : "没有阻断性问题。"}
          </div>

          <ul className="space-y-1 text-sm">
            {report.issues.map((issue, index) => (
              <li key={`${issue.level}-${index}`} className={LEVEL_STYLE[issue.level]}>
                <span className="mr-2 font-mono text-[10px] uppercase">{issue.level}</span>
                {issue.message}
              </li>
            ))}
          </ul>

          {report.assets.length ? (
            <div className="overflow-x-auto rounded-lg border">
              <table className="w-full text-sm">
                <thead className="bg-muted/50 text-xs text-muted-foreground">
                  <tr>
                    <th className="px-2 py-2 text-left">路径</th>
                    <th className="px-2 py-2 text-left">类型</th>
                    <th className="px-2 py-2 text-left">Id</th>
                  </tr>
                </thead>
                <tbody>
                  {report.assets.map((asset) => (
                    <tr key={asset.id + asset.path} className="border-t">
                      <td className="px-2 py-1.5 font-mono text-xs">{asset.path || "—"}</td>
                      <td className="px-2 py-1.5 text-xs text-muted-foreground">{asset.type || "—"}</td>
                      <td className="px-2 py-1.5 font-mono text-[10px] text-muted-foreground">{asset.id.slice(0, 18)}…</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : null}

          <p className="text-xs text-muted-foreground">
            这里不读 MXF 里面的图像编码与 JPEG2000 档位，也不验证书链——那需要完整 DCP 工具链。结构问题、id 不一致、缺声轨这三类最常见的翻车点已经覆盖。
          </p>
        </div>
      ) : null}

      <button type="button" className="text-sm underline" onClick={clear}>
        换一个 DCP
      </button>
    </div>
  );
}

function Cell({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-lg border p-3">
      <div className="text-xs text-muted-foreground">{label}</div>
      <div className="truncate text-sm font-medium" title={value}>
        {value}
      </div>
    </div>
  );
}

function formatRuntime(seconds: number): string {
  const total = Math.round(seconds);
  const hours = Math.floor(total / 3600);
  const minutes = Math.floor((total % 3600) / 60);
  const rest = total % 60;
  return hours ? `${hours} 小时 ${minutes} 分` : `${minutes} 分 ${rest} 秒`;
}
