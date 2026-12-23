"use client";

/** Re-wrap decoded audio as uncompressed WAV or AIFF at 16 or 24 bit. */

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { FileDropShell } from "@/components/tools/shells/FileDropShell";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useDecodedAudio } from "@/components/tools/audio/useDecodedAudio";
import { downloadBlob } from "@/lib/tools-kit/download";
import { encodeAiff } from "@/lib/tools-kit/aiff";
import { durationSeconds, encodeWav, formatDuration } from "@/lib/tools-kit/wav";
import { MAX_BYTES } from "@/lib/tools-kit/types";

type Target = "wav16" | "wav24" | "aiff16" | "aiff24";

export default function LosslessAudioConverterTool() {
  return (
    <FileDropShell
      accept="audio/*,.mp3,.wav,.m4a,.aac,.ogg,.flac,.aiff,.aif"
      maxBytes={MAX_BYTES.audio}
      maxFiles={1}
      instructions="把任意能解码的音频重新封装成无压缩 WAV 或 AIFF，16 或 24 位。输入如果是 MP3，转出来不会变好，只是不再二次损伤。"
      renderResult={(files, { clear }) => <Converter file={files[0]} clear={clear} />}
    />
  );
}

function Converter({ file, clear }: { file: File; clear: () => void }) {
  const { audio, loading, error } = useDecodedAudio(file);
  const [target, setTarget] = useState<Target>("wav24");
  const [prepared, setPrepared] = useState<{ blob: Blob; name: string; url: string; size: number } | null>(null);

  const run = () => {
    if (!audio) return;
    const bitDepth: 16 | 24 = target.endsWith("24") ? 24 : 16;
    const base = file.name.replace(/\.[^.]+$/, "");
    if (target.startsWith("wav")) {
      const bytes = encodeWav(audio, bitDepth);
      const blob = new Blob([bytes as unknown as BlobPart], { type: "audio/wav" });
      setPrepared({ blob, name: `${base}-${bitDepth}bit.wav`, url: URL.createObjectURL(blob), size: blob.size });
    } else {
      const bytes = encodeAiff(audio, bitDepth);
      const blob = new Blob([bytes as unknown as BlobPart], { type: "audio/aiff" });
      setPrepared({ blob, name: `${base}-${bitDepth}bit.aiff`, url: URL.createObjectURL(blob), size: blob.size });
    }
  };

  return (
    <div className="space-y-4">
      <p className="text-sm text-muted-foreground">
        {file.name}
        {audio
          ? ` · ${formatDuration(durationSeconds(audio))} · ${audio.sampleRate} Hz · ${audio.channels.length} 声道 · ${file.type || "未知类型"}`
          : " · 解码中"}
      </p>
      {loading ? <p className="text-sm">正在本机解码…</p> : null}
      {error ? <p className="text-sm text-destructive">{error}</p> : null}

      {audio ? (
        <>
          <div className="grid gap-4 sm:grid-cols-[16rem_auto] sm:items-end">
            <div className="space-y-2">
              <Label>目标格式</Label>
              <Select value={target} onValueChange={(value) => setTarget(value as Target)}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="wav16">WAV · 16 位 PCM</SelectItem>
                  <SelectItem value="wav24">WAV · 24 位 PCM</SelectItem>
                  <SelectItem value="aiff16">AIFF · 16 位（Pro Tools 偏好）</SelectItem>
                  <SelectItem value="aiff24">AIFF · 24 位</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <Button onClick={run}>转换</Button>
          </div>
          <p className="text-xs text-muted-foreground">
            采样率保持 {audio.sampleRate} Hz 不变。输出约{" "}
            {(((audio.channels[0]?.length ?? 0) * audio.channels.length * (target.endsWith("24") ? 3 : 2)) / 1024 / 1024).toFixed(1)} MB。
            AIFF 与 WAV 都能被任何剪辑软件直接读，AIFF 是 Pro Tools 的默认交换格式。
          </p>
        </>
      ) : null}

      {prepared ? (
        <div className="space-y-2 rounded-lg border p-3">
          <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
            <span className="font-medium">{prepared.name}</span>
            <Button size="sm" onClick={() => downloadBlob(prepared.blob, prepared.name)}>
              下载 {(prepared.size / 1024 / 1024).toFixed(1)} MB
            </Button>
          </div>
          <audio controls src={prepared.url} className="w-full" />
        </div>
      ) : null}

      <button type="button" className="text-sm underline" onClick={clear}>
        换一个文件
      </button>
    </div>
  );
}
