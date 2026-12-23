"use client";

/** Burn an SRT onto the picture by redrawing frames and recording the canvas. */

import { useEffect, useMemo, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { FileDropShell } from "@/components/tools/shells/FileDropShell";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { downloadBlob } from "@/lib/tools-kit/download";
import { drawCaption, extensionForMime, startCanvasRecording, type Recording } from "@/lib/tools-kit/overlay";
import { detectFormat, parseSubtitles, type Cue } from "@/lib/tools-kit/subtitle";
import { MAX_BYTES } from "@/lib/tools-kit/types";

export default function BurnSubtitlesTool() {
  return (
    <FileDropShell
      accept="video/*,.mp4,.webm,.mov,.m4v,.srt,.vtt,text/plain"
      maxBytes={MAX_BYTES.audio}
      maxFiles={2}
      instructions="放下视频和字幕文件（SRT / VTT），字幕会被画进画面并录成 WebM。浏览器没有 H.264 编码器，所以要实时录一遍。"
      renderResult={(files, { clear }) => <Burner files={files} clear={clear} />}
    />
  );
}

function Burner({ files, clear }: { files: File[]; clear: () => void }) {
  const videoFile = files.find((file) => (file.type || "").startsWith("video") || /\.(mp4|webm|mov|m4v)$/i.test(file.name));
  const subFile = files.find((file) => file !== videoFile);
  const [size, setSize] = useState("28");
  const [progress, setProgress] = useState(0);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [output, setOutput] = useState<string | null>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const cuesRef = useRef<Cue[]>([]);
  const recordingRef = useRef<Recording | null>(null);
  const rafRef = useRef<number | null>(null);

  const videoUrl = useMemo(() => (videoFile ? URL.createObjectURL(videoFile) : ""), [videoFile]);

  useEffect(() => {
    return () => {
      if (videoUrl) URL.revokeObjectURL(videoUrl);
      if (rafRef.current !== null) cancelAnimationFrame(rafRef.current);
    };
  }, [videoUrl]);

  useEffect(() => {
    if (!subFile) return;
    subFile
      .text()
      .then((text) => {
        const format = detectFormat(text);
        if (!format) {
          setError("认不出字幕格式，只支持 SRT 与 VTT。");
          return;
        }
        const parsed = parseSubtitles(text, format);
        if (!parsed.ok) {
          setError(parsed.issues[0]?.message ?? "字幕解析失败。");
          return;
        }
        cuesRef.current = parsed.value;
      })
      .catch(() => setError("读不出字幕文件。"));
  }, [subFile]);

  const burn = async () => {
    const video = videoRef.current;
    const canvas = canvasRef.current;
    if (!video || !canvas) return;
    setBusy(true);
    setError(null);
    setOutput(null);
    setProgress(0);
    try {
      if (!cuesRef.current.length) throw new Error("还没有读到字幕。放一个 SRT 或 VTT 进来。");
      if (!video.videoWidth) {
        await new Promise<void>((resolve) => {
          video.onloadedmetadata = () => resolve();
        });
      }
      canvas.width = video.videoWidth;
      canvas.height = video.videoHeight;
      const ctx = canvas.getContext("2d");
      if (!ctx) throw new Error("画布不可用。");
      const fontSize = Math.max(12, Number(size) || 28);

      const recording = startCanvasRecording(canvas, video, { fps: 30, videoBitsPerSecond: 8_000_000 });
      recordingRef.current = recording;

      const draw = () => {
        ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
        const now = video.currentTime * 1000;
        const cue = cuesRef.current.find((entry) => now >= entry.startMs && now <= entry.endMs);
        if (cue) drawCaption(ctx, cue.text, canvas.width, canvas.height, { fontSize, bottomRatio: 0.07 });
        setProgress(video.duration ? video.currentTime / video.duration : 0);
        if (!video.ended) rafRef.current = requestAnimationFrame(draw);
      };

      video.currentTime = 0;
      await video.play();
      rafRef.current = requestAnimationFrame(draw);
      await new Promise<void>((resolve) => {
        const done = () => {
          video.removeEventListener("ended", done);
          resolve();
        };
        video.addEventListener("ended", done);
        window.setTimeout(done, Math.max(5000, (video.duration || 0) * 1000 + 8000));
      });
      if (rafRef.current !== null) cancelAnimationFrame(rafRef.current);
      const blob = await recording.stop();
      recordingRef.current = null;
      setOutput(URL.createObjectURL(blob));
      setProgress(1);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "烧字幕失败。");
      await recordingRef.current?.stop().catch(() => undefined);
      recordingRef.current = null;
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-4">
      <p className="text-sm text-muted-foreground">
        {videoFile ? videoFile.name : "没有视频"} · {subFile ? subFile.name : "没有字幕文件"}
      </p>
      {error ? <p className="text-sm text-destructive">{error}</p> : null}

      {videoUrl ? <video ref={videoRef} src={videoUrl} className="w-full rounded-lg border" controls playsInline /> : null}
      <canvas ref={canvasRef} className="hidden" />

      <div className="grid gap-4 sm:grid-cols-[10rem_auto] sm:items-end">
        <div className="space-y-2">
          <Label htmlFor="size">字号（按画面像素）</Label>
          <Input id="size" value={size} onChange={(event) => setSize(event.target.value)} inputMode="numeric" />
        </div>
        <Button onClick={burn} disabled={busy || !videoFile || !subFile}>
          {busy ? `录制中 ${Math.round(progress * 100)}%` : "烧进画面并录成文件"}
        </Button>
      </div>

      {busy ? (
        <div className="h-2 w-full overflow-hidden rounded-full bg-muted">
          <div className="h-full bg-primary transition-all" style={{ width: `${Math.round(progress * 100)}%` }} />
        </div>
      ) : null}

      {output ? (
        <div className="space-y-2">
          <video src={output} controls className="w-full rounded-lg border" />
          <Button
            variant="outline"
            onClick={async () => {
              const blob = await (await fetch(output)).blob();
              downloadBlob(blob, `${(videoFile?.name ?? "video").replace(/\.[^.]+$/, "")}-subtitled.${extensionForMime(blob.type)}`);
            }}
          >
            下载成片
          </Button>
          <p className="text-xs text-muted-foreground">
            录制是实时的：素材多长就等多久。录的时候别切走标签页，后台标签会把帧率压下去。音频能不能带上看浏览器是否允许从 video 元素取音轨。
          </p>
        </div>
      ) : null}

      <button type="button" className="text-sm underline" onClick={clear}>
        换一组文件
      </button>
    </div>
  );
}
