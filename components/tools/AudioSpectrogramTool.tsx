"use client";

/** Draw a spectrogram of the decoded audio and let the user keep the PNG. */

import { useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { FileDropShell } from "@/components/tools/shells/FileDropShell";
import { useDecodedAudio } from "@/components/tools/audio/useDecodedAudio";
import { computeSpectrogram, spectrogramToRgba, type Spectrogram } from "@/lib/tools-kit/spectrogram";
import { durationSeconds, formatDuration } from "@/lib/tools-kit/wav";
import { MAX_BYTES } from "@/lib/tools-kit/types";

export default function AudioSpectrogramTool() {
  return (
    <FileDropShell
      accept="audio/*,.wav,.mp3,.m4a,.aac,.ogg,.flac"
      maxBytes={MAX_BYTES.audio}
      maxFiles={1}
      instructions="把音频画成频谱图：横轴时间、纵轴频率、亮度是能量。找嗡声频率、看齿音位置、确认静音段是否真的静。"
      renderResult={(files, { clear }) => <Painter file={files[0]} clear={clear} />}
    />
  );
}

function Painter({ file, clear }: { file: File; clear: () => void }) {
  const { audio, loading, error } = useDecodedAudio(file);
  const [spec, setSpec] = useState<Spectrogram | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    if (!audio) return;
    const timer = window.setTimeout(() => {
      try {
        setSpec(computeSpectrogram(audio, { size: 1024, maxFrames: 1400 }));
      } catch {
        setSpec(null);
      }
    }, 20);
    return () => window.clearTimeout(timer);
  }, [audio]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || !spec) return;
    canvas.width = spec.frames;
    canvas.height = spec.bins;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    const rgba = spectrogramToRgba(spec, spec.frames, spec.bins);
    ctx.putImageData(new ImageData(rgba, spec.frames, spec.bins), 0, 0);
  }, [spec]);

  const save = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    canvas.toBlob((blob) => {
      if (!blob) return;
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = `${file.name.replace(/\.[^.]+$/, "")}-spectrogram.png`;
      link.click();
      URL.revokeObjectURL(url);
    }, "image/png");
  };

  return (
    <div className="space-y-4">
      <p className="text-sm text-muted-foreground">
        {file.name}
        {audio ? ` · ${formatDuration(durationSeconds(audio))} · ${audio.sampleRate} Hz` : " · 解码中"}
      </p>
      {loading ? <p className="text-sm">正在本机解码…</p> : null}
      {error ? <p className="text-sm text-destructive">{error}</p> : null}

      {spec ? (
        <>
          <div className="overflow-hidden rounded-lg border bg-black">
            {/* Native size is frames x bins; CSS stretches it without smoothing the data away. */}
            <canvas ref={canvasRef} className="w-full" style={{ imageRendering: "pixelated" }} aria-label="音频频谱图" />
          </div>
          <div className="flex flex-wrap items-center gap-3 text-xs text-muted-foreground">
            <span>
              {spec.frames} 帧 × {spec.bins} bin · 窗口 {spec.size} · 跳步 {spec.hop} · 峰值 {spec.maxDb.toFixed(1)} dBFS
            </span>
            <span>频率轴从 0 到 {Math.round(spec.sampleRate / 2)} Hz，线性刻度</span>
          </div>
          <Button variant="outline" onClick={save}>
            下载 PNG
          </Button>
        </>
      ) : null}

      <button type="button" className="text-sm underline" onClick={clear}>
        换一个文件
      </button>
    </div>
  );
}
