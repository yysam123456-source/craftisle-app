"use client";

/** Reverse audio, sample-exact. */

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { FileDropShell } from "@/components/tools/shells/FileDropShell";
import { AudioPreview } from "@/components/tools/audio/AudioPreview";
import { useDecodedAudio } from "@/components/tools/audio/useDecodedAudio";
import { durationSeconds, formatDuration, type AudioData } from "@/lib/tools-kit/wav";
import { reverse } from "@/lib/tools-kit/audio-edit";
import { MAX_BYTES } from "@/lib/tools-kit/types";

export default function AudioReverserTool() {
  return (
    <FileDropShell
      accept="audio/*,.mp3,.wav,.m4a,.aac,.ogg,.flac"
      maxBytes={MAX_BYTES.audio}
      maxFiles={1}
      instructions="把整段音频倒过来播放。常用于找隐藏信息、做反向混响铺底、检查一段旋律的镜像走向。输出 16 位 WAV。"
      renderResult={(files, { clear }) => <Reverser file={files[0]} clear={clear} />}
    />
  );
}

function Reverser({ file, clear }: { file: File; clear: () => void }) {
  const { audio, loading, error } = useDecodedAudio(file);
  const [done, setDone] = useState<AudioData | null>(null);

  return (
    <div className="space-y-4">
      <div className="text-sm text-muted-foreground">
        {file.name} · {(file.size / 1024 / 1024).toFixed(2)} MB
      </div>
      {loading ? <p className="text-sm">正在本机解码…</p> : null}
      {error ? <p className="text-sm text-destructive">{error}</p> : null}

      {audio ? (
        <div className="space-y-3 rounded-lg border p-4 text-sm">
          <p className="tabular-nums">
            {formatDuration(durationSeconds(audio))} · {audio.sampleRate} Hz · {audio.channels.length} 声道
          </p>
          <p className="text-xs text-muted-foreground">
            倒放只搬动采样位置，不改音量也不重采样；解码时的有损格式（MP3）无法完全还原原始波形，输出统一为 WAV。
          </p>
          <div className="flex flex-wrap gap-2">
            <Button type="button" onClick={() => setDone(reverse(audio))}>
              倒放
            </Button>
            <Button type="button" variant="outline" onClick={clear}>
              换一个文件
            </Button>
          </div>
        </div>
      ) : null}

      {done ? <AudioPreview audio={done} filename={`${file.name.replace(/\.[^.]+$/, "")}-reversed.wav`} /> : null}
    </div>
  );
}
