"use client";

/** Remove names, tool strings and XMP from an MP4 without re-encoding it. */

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { FileDropShell } from "@/components/tools/shells/FileDropShell";
import { downloadBlob } from "@/lib/tools-kit/download";
import { mp4Info, stripMp4Metadata, type Mp4Info } from "@/lib/tools-kit/mp4";
import { fmtBytes } from "@/lib/tools-kit/format";
import { MAX_BYTES } from "@/lib/tools-kit/types";

export default function VideoMetadataCleanerTool() {
  return (
    <FileDropShell
      accept="video/mp4,video/quicktime,.mp4,.mov,.m4v"
      maxBytes={MAX_BYTES.audio}
      maxFiles={1}
      instructions="剥掉 MP4/MOV 里的元数据（设备名、软件名、创建时间、XMP）。只重建容器盒子，视频与音频样本一个字节都不动，所以不降画质、瞬间完成。"
      renderResult={(files, { clear }) => <Cleaner file={files[0]} clear={clear} />}
    />
  );
}

function Cleaner({ file, clear }: { file: File; clear: () => void }) {
  const [info, setInfo] = useState<Mp4Info | null>(null);
  const [result, setResult] = useState<{ blob: Blob; name: string; saved: number; removed: string[] } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const inspect = async () => {
    setBusy(true);
    setError(null);
    try {
      const bytes = new Uint8Array(await file.arrayBuffer());
      setInfo(mp4Info(bytes));
      const stripped = stripMp4Metadata(bytes);
      const blob = new Blob([stripped.bytes as unknown as BlobPart], { type: file.type || "video/mp4" });
      setResult({
        blob,
        name: `${file.name.replace(/\.[^.]+$/, "")}-clean.mp4`,
        saved: bytes.length - stripped.bytes.length,
        removed: stripped.removed.map((box) => box.type),
      });
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "处理失败。");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-4">
      <p className="text-sm text-muted-foreground">
        {file.name} · {fmtBytes(file.size)}
      </p>

      <Button onClick={inspect} disabled={busy}>
        {busy ? "正在读盒子…" : "检查并清除"}
      </Button>
      {error ? <p className="text-sm text-destructive">{error}</p> : null}

      {info ? (
        <div className="rounded-lg border p-3 text-sm">
          <div className="grid gap-1 sm:grid-cols-2">
            <span>主品牌：{info.majorBrand || "未知"}</span>
            <span>兼容：{info.compatibleBrands.join(", ") || "—"}</span>
            <span>时长：{info.durationSeconds ? `${info.durationSeconds.toFixed(2)} 秒` : "读不到"}</span>
            <span>创建时间：{info.created ?? "未写"}</span>
            <span className="sm:col-span-2">顶层盒子：{info.topLevel.join(" / ")}</span>
          </div>
          {Object.keys(info.tags).length ? (
            <div className="mt-2 border-t pt-2">
              <div className="text-xs text-muted-foreground">找到的元数据</div>
              <ul className="mt-1 space-y-1">
                {Object.entries(info.tags).map(([key, value]) => (
                  <li key={key}>
                    <span className="font-mono text-xs">{key}</span> = {value}
                  </li>
                ))}
              </ul>
            </div>
          ) : (
            <p className="mt-2 border-t pt-2 text-xs text-muted-foreground">没有 udta/meta 元数据块，这个文件本来就干净。</p>
          )}
        </div>
      ) : null}

      {result ? (
        <div className="space-y-2 rounded-lg border p-3">
          <p className="text-sm">
            移除了 {result.removed.length ? result.removed.join("、") : "0 个盒子"}，文件小 {fmtBytes(Math.max(0, result.saved))}。
          </p>
          <Button size="sm" onClick={() => downloadBlob(result.blob, result.name)}>
            下载清理后的文件
          </Button>
          <p className="text-xs text-muted-foreground">
            只改了容器结构：样本数据、码率、时长、关键帧位置都没变。如果播放器仍显示旧信息，那是它读的缓存。
          </p>
        </div>
      ) : null}

      <button type="button" className="text-sm underline" onClick={clear}>
        换一个文件
      </button>
    </div>
  );
}
