"use client";

/** Pull an embedded text track out of an MP4. */

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { FileDropShell } from "@/components/tools/shells/FileDropShell";
import { downloadText } from "@/lib/tools-kit/download";
import { extractTextTracks, type TextExtractResult } from "@/lib/tools-kit/mp4-text";
import { serializeSubtitles, type Cue } from "@/lib/tools-kit/subtitle";
import { MAX_BYTES } from "@/lib/tools-kit/types";

export default function Mp4SubtitleExtractorTool() {
  return (
    <FileDropShell
      accept="video/*,.mp4,.m4v,.mov"
      maxBytes={MAX_BYTES.audio}
      maxFiles={1}
      instructions="从 MP4 里读出内嵌的文本字幕轨（tx3g / text），转成 SRT。视频不解码、不重封装，只取字幕样本。"
      renderResult={(files, { clear }) => <Extractor file={files[0]} clear={clear} />}
    />
  );
}

function Extractor({ file, clear }: { file: File; clear: () => void }) {
  const [result, setResult] = useState<TextExtractResult | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const run = async () => {
    setBusy(true);
    setError(null);
    try {
      const bytes = new Uint8Array(await file.arrayBuffer());
      setResult(extractTextTracks(bytes));
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "读取失败。");
    } finally {
      setBusy(false);
    }
  };

  const toCues = (result: TextExtractResult): Cue[] =>
    result.cues.map((cue, index) => ({ index: index + 1, startMs: cue.startMs, endMs: cue.endMs, text: cue.text }));

  return (
    <div className="space-y-4">
      <p className="text-sm text-muted-foreground">{file.name}</p>
      <Button onClick={run} disabled={busy}>
        {busy ? "正在读轨…" : "读取字幕轨"}
      </Button>
      {error ? <p className="text-sm text-destructive">{error}</p> : null}

      {result ? (
        <div className="space-y-3">
          {result.tracks.length ? (
            <div className="overflow-x-auto rounded-lg border">
              <table className="w-full text-sm">
                <thead className="bg-muted/50 text-xs text-muted-foreground">
                  <tr>
                    <th className="px-2 py-2 text-left">轨号</th>
                    <th className="px-2 py-2 text-left">格式</th>
                    <th className="px-2 py-2 text-left">语言</th>
                    <th className="px-2 py-2 text-right">样本</th>
                  </tr>
                </thead>
                <tbody>
                  {result.tracks.map((track) => (
                    <tr key={track.trackId} className="border-t">
                      <td className="px-2 py-1.5">{track.trackId}</td>
                      <td className="px-2 py-1.5 font-mono text-xs">{track.format}</td>
                      <td className="px-2 py-1.5 text-xs text-muted-foreground">{track.language ?? "—"}</td>
                      <td className="px-2 py-1.5 text-right tabular-nums">{track.sampleCount}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : null}

          {result.warnings.length ? (
            <ul className="list-disc pl-5 text-xs text-amber-600">
              {result.warnings.map((warning) => (
                <li key={warning}>{warning}</li>
              ))}
            </ul>
          ) : null}

          {result.cues.length ? (
            <div className="space-y-2">
              <div className="flex flex-wrap items-center gap-2">
                <Button variant="outline" onClick={() => downloadText(serializeSubtitles(toCues(result), "srt"), file.name.replace(/\.[^.]+$/, "") + ".srt", "text/plain")}>
                  下载 SRT
                </Button>
                <Button variant="outline" onClick={() => downloadText(serializeSubtitles(toCues(result), "vtt"), file.name.replace(/\.[^.]+$/, "") + ".vtt", "text/vtt")}>
                  下载 VTT
                </Button>
                <span className="text-xs text-muted-foreground">{result.cues.length} 条字幕</span>
              </div>
              <div className="max-h-64 overflow-auto rounded-lg border p-2 text-xs">
                {result.cues.slice(0, 60).map((cue, index) => (
                  <div key={`${cue.startMs}-${index}`} className="flex gap-2 border-b py-1 last:border-0">
                    <span className="shrink-0 font-mono text-muted-foreground">{formatClock(cue.startMs)}</span>
                    <span>{cue.text}</span>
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

function formatClock(ms: number): string {
  const total = Math.round(ms / 10) / 100;
  const minutes = Math.floor(total / 60);
  const seconds = Math.floor(total % 60);
  const fraction = Math.round((total - Math.floor(total)) * 100);
  return `${String(minutes).padStart(2, "0")}:${String(seconds).padStart(2, "0")}.${String(fraction).padStart(2, "0")}`;
}
