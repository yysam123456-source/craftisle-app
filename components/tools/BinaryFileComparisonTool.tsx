"use client";

/** Byte-for-byte comparison of two files, with the differing ranges listed. */

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { FileDropShell } from "@/components/tools/shells/FileDropShell";
import { fmtBytes } from "@/lib/tools-kit/format";
import { asciiOf, diffBytes, type ByteDiff } from "@/lib/tools-kit/bytes-diff";
import { MAX_BYTES } from "@/lib/tools-kit/types";

export default function BinaryFileComparisonTool() {
  return (
    <FileDropShell
      accept="*/*"
      maxBytes={MAX_BYTES.audio}
      maxFiles={2}
      instructions="选两个文件做逐字节比对：先看是否完全相同，再列出所有差异区间（含偏移、十六进制与可打印字符），末尾给出大小差。日志、固件、导出包对不上时最省事。"
      renderResult={(files, { clear }) => <Comparator files={files} clear={clear} />}
    />
  );
}

function Comparator({ files, clear }: { files: File[]; clear: () => void }) {
  const [diff, setDiff] = useState<ByteDiff | null>(null);
  const [names, setNames] = useState<[string, string]>(["", ""]);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const compare = async () => {
    if (files.length < 2) {
      setError("需要两个文件，先选齐再比对。");
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const [left, right] = await Promise.all(files.map(async (file) => new Uint8Array(await file.arrayBuffer())));
      setNames([files[0].name, files[1].name]);
      setDiff(diffBytes(left, right));
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "读取失败。");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-4">
      <ul className="space-y-1 text-sm text-muted-foreground">
        {files.map((file) => (
          <li key={file.name}>
            {file.name} · {fmtBytes(file.size)}
          </li>
        ))}
      </ul>
      <div className="flex flex-wrap gap-2">
        <Button onClick={compare} disabled={busy || files.length < 2}>
          {busy ? "正在比对…" : "逐字节比对"}
        </Button>
        <Button variant="ghost" onClick={clear}>重新选择</Button>
      </div>
      {error ? <p className="text-sm text-destructive">{error}</p> : null}

      {diff ? (
        <div className="space-y-3 text-sm">
          <p className={diff.identical ? "text-emerald-700 dark:text-emerald-300" : ""}>{diff.note}</p>
          <div className="grid gap-1 rounded-lg border p-3 sm:grid-cols-2">
            <span>左：{names[0]}（{diff.leftSize} 字节）</span>
            <span>右：{names[1]}（{diff.rightSize} 字节）</span>
            <span>首个差异偏移：{diff.firstDiff === null ? "无" : `0x${diff.firstDiff.toString(16)}（${diff.firstDiff}）`}</span>
            <span>不同字节数：{diff.differingBytes}</span>
          </div>

          {diff.ranges.length ? (
            <div className="overflow-x-auto rounded-lg border">
              <table className="w-full text-left text-xs">
                <thead className="bg-muted/60">
                  <tr>
                    <th className="px-2 py-1">偏移</th>
                    <th className="px-2 py-1">长度</th>
                    <th className="px-2 py-1">左</th>
                    <th className="px-2 py-1">右</th>
                    <th className="px-2 py-1">左（字符）</th>
                    <th className="px-2 py-1">右（字符）</th>
                  </tr>
                </thead>
                <tbody>
                  {diff.ranges.map((range) => (
                    <tr key={`${range.start}-${range.length}`} className="border-t">
                      <td className="px-2 py-1 font-mono">0x{range.start.toString(16)}</td>
                      <td className="px-2 py-1">{range.length}</td>
                      <td className="px-2 py-1 font-mono text-muted-foreground">{range.left.slice(0, 96)}</td>
                      <td className="px-2 py-1 font-mono text-muted-foreground">{range.right.slice(0, 96)}</td>
                      <td className="px-2 py-1 font-mono">{asciiOf(range.left.slice(0, 96))}</td>
                      <td className="px-2 py-1 font-mono">{asciiOf(range.right.slice(0, 96))}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : null}
          <p className="text-xs text-muted-foreground">
            相距 8 字节以内的差异会合并成一段，避免一次改字被拆成几十行。超过 200 段只显示前 200 段。
          </p>
        </div>
      ) : null}
    </div>
  );
}
