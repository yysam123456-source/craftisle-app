"use client";

/** Change tempo, keep pitch: WSOLA over the decoded PCM. */

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { FileDropShell } from "@/components/tools/shells/FileDropShell";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useDecodedAudio } from "@/components/tools/audio/useDecodedAudio";
import { downloadBlob } from "@/lib/tools-kit/download";
import { timeStretch } from "@/lib/tools-kit/stretch";
import { durationSeconds, encodeWav, formatDuration } from "@/lib/tools-kit/wav";
import { MAX_BYTES } from "@/lib/tools-kit/types";

export default function AudioSpeedChangerTool() {
  return (
    <FileDropShell
      accept="audio/*,.wav,.mp3,.m4a,.aac,.ogg,.flac"
      maxBytes={MAX_BYTES.audio}
      maxFiles={1}
      instructions="改速度不改音高：0.5 倍变慢、2 倍变快，音调保持在原调。用于播客提速、配乐对时长、语言学习放慢。"
      renderResult={(files, { clear }) => <Changer file={files[0]} clear={clear} />}
    />
  );
}

function Changer({ file, clear }: { file: File; clear: () => void }) {
  const { audio, loading, error } = useDecodedAudio(file);
  const [rate, setRate] = useState("1.25");
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<{ blob: Blob; url: string; name: string; seconds: number } | null>(null);

  const run = () => {
    if (!audio) return;
    setBusy(true);
    window.setTimeout(() => {
      try {
        const value = Math.min(4, Math.max(0.25, Number(rate) || 1));
        const output = Math.abs(value - 1) < 0.001 ? audio : timeStretch(audio, value);
        const bytes = encodeWav(output, 16);
        const blob = new Blob([bytes as unknown as BlobPart], { type: "audio/wav" });
        setResult({
          blob,
          url: URL.createObjectURL(blob),
          name: `${file.name.replace(/\.[^.]+$/, "")}-${value}x.wav`,
          seconds: durationSeconds(output),
        });
      } finally {
        setBusy(false);
      }
    }, 20);
  };

  return (
    <div className="space-y-4">
      <p className="text-sm text-muted-foreground">
        {file.name}
        {audio ? ` · 原长 ${formatDuration(durationSeconds(audio))} · ${audio.sampleRate} Hz` : " · 解码中"}
      </p>
      {loading ? <p className="text-sm">正在本机解码…</p> : null}
      {error ? <p className="text-sm text-destructive">{error}</p> : null}

      <div className="grid gap-4 sm:grid-cols-[12rem_auto] sm:items-end">
        <div className="space-y-2">
          <Label htmlFor="rate">速度倍率（0.25–4）</Label>
          <Input id="rate" value={rate} onChange={(event) => setRate(event.target.value)} inputMode="decimal" />
        </div>
        <Button onClick={run} disabled={busy || !audio}>
          {busy ? "正在处理…" : "变速"}
        </Button>
      </div>

      <div className="flex flex-wrap gap-2">
        {["0.75", "0.9", "1.1", "1.25", "1.5", "2"].map((preset) => (
          <Button key={preset} size="sm" variant="outline" onClick={() => setRate(preset)}>
            {preset}×
          </Button>
        ))}
      </div>

      <p className="text-xs text-muted-foreground">
        用的是波形相似度重叠相加（WSOLA），不是简单重采样，所以音高不变。倍率拉得越远，瞬态（鼓点、击掌）糊得越明显；超过 2 倍建议分段处理。
      </p>

      {result ? (
        <div className="space-y-2 rounded-lg border p-3">
          <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
            <span>输出 {formatDuration(result.seconds)}</span>
            <Button size="sm" onClick={() => downloadBlob(result.blob, result.name)}>
              下载 WAV
            </Button>
          </div>
          <audio controls src={result.url} className="w-full" />
        </div>
      ) : null}

      <button type="button" className="text-sm underline" onClick={clear}>
        换一个文件
      </button>
    </div>
  );
}
