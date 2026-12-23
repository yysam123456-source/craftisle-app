"use client";

/** Split a stereo file into separate left/right mono files. */

import { useMemo, useState } from "react";
import { Button } from "@/components/ui/button";
import { FileDropShell } from "@/components/tools/shells/FileDropShell";
import { AudioPreview } from "@/components/tools/audio/AudioPreview";
import { useDecodedAudio } from "@/components/tools/audio/useDecodedAudio";
import { durationSeconds, formatDuration, peakLevel, peakToDb, type AudioData } from "@/lib/tools-kit/wav";
import { splitChannels } from "@/lib/tools-kit/audio-edit";
import { MAX_BYTES } from "@/lib/tools-kit/types";

const LABELS = ["左声道", "右声道", "中置", "低音", "环绕左", "环绕右"];

export default function StereoChannelSplitterTool() {
  return (
    <FileDropShell
      accept="audio/*,.mp3,.wav,.m4a,.aac,.ogg,.flac"
      maxBytes={MAX_BYTES.audio}
      maxFiles={1}
      instructions="把多声道音轨拆成一条条独立的单声道文件。做卡拉 OK 去人声、检查单侧声道是否有杂音、或者只取一条话筒轨时用。"
      renderResult={(files, { clear }) => <Splitter file={files[0]} clear={clear} />}
    />
  );
}

function Splitter({ file, clear }: { file: File; clear: () => void }) {
  const { audio, loading, error } = useDecodedAudio(file);
  const [parts, setParts] = useState<AudioData[] | null>(null);

  const levels = useMemo(
    () =>
      audio
        ? audio.channels.map((channel) => peakToDb(peakLevel({ sampleRate: audio.sampleRate, channels: [channel] })))
        : [],
    [audio],
  );

  const base = file.name.replace(/\.[^.]+$/, "");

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
          <ul className="space-y-1 text-xs text-muted-foreground">
            {audio.channels.map((_, index) => (
              <li key={index}>
                {LABELS[index] ?? `声道 ${index + 1}`}：峰值{" "}
                {Number.isFinite(levels[index]) ? `${levels[index].toFixed(1)} dBFS` : "静音（这条轨是空的）"}
              </li>
            ))}
          </ul>
          <div className="flex flex-wrap gap-2">
            <Button type="button" onClick={() => setParts(splitChannels(audio))} disabled={audio.channels.length < 2}>
              {audio.channels.length < 2 ? "已是单声道，无需拆分" : "拆分成单声道文件"}
            </Button>
            <Button type="button" variant="outline" onClick={clear}>
              换一个文件
            </Button>
          </div>
        </div>
      ) : null}

      {parts ? (
        <div className="space-y-4">
          {parts.map((part, index) => (
            <div key={index} className="space-y-2">
              <h3 className="text-sm font-medium">{LABELS[index] ?? `声道 ${index + 1}`}</h3>
              <AudioPreview audio={part} filename={`${base}-${index === 0 ? "L" : index === 1 ? "R" : `ch${index + 1}`}.wav`} />
            </div>
          ))}
        </div>
      ) : null}
    </div>
  );
}
