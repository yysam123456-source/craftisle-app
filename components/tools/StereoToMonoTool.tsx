"use client";

/** Stereo → mono downmix, with a warning when the two channels cancel. */

import { useMemo, useState } from "react";
import { Button } from "@/components/ui/button";
import { FileDropShell } from "@/components/tools/shells/FileDropShell";
import { AudioPreview } from "@/components/tools/audio/AudioPreview";
import { useDecodedAudio } from "@/components/tools/audio/useDecodedAudio";
import { durationSeconds, formatDuration, peakLevel, peakToDb, type AudioData } from "@/lib/tools-kit/wav";
import { toMono } from "@/lib/tools-kit/audio-edit";
import { MAX_BYTES } from "@/lib/tools-kit/types";

export default function StereoToMonoTool() {
  return (
    <FileDropShell
      accept="audio/*,.mp3,.wav,.m4a,.aac,.ogg,.flac"
      maxBytes={MAX_BYTES.audio}
      maxFiles={1}
      instructions="把立体声混成单声道，用在只放得下一条音轨的场合（广播、电话、车内广播）。左右相加取平均，输出 16 位 WAV。"
      renderResult={(files, { clear }) => <Converter file={files[0]} clear={clear} />}
    />
  );
}

function Converter({ file, clear }: { file: File; clear: () => void }) {
  const { audio, loading, error } = useDecodedAudio(file);
  const [done, setDone] = useState<AudioData | null>(null);

  const stats = useMemo(() => {
    if (!audio) return null;
    const perChannel = audio.channels.map((channel) => peakToDb(peakLevel({ sampleRate: audio.sampleRate, channels: [channel] })));
    return { perChannel, sum: audio.channels[0].length };
  }, [audio]);

  // Identical-but-inverted channels average to silence; catching this before the
  // user exports saves an hour of "why is my file empty".
  const cancellation = useMemo(() => {
    if (!audio || audio.channels.length < 2) return false;
    const left = audio.channels[0];
    const right = audio.channels[1];
    let diff = 0;
    let total = 0;
    for (let index = 0; index < left.length; index += 1) {
      const sum = left[index] + right[index];
      diff += Math.abs(sum);
      total += Math.abs(left[index]) + Math.abs(right[index]);
    }
    return total > 0 && diff / total < 0.05;
  }, [audio]);

  return (
    <div className="space-y-4">
      <div className="text-sm text-muted-foreground">
        {file.name} · {(file.size / 1024 / 1024).toFixed(2)} MB
      </div>

      {loading ? <p className="text-sm">正在本机解码…</p> : null}
      {error ? <p className="text-sm text-destructive">{error}</p> : null}

      {audio && stats ? (
        <div className="space-y-3 rounded-lg border p-4 text-sm">
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
            <div>
              <div className="text-xs text-muted-foreground">时长</div>
              <div className="font-medium tabular-nums">{formatDuration(durationSeconds(audio))}</div>
            </div>
            <div>
              <div className="text-xs text-muted-foreground">采样率</div>
              <div className="font-medium tabular-nums">{audio.sampleRate} Hz</div>
            </div>
            <div>
              <div className="text-xs text-muted-foreground">声道</div>
              <div className="font-medium">{audio.channels.length}</div>
            </div>
          </div>
          <p className="text-xs text-muted-foreground">
            每声道峰值：{stats.perChannel.map((db, index) => `${index === 0 ? "左" : index === 1 ? "右" : `声道${index + 1}`} ${Number.isFinite(db) ? `${db.toFixed(1)} dBFS` : "静音"}`).join(" · ")}
          </p>
          {audio.channels.length === 1 ? (
            <p className="text-sm">这个文件本来就是单声道，直接下载即可。</p>
          ) : null}
          {cancellation ? (
            <p className="text-sm text-amber-600">
              左右声道近乎反相：按平均混音会几乎变成静音。这类文件通常是相位接反，先修正相位再混音更合适。
            </p>
          ) : null}
          <div className="flex flex-wrap gap-2">
            <Button type="button" onClick={() => setDone(toMono(audio))}>
              混成单声道
            </Button>
            <Button type="button" variant="outline" onClick={clear}>
              换一个文件
            </Button>
          </div>
        </div>
      ) : null}

      {done ? (
        <AudioPreview audio={done} filename={`${file.name.replace(/\.[^.]+$/, "")}-mono.wav`} />
      ) : null}
    </div>
  );
}
