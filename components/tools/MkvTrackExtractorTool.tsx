"use client";

/** List Matroska tracks and pull text subtitles out of a stream copy. */

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { FileDropShell } from "@/components/tools/shells/FileDropShell";
import { downloadText } from "@/lib/tools-kit/download";
import { extractMkvSubtitles, parseMkv, type MkvInfo } from "@/lib/tools-kit/mkv";
import type { ExtractedCue } from "@/lib/tools-kit/mp4-text";
import { serializeSubtitles, type Cue } from "@/lib/tools-kit/subtitle";
import { MAX_BYTES } from "@/lib/tools-kit/types";

const TRACK_TYPES: Record<number, string> = { 1: "视频", 2: "音频", 3: "复杂", 16: "Logo", 17: "字幕", 18: "按钮" };

export default function MkvTrackExtractorTool() {
  return (
    <FileDropShell
      accept=".mkv,.webm,video/x-matroska,video/webm"
      maxBytes={MAX_BYTES.audio}
      maxFiles={1}
      instructions="列出 MKV/WebM 里的所有轨，并把文本字幕轨（S_TEXT/UTF8、S_TEXT/ASS）导成 SRT。只读 EBML 结构，不解码画面。"
      renderResult={(files, { clear }) => <Extractor file={files[0]} clear={clear} />}
    />
  );
}

function Extractor({ file, clear }: { file: File; clear: () => void }) {
  const [bytes, setBytes] = useState<Uint8Array | null>(null);
  const [info, setInfo] = useState<MkvInfo | null>(null);
  const [cues, setCues] = useState<ExtractedCue[]>([]);
  const [warnings, setWarnings] = useState<string[]>([]);
  const [active, setActive] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);

  const load = async () => {
    setError(null);
    try {
      const buffer = new Uint8Array(await file.arrayBuffer());
      setBytes(buffer);
      const parsed = parseMkv(buffer);
      setInfo(parsed);
      setWarnings(parsed.warnings);
      setCues([]);
      setActive(null);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "读取失败。");
    }
  };

  const pull = (trackNumber: number) => {
    if (!bytes) return;
    const result = extractMkvSubtitles(bytes, trackNumber);
    setCues(result.cues);
    setWarnings(result.warnings);
    setActive(trackNumber);
  };

  const toCues = (list: ExtractedCue[]): Cue[] =>
    list.map((cue, index) => ({ index: index + 1, startMs: cue.startMs, endMs: cue.endMs, text: cue.text }));

  return (
    <div className="space-y-4">
      <p className="text-sm text-muted-foreground">{file.name}</p>
      <Button onClick={load}>
        {info ? "重新读取" : "读取轨道"}
      </Button>
      {error ? <p className="text-sm text-destructive">{error}</p> : null}

      {info ? (
        <div className="space-y-3">
          <p className="text-xs text-muted-foreground">
            时间码精度 {info.timecodeScaleMs} ms · {info.clusters} 个 cluster · {info.tracks.length} 条轨
          </p>
          <div className="overflow-x-auto rounded-lg border">
            <table className="w-full text-sm">
              <thead className="bg-muted/50 text-xs text-muted-foreground">
                <tr>
                  <th className="px-2 py-2 text-left">轨号</th>
                  <th className="px-2 py-2 text-left">类型</th>
                  <th className="px-2 py-2 text-left">编码</th>
                  <th className="px-2 py-2 text-left">语言 / 名称</th>
                  <th className="px-2 py-2" />
                </tr>
              </thead>
              <tbody>
                {info.tracks.map((track) => {
                  const text = /^S_(TEXT|VOBSUB)\//i.test(track.codec);
                  return (
                    <tr key={track.number} className="border-t">
                      <td className="px-2 py-1.5">{track.number}</td>
                      <td className="px-2 py-1.5 text-xs">{TRACK_TYPES[track.type] ?? `类型 ${track.type}`}</td>
                      <td className="px-2 py-1.5 font-mono text-xs">{track.codec || "—"}</td>
                      <td className="px-2 py-1.5 text-xs text-muted-foreground">{[track.language, track.name].filter(Boolean).join(" · ") || "—"}</td>
                      <td className="px-2 py-1.5 text-right">
                        {text ? (
                          <Button size="sm" variant={active === track.number ? "default" : "outline"} onClick={() => pull(track.number)}>
                            提取字幕
                          </Button>
                        ) : null}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {warnings.length ? (
            <ul className="list-disc pl-5 text-xs text-amber-600">
              {warnings.map((warning) => (
                <li key={warning}>{warning}</li>
              ))}
            </ul>
          ) : null}

          {cues.length ? (
            <div className="space-y-2">
              <div className="flex flex-wrap items-center gap-2">
                <Button
                  variant="outline"
                  onClick={() => downloadText(serializeSubtitles(toCues(cues), "srt"), `${file.name.replace(/\.[^.]+$/, "")}-track${active}.srt`, "text/plain")}
                >
                  下载 SRT
                </Button>
                <span className="text-xs text-muted-foreground">{cues.length} 条字幕</span>
              </div>
              <div className="max-h-64 overflow-auto rounded-lg border p-2 text-xs">
                {cues.slice(0, 60).map((cue, index) => (
                  <div key={`${cue.startMs}-${index}`} className="flex gap-2 border-b py-1 last:border-0">
                    <span className="shrink-0 font-mono text-muted-foreground">{(cue.startMs / 1000).toFixed(2)}s</span>
                    <span className="whitespace-pre-line">{cue.text}</span>
                  </div>
                ))}
              </div>
            </div>
          ) : null}
        </div>
      ) : null}

      <button type="button" className="text-sm underline" onClick={clear}>
        换一个文件
      </button>
    </div>
  );
}
