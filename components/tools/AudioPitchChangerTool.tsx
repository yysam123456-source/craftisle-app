"use client";

/** Transpose a take by semitones, keeping the running time. */

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { FileDropShell } from "@/components/tools/shells/FileDropShell";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useDecodedAudio } from "@/components/tools/audio/useDecodedAudio";
import { downloadBlob } from "@/lib/tools-kit/download";
import { pitchShift } from "@/lib/tools-kit/stretch";
import { durationSeconds, encodeWav, formatDuration } from "@/lib/tools-kit/wav";
import { MAX_BYTES } from "@/lib/tools-kit/types";

export default function AudioPitchChangerTool() {
  return (
    <FileDropShell
      accept="audio/*,.wav,.mp3,.m4a,.aac,.ogg,.flac"
      maxBytes={MAX_BYTES.audio}
      maxFiles={1}
      instructions="移调不改时长：±12 个半音之内。给和声找调、给素材改调、把嗓音压低一点而不拖慢语速。"
      renderResult={(files, { clear }) => <Shifter file={files[0]} clear={clear} />}
    />
  );
}

function Shifter({ file, clear }: { file: File; clear: () => void }) {
  const { audio, loading, error } = useDecodedAudio(file);
  const [semitones, setSemitones] = useState("2");
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<{ blob: Blob; url: string; name: string; seconds: number } | null>(null);

  const run = () => {
    if (!audio) return;
    setBusy(true);
    window.setTimeout(() => {
      try {
        const value = Math.min(12, Math.max(-12, Number(semitones) || 0));
        const output = Math.abs(value) < 0.01 ? audio : pitchShift(audio, value);
        const bytes = encodeWav(output, 16);
        const blob = new Blob([bytes as unknown as BlobPart], { type: "audio/wav" });
        setResult({
          blob,
          url: URL.createObjectURL(blob),
          name: `${file.name.replace(/\.[^.]+$/, "")}-${value > 0 ? "up" : "down"}${Math.abs(value)}st.wav`,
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
        {audio ? ` · ${formatDuration(durationSeconds(audio))} · ${audio.sampleRate} Hz` : " · 解码中"}
      </p>
      {loading ? <p className="text-sm">正在本机解码…</p> : null}
      {error ? <p className="text-sm text-destructive">{error}</p> : null}

      <div className="grid gap-4 sm:grid-cols-[12rem_auto] sm:items-end">
        <div className="space-y-2">
          <Label htmlFor="st">半音（−12 到 +12）</Label>
          <Input id="st" value={semitones} onChange={(event) => setSemitones(event.target.value)} inputMode="numeric" />
        </div>
        <Button onClick={run} disabled={busy || !audio}>
          {busy ? "正在移调…" : "移调"}
        </Button>
      </div>

      <div className="flex flex-wrap gap-2">
        {["-12", "-5", "-2", "2", "5", "7", "12"].map((preset) => (
          <Button key={preset} size="sm" variant="outline" onClick={() => setSemitones(preset)}>
            {Number(preset) > 0 ? `+${preset}` : preset}
          </Button>
        ))}
      </div>

      <p className="text-xs text-muted-foreground">
        先重采样改变音高，再用 WSOLA 把时长拉回原长。超过 ±5 个半音，人声会开始有共振峰偏移（像卡通音），要更自然就得用共振峰保持的算法，那就不是纯前端能做到的了。
      </p>

      {result ? (
        <div className="space-y-2 rounded-lg border p-3">
          <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
            <span>输出 {formatDuration(result.seconds)}（与原长一致）</span>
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
