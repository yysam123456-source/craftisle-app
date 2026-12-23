"use client";

/** Play a clip faster or slower and record what the canvas sees. */

import { useEffect, useMemo, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { FileDropShell } from "@/components/tools/shells/FileDropShell";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { downloadBlob } from "@/lib/tools-kit/download";
import { extensionForMime, startCanvasRecording, type Recording } from "@/lib/tools-kit/overlay";
import { MAX_BYTES } from "@/lib/tools-kit/types";

export default function VideoSpeedChangerTool() {
  return (
    <FileDropShell
      accept="video/*,.mp4,.webm,.mov,.m4v"
      maxBytes={MAX_BYTES.audio}
      maxFiles={1}
      instructions="把整段素材按 0.25× 到 4× 变速，画布实时重录成 WebM。声音跟着一起变速，音高会变——要保音高用专门的音频变速工具先处理。"
      renderResult={(files, { clear }) => <Changer file={files[0]} clear={clear} />}
    />
  );
}

function Changer({ file, clear }: { file: File; clear: () => void }) {
  const [speed, setSpeed] = useState("2");
  const [recording, setRecording] = useState(false);
  const [progress, setProgress] = useState(0);
  const [movie, setMovie] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const activeRef = useRef<Recording | null>(null);
  const rafRef = useRef<number | null>(null);

  const url = useMemo(() => URL.createObjectURL(file), [file]);
  useEffect(() => () => URL.revokeObjectURL(url), [url]);

  const rate = () => Math.min(4, Math.max(0.25, Number(speed) || 1));

  const record = async () => {
    const video = videoRef.current;
    const canvas = canvasRef.current;
    if (!video || !canvas) return;
    setRecording(true);
    setError(null);
    setProgress(0);
    setMovie(null);
    try {
      canvas.width = video.videoWidth || 1280;
      canvas.height = video.videoHeight || 720;
      const ctx = canvas.getContext("2d");
      if (!ctx) throw new Error("画布不可用。");
      const active = startCanvasRecording(canvas, video, { fps: 30, videoBitsPerSecond: 8_000_000 });
      activeRef.current = active;
      const draw = () => {
        ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
        setProgress(video.duration ? video.currentTime / video.duration : 0);
        rafRef.current = requestAnimationFrame(draw);
      };
      video.currentTime = 0;
      video.playbackRate = rate();
      await video.play();
      rafRef.current = requestAnimationFrame(draw);
      await new Promise<void>((resolve) => {
        const done = () => {
          video.removeEventListener("ended", done);
          resolve();
        };
        video.addEventListener("ended", done);
        window.setTimeout(done, Math.max(6000, ((video.duration || 0) / rate()) * 1000 + 10000));
      });
      if (rafRef.current !== null) cancelAnimationFrame(rafRef.current);
      const blob = await active.stop();
      activeRef.current = null;
      video.playbackRate = 1;
      setMovie(URL.createObjectURL(blob));
      setProgress(1);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "录制失败。");
      await activeRef.current?.stop().catch(() => undefined);
      activeRef.current = null;
    } finally {
      setRecording(false);
    }
  };

  return (
    <div className="space-y-4">
      <p className="text-sm text-muted-foreground">{file.name}</p>
      {error ? <p className="text-sm text-destructive">{error}</p> : null}

      <video
        ref={videoRef}
        src={url}
        className="w-full rounded-lg border"
        controls
        playsInline
        onPlay={(event) => {
          event.currentTarget.playbackRate = rate();
        }}
      />
      <canvas ref={canvasRef} className="hidden" />

      <div className="grid gap-4 sm:grid-cols-[10rem_auto] sm:items-end">
        <div className="space-y-2">
          <Label htmlFor="speed">倍速（0.25–4）</Label>
          <Input id="speed" value={speed} onChange={(event) => setSpeed(event.target.value)} inputMode="decimal" />
        </div>
        <Button onClick={record} disabled={recording}>
          {recording ? `录制中 ${Math.round(progress * 100)}%` : `按 ${rate()}× 重录`}
        </Button>
      </div>

      {recording ? (
        <div className="h-2 w-full overflow-hidden rounded-full bg-muted">
          <div className="h-full bg-primary transition-all" style={{ width: `${Math.round(progress * 100)}%` }} />
        </div>
      ) : null}

      {movie ? (
        <div className="space-y-2">
          <video src={movie} controls className="w-full rounded-lg border" />
          <Button
            variant="outline"
            onClick={async () => {
              const blob = await (await fetch(movie)).blob();
              downloadBlob(blob, `${file.name.replace(/\.[^.]+$/, "")}-${rate()}x.${extensionForMime(blob.type)}`);
            }}
          >
            下载成片
          </Button>
        </div>
      ) : null}

      <p className="text-xs text-muted-foreground">
        录制时间等于「原片时长 ÷ 倍速」。播放器自带的倍速只在本地预览时生效，成片要靠重录才带得走。
      </p>

      <button type="button" className="text-sm underline" onClick={clear}>
        换一个视频
      </button>
    </div>
  );
}
