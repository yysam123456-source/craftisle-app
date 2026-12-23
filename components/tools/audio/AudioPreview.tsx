"use client";

/** Result panel shared by the signal and noise generators. */

import { useEffect, useMemo, useRef, useState } from "react";
import { Download, Play, Square } from "lucide-react";
import { Button } from "@/components/ui/button";
import { downloadBlob } from "@/lib/tools-kit/download";
import { durationSeconds, encodeWav, formatDuration, peakLevel, peakToDb, type AudioData, type BitDepth } from "@/lib/tools-kit/wav";
import { rmsDb } from "@/lib/tools-kit/audio-edit";
import { playAudio, type Playback } from "./audio-context";

export interface AudioPreviewProps {
  audio: AudioData;
  filename: string;
  bitDepth?: BitDepth;
}

export function AudioPreview({ audio, filename, bitDepth = 16 }: AudioPreviewProps) {
  const [playing, setPlaying] = useState(false);
  const playback = useRef<Playback | null>(null);
  const seconds = durationSeconds(audio);
  const peak = peakToDb(peakLevel(audio));
  const rms = rmsDb(audio);

  const bytes = useMemo(() => encodeWav(audio, bitDepth), [audio, bitDepth]);

  // Leaving the page mid-playback must not keep the audio graph alive.
  useEffect(() => () => playback.current?.stop(), []);

  function toggle() {
    if (playing) {
      playback.current?.stop();
      playback.current = null;
      setPlaying(false);
      return;
    }
    playback.current = playAudio(audio);
    setPlaying(true);
    window.setTimeout(() => {
      setPlaying(false);
      playback.current?.stop();
      playback.current = null;
    }, seconds * 1000 + 200);
  }

  return (
    <div className="space-y-3 rounded-lg border bg-muted/30 p-4">
      <div className="grid grid-cols-2 gap-2 text-sm sm:grid-cols-4">
        <Metric label="时长" value={formatDuration(seconds)} />
        <Metric label="采样率" value={`${audio.sampleRate} Hz`} />
        <Metric label="声道" value={audio.channels.length === 1 ? "单声道" : `${audio.channels.length} 声道`} />
        <Metric label="峰值" value={Number.isFinite(peak) ? `${peak.toFixed(1)} dBFS` : "静音"} />
      </div>
      <p className="text-xs text-muted-foreground">
        RMS {Number.isFinite(rms) ? `${rms.toFixed(1)} dBFS` : "−∞"} · 文件 {(bytes.length / 1024).toFixed(1)} KB ·
        16 位够用时不必选 24 位，体积差 1.5 倍
      </p>
      <div className="flex flex-wrap gap-2">
        <Button type="button" variant={playing ? "secondary" : "default"} onClick={toggle}>
          {playing ? <Square className="mr-2 h-4 w-4" /> : <Play className="mr-2 h-4 w-4" />}
          {playing ? "停止" : "试听"}
        </Button>
        <Button
          type="button"
          variant="outline"
          onClick={() => downloadBlob(new Blob([bytes], { type: "audio/wav" }), filename)}
        >
          <Download className="mr-2 h-4 w-4" />
          下载 WAV
        </Button>
      </div>
    </div>
  );
}

function Metric({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <div className="text-xs text-muted-foreground">{label}</div>
      <div className="font-medium tabular-nums">{value}</div>
    </div>
  );
}
