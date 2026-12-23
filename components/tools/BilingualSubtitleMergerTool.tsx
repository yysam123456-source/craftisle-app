"use client";

/** Merge two subtitle files (one per language) into a single bilingual track. */

import { useEffect, useState } from "react";
import { FileDropShell } from "@/components/tools/shells/FileDropShell";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { downloadText } from "@/lib/tools-kit/download";
import { detectFormat, mergeBilingual, parseSubtitles, serializeSubtitles, type SubtitleFormat } from "@/lib/tools-kit/subtitle";
import { MAX_BYTES } from "@/lib/tools-kit/types";
import type { Cue } from "@/lib/tools-kit/subtitle";

export default function BilingualSubtitleMergerTool() {
  return (
    <FileDropShell
      accept=".srt,.vtt,.txt"
      multiple
      maxFiles={2}
      maxBytes={MAX_BYTES.text}
      instructions="放两个字幕文件：第一个做主语言（决定时间轴），第二个当译文。按重叠对齐，不按行号对齐，所以两边行数不一致也不会错位。"
      renderResult={(files, { clear }) => <Merger files={files.slice(0, 2)} clear={clear} />}
    />
  );
}

function Merger({ files, clear }: { files: File[]; clear: () => void }) {
  const [primary, setPrimary] = useState<Cue[] | null>(null);
  const [secondary, setSecondary] = useState<Cue[] | null>(null);
  const [format, setFormat] = useState<SubtitleFormat>("srt");
  const [primaryFirst, setPrimaryFirst] = useState(true);
  const [keepUnmatched, setKeepUnmatched] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const texts = await Promise.all(files.map((file) => file.text()));
        const parsed = texts.map((text) => parseSubtitles(text, detectFormat(text) ?? undefined));
        const failed = parsed.find((item) => !item.ok);
        if (failed && !failed.ok) {
          if (!cancelled) setError(failed.issues[0]?.message ?? "字幕解析失败。");
          return;
        }
        if (cancelled) return;
        const values = parsed.flatMap((item) => (item.ok ? [item.value] : []));
        setPrimary(values[0] ?? null);
        setSecondary(values[1] ?? null);
        setError(files.length < 2 ? "还需要第二个文件：第一个做主语言，第二个做译文。" : null);
      } catch (cause) {
        if (!cancelled) setError(cause instanceof Error ? cause.message : String(cause));
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [files]);

  const merged = primary && secondary ? mergeBilingual(primary, secondary, { primaryFirst, keepUnmatched }) : null;
  const text = merged ? serializeSubtitles(merged, format) : "";

  return (
    <div className="space-y-4">
      <div className="text-sm text-muted-foreground">
        {files.map((file, index) => (
          <span key={file.name} className="mr-3">
            {index === 0 ? "主：" : "译文："}
            {file.name}
          </span>
        ))}
      </div>
      {error ? <p className="text-sm text-destructive">{error}</p> : null}

      <div className="grid gap-4 sm:grid-cols-3">
        <div className="space-y-2">
          <Label>输出格式</Label>
          <Select value={format} onValueChange={(value) => setFormat(value as SubtitleFormat)}>
            <SelectTrigger>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="srt">SRT</SelectItem>
              <SelectItem value="vtt">WebVTT</SelectItem>
            </SelectContent>
          </Select>
        </div>
        <div className="space-y-2">
          <Label>上下顺序</Label>
          <div className="flex items-center gap-2">
            <Switch checked={primaryFirst} onCheckedChange={setPrimaryFirst} id="order" />
            <span className="text-sm text-muted-foreground">{primaryFirst ? "主语言在上" : "译文在上"}</span>
          </div>
        </div>
        <div className="space-y-2">
          <Label>孤行处理</Label>
          <div className="flex items-center gap-2">
            <Switch checked={keepUnmatched} onCheckedChange={setKeepUnmatched} id="keep" />
            <span className="text-sm text-muted-foreground">{keepUnmatched ? "保留译文多出的行" : "只留主语言的行"}</span>
          </div>
        </div>
      </div>

      {merged ? (
        <>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-sm text-muted-foreground">
              合成 {merged.length} 条
              {primary ? `（主语言 ${primary.length} 条 + 译文 ${secondary?.length ?? 0} 条）` : ""}
            </p>
            <Button onClick={() => downloadText(text, `bilingual.${format === "srt" ? "srt" : "vtt"}`)}>下载双语字幕</Button>
          </div>
          <div className="max-h-72 overflow-auto rounded-lg border">
            <table className="w-full text-sm">
              <thead className="sticky top-0 bg-muted/60 text-xs text-muted-foreground">
                <tr>
                  <th className="p-2 text-left">#</th>
                  <th className="p-2 text-left">时间</th>
                  <th className="p-2 text-left">文本</th>
                </tr>
              </thead>
              <tbody>
                {merged.slice(0, 40).map((cue) => (
                  <tr key={cue.index} className="border-t align-top">
                    <td className="p-2 tabular-nums">{cue.index}</td>
                    <td className="p-2 whitespace-nowrap tabular-nums text-xs text-muted-foreground">
                      {formatMs(cue.startMs)} → {formatMs(cue.endMs)}
                    </td>
                    <td className="p-2 whitespace-pre-line">{cue.text}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      ) : null}

      <button type="button" className="text-sm underline" onClick={clear}>
        换两个文件
      </button>
    </div>
  );
}

function formatMs(ms: number): string {
  const total = Math.max(0, Math.round(ms));
  const minutes = Math.floor(total / 60000);
  const seconds = Math.floor((total % 60000) / 1000);
  const millis = total % 1000;
  return `${String(minutes).padStart(2, "0")}:${String(seconds).padStart(2, "0")}.${String(millis).padStart(3, "0")}`;
}
