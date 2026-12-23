"use client";

/** Spectral-gate noise reduction, computed locally over the decoded PCM. */

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { FileDropShell } from "@/components/tools/shells/FileDropShell";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useDecodedAudio } from "@/components/tools/audio/useDecodedAudio";
import { denoise, estimateFloorDb } from "@/lib/tools-kit/denoise";
import { downloadBlob } from "@/lib/tools-kit/download";
import { rmsDb } from "@/lib/tools-kit/audio-edit";
import { durationSeconds, encodeWav, formatDuration } from "@/lib/tools-kit/wav";
import { MAX_BYTES } from "@/lib/tools-kit/types";

export default function AudioNoiseReductionTool() {
  return (
    <FileDropShell
      accept="audio/*,.wav,.mp3,.m4a,.aac,.ogg,.flac"
      maxBytes={MAX_BYTES.audio}
      maxFiles={1}
      instructions="用频谱门把稳定的底噪（空调声、风扇声、嘶声）压下去。输入输出都是本机完成，输出为 WAV。"
      renderResult={(files, { clear }) => <Reducer file={files[0]} clear={clear} />}
    />
  );
}

function Reducer({ file, clear }: { file: File; clear: () => void }) {
  const { audio, loading, error } = useDecodedAudio(file);
  const [size, setSize] = useState("2048");
  const [thresholdDb, setThresholdDb] = useState("6");
  const [reductionDb, setReductionDb] = useState("-18");
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<{ blob: Blob; url: string; name: string; before: number; after: number } | null>(null);

  const run = () => {
    if (!audio) return;
    setBusy(true);
    // Yield one frame so the button state paints before the heavy loop.
    window.setTimeout(() => {
      try {
        const output = denoise(audio, {
          size: Number(size) || 2048,
          thresholdDb: Number(thresholdDb) || 6,
          reductionDb: Number(reductionDb) || -18,
        }).audio;
        const bytes = encodeWav(output, 16);
        const blob = new Blob([bytes as unknown as BlobPart], { type: "audio/wav" });
        setResult({
          blob,
          url: URL.createObjectURL(blob),
          name: `${file.name.replace(/\.[^.]+$/, "")}-denoised.wav`,
          before: rmsDb(audio),
          after: rmsDb(output),
        });
      } finally {
        setBusy(false);
      }
    }, 30);
  };

  return (
    <div className="space-y-4">
      <p className="text-sm text-muted-foreground">
        {file.name}
        {audio ? ` · ${formatDuration(durationSeconds(audio))} · ${audio.sampleRate} Hz · 噪底约 ${estimateFloorDb(audio.channels[0]).toFixed(1)} dBFS` : " · 解码中"}
      </p>
      {loading ? <p className="text-sm">正在本机解码…</p> : null}
      {error ? <p className="text-sm text-destructive">{error}</p> : null}

      <div className="grid gap-4 sm:grid-cols-3">
        <div className="space-y-2">
          <Label>FFT 窗口</Label>
          <Select value={size} onValueChange={setSize}>
            <SelectTrigger>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="1024">1024（时间分辨率高，适合人声）</SelectItem>
              <SelectItem value="2048">2048（通用）</SelectItem>
              <SelectItem value="4096">4096（频率分辨率高，适合稳定嗡声）</SelectItem>
            </SelectContent>
          </Select>
        </div>
        <div className="space-y-2">
          <Label htmlFor="thr">门限（高于噪底多少 dB）</Label>
          <Input id="thr" value={thresholdDb} onChange={(event) => setThresholdDb(event.target.value)} inputMode="decimal" />
        </div>
        <div className="space-y-2">
          <Label htmlFor="red">降噪量（dB，负数）</Label>
          <Input id="red" value={reductionDb} onChange={(event) => setReductionDb(event.target.value)} inputMode="decimal" />
        </div>
      </div>

      <Button onClick={run} disabled={busy || !audio}>
        {busy ? "正在降噪…" : "降噪"}
      </Button>

      <p className="text-xs text-muted-foreground">
        门限是「比噪底高多少 dB 才放行」，6–10 是常规区间；降噪量超过 −24 dB 容易出金属味。噪底估的是全片较安静帧的中位数，所以如果整片都很吵，先裁掉最吵的部分再处理。
      </p>

      {result ? (
        <div className="space-y-2 rounded-lg border p-3">
          <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
            <span>
              RMS：{result.before.toFixed(1)} → {result.after.toFixed(1)} dBFS
            </span>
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
