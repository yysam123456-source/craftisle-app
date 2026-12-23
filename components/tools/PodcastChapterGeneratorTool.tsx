"use client";

/**
 * Build a chapter list in the three formats a podcast actually needs: show
 * notes, ffmetadata, and ID3 CHAP frames written into the MP3 itself.
 */

import { useMemo, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { downloadBlob, downloadText } from "@/lib/tools-kit/download";
import { fillEnds, formatStamp, parseChapterText, toFfmetadata, toJson, toShowNotes } from "@/lib/tools-kit/podcast-chapters";
import { writeId3WithChapters } from "@/lib/tools-kit/id3";

const SAMPLE = `00:00 开场与本周主题
02:15 嘉宾背景
11:40 为什么浏览器内处理
24:05 成本结构
38:20 听众提问
45:00 收尾`;

export default function PodcastChapterGeneratorTool() {
  const [text, setText] = useState(SAMPLE);
  const [title, setTitle] = useState("");
  const [artist, setArtist] = useState("");
  const [durationMs, setDurationMs] = useState<number | null>(null);
  const [audioName, setAudioName] = useState<string | null>(null);
  const [bytes, setBytes] = useState<Uint8Array | null>(null);
  const [error, setError] = useState<string | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);

  const parsed = useMemo(() => parseChapterText(text), [text]);
  const chapters = useMemo(() => fillEnds(parsed.chapters, durationMs ?? undefined), [parsed, durationMs]);

  const onAudio = async (file: File) => {
    setError(null);
    setAudioName(file.name);
    try {
      const buffer = await file.arrayBuffer();
      setBytes(new Uint8Array(buffer));
      const AudioCtor: typeof AudioContext =
        window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      const ctx = new AudioCtor();
      const audio = await ctx.decodeAudioData(buffer.slice(0));
      void ctx.close();
      setDurationMs(audio.duration * 1000);
    } catch {
      setBytes(null);
      setDurationMs(null);
      setError("这个文件解码不出时长（ID3 章节只能写进 MP3，其他格式请只导出 ffmetadata）。");
    }
  };

  const tagged = useMemo(() => {
    if (!bytes) return null;
    try {
      return writeId3WithChapters(bytes, { title, artist }, chapters);
    } catch {
      return null;
    }
  }, [bytes, title, artist, chapters]);

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader>
          <CardTitle>章节清单</CardTitle>
        </CardHeader>
        <CardContent className="grid gap-4 sm:grid-cols-[2fr_1fr]">
          <div className="space-y-2">
            <Label htmlFor="chapters">每行「分:秒 标题」，也接受 时:分:秒</Label>
            <Textarea id="chapters" value={text} onChange={(event) => setText(event.target.value)} rows={10} />
            <p className="text-xs text-muted-foreground">
              解析到 {parsed.chapters.length} 条 · 首章 {chapters[0] ? formatStamp(chapters[0].startMs) : "—"} · 末章结束{" "}
              {chapters.length > 0 ? formatStamp(chapters[chapters.length - 1].endMs) : "—"}
            </p>
          </div>
          <div className="space-y-3">
            <div className="space-y-2">
              <Label htmlFor="title">节目名（写入标签）</Label>
              <Input id="title" value={title} onChange={(event) => setTitle(event.target.value)} placeholder="第 12 期" />
            </div>
            <div className="space-y-2">
              <Label htmlFor="artist">作者</Label>
              <Input id="artist" value={artist} onChange={(event) => setArtist(event.target.value)} placeholder="Craftisle" />
            </div>
            <div className="space-y-2">
              <Label>音频文件（可选，用来算总时长并写章节帧）</Label>
              <input
                ref={inputRef}
                type="file"
                accept=".mp3,audio/mpeg,audio/*"
                className="text-xs"
                onChange={(event) => {
                  const file = event.target.files?.[0];
                  if (file) void onAudio(file);
                }}
              />
              {audioName ? (
                <p className="text-xs text-muted-foreground">
                  {audioName}
                  {durationMs ? ` · ${formatStamp(durationMs, "hhmmss")}` : ""}
                </p>
              ) : null}
            </div>
          </div>
        </CardContent>
      </Card>

      {parsed.warnings.length > 0 ? (
        <ul className="list-disc pl-5 text-xs text-amber-600">
          {parsed.warnings.slice(0, 6).map((line) => (
            <li key={line}>{line}</li>
          ))}
        </ul>
      ) : null}
      {error ? <p className="text-sm text-destructive">{error}</p> : null}

      <Card>
        <CardHeader>
          <CardTitle>导出</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="flex flex-wrap gap-2">
            <Button variant="outline" onClick={() => downloadText(toShowNotes(chapters), "chapters.txt")}>
              节目简介文本
            </Button>
            <Button variant="outline" onClick={() => downloadText(toFfmetadata(chapters, { title, artist }), "chapters.ffmetadata")}>
              ffmetadata
            </Button>
            <Button variant="outline" onClick={() => downloadText(toJson(chapters), "chapters.json")}>
              JSON
            </Button>
            <Button
              disabled={!tagged}
              onClick={() => {
                if (!tagged) return;
                const name = (audioName ?? "episode.mp3").replace(/\.[^.]+$/, "");
                downloadBlob(new Blob([tagged as unknown as BlobPart], { type: "audio/mpeg" }), `${name}-chapters.mp3`);
              }}
            >
              写入章节的 MP3
            </Button>
          </div>

          <div className="max-h-60 overflow-auto rounded-lg border p-3 font-mono text-xs whitespace-pre">
            {toShowNotes(chapters) || "还没有章节"}
          </div>
          <p className="text-xs text-muted-foreground">
            ffmetadata 用法：<code>ffmpeg -i in.mp3 -i chapters.ffmetadata -map_metadata 1 -codec copy out.mp3</code>。不装 ffmpeg
            就用「写入章节的 MP3」，它在 ID3v2.4 里写 CHAP/CTOC 帧，Apple Podcasts、Overcast 与 Pocket Casts 都能读。
          </p>
        </CardContent>
      </Card>
    </div>
  );
}
