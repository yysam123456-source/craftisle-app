"use client";

/** Split one audio file into segments at cue points from a chapter list. */

import { useMemo, useState } from "react";
import { FileDropShell } from "@/components/tools/shells/FileDropShell";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { useDecodedAudio } from "@/components/tools/audio/useDecodedAudio";
import { downloadBlob } from "@/lib/tools-kit/download";
import { encodeWav, formatDuration } from "@/lib/tools-kit/wav";
import { fillEnds, parseChapterText } from "@/lib/tools-kit/podcast-chapters";
import { splitByCues, totalMs, type Segment } from "@/lib/tools-kit/cue-split";
import { MAX_BYTES } from "@/lib/tools-kit/types";

const SAMPLE = `00:00 开场
02:30 第一段
07:10 听众提问`;

export default function CueAudioSplitterTool() {
  return (
    <FileDropShell
      accept="audio/*,.mp3,.wav,.m4a,.aac,.ogg,.flac"
      maxBytes={MAX_BYTES.audio}
      maxFiles={1}
      instructions="放一个音频，再粘一份时间点清单，按清单切成多个 WAV。切点落在最近的采样帧上，不会累积误差。"
      renderResult={(files, { clear }) => <Splitter file={files[0]} clear={clear} />}
    />
  );
}

function Splitter({ file, clear }: { file: File; clear: () => void }) {
  const { audio, loading, error } = useDecodedAudio(file);
  const [text, setText] = useState(SAMPLE);
  const [pad, setPad] = useState("0");
  const [done, setDone] = useState<Segment[]>([]);

  const parsed = useMemo(() => parseChapterText(text), [text]);
  const duration = audio ? totalMs(audio) : 0;

  const build = () => {
    if (!audio) return;
    const chapters = fillEnds(parsed.chapters, duration);
    setDone(splitByCues(audio, chapters, { padMs: Number(pad) || 0 }));
  };

  return (
    <div className="space-y-4">
      <p className="text-sm text-muted-foreground">
        {file.name}
        {audio ? ` · ${formatDuration(duration / 1000)} · ${audio.sampleRate} Hz · ${audio.channels.length} 声道` : " · 解码中"}
      </p>
      {loading ? <p className="text-sm">正在本机解码…</p> : null}
      {error ? <p className="text-sm text-destructive">{error}</p> : null}

      <div className="grid gap-4 sm:grid-cols-[2fr_1fr]">
        <div className="space-y-2">
          <Label htmlFor="chapters">时间点清单（每行「分:秒 标题」，最后一段自动延伸到结尾）</Label>
          <Textarea id="chapters" value={text} onChange={(event) => setText(event.target.value)} rows={8} />
        </div>
        <div className="space-y-3">
          <div className="space-y-2">
            <Label htmlFor="pad">每段前后留白（毫秒）</Label>
            <Input id="pad" value={pad} onChange={(event) => setPad(event.target.value)} inputMode="numeric" />
          </div>
          <p className="text-xs text-muted-foreground">
            解析到 {parsed.chapters.length} 条
            {parsed.warnings.length > 0 ? `，${parsed.warnings.length} 条提示` : ""}
          </p>
          <Button onClick={build} disabled={!audio}>
            切分
          </Button>
        </div>
      </div>

      {parsed.warnings.length > 0 ? (
        <ul className="list-disc pl-5 text-xs text-amber-600">
          {parsed.warnings.slice(0, 5).map((line) => (
            <li key={line}>{line}</li>
          ))}
        </ul>
      ) : null}

      {done.length > 0 ? (
        <div className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-sm text-muted-foreground">切成 {done.length} 段，共 {formatDuration(done.reduce((sum, item) => sum + item.audio.channels[0].length / item.audio.sampleRate, 0))}</p>
            <Button
              variant="outline"
              onClick={() => {
                done.forEach((segment, index) => {
                  window.setTimeout(() => {
                    downloadBlob(
                      new Blob([encodeWav(segment.audio, 16) as unknown as BlobPart], { type: "audio/wav" }),
                      `${segment.name}.wav`,
                    );
                  }, index * 400);
                });
              }}
            >
              全部下载
            </Button>
          </div>
          <ul className="space-y-1 text-sm">
            {done.map((segment) => (
              <li key={segment.name} className="flex items-center justify-between gap-2 rounded border px-3 py-2">
                <span className="truncate">{segment.name}</span>
                <span className="text-xs text-muted-foreground tabular-nums">
                  {formatDuration((segment.endMs - segment.startMs) / 1000)}
                </span>
                <Button
                  size="sm"
                  variant="ghost"
                  onClick={() =>
                    downloadBlob(new Blob([encodeWav(segment.audio, 16) as unknown as BlobPart], { type: "audio/wav" }), `${segment.name}.wav`)
                  }
                >
                  下载
                </Button>
              </li>
            ))}
          </ul>
        </div>
      ) : null}

      <button type="button" className="text-sm underline" onClick={clear}>
        换一个文件
      </button>
    </div>
  );
}
