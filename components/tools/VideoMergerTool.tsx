"use client";

/** Play several clips back to back onto one canvas and record the result. */

import { useEffect, useMemo, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { FileDropShell } from "@/components/tools/shells/FileDropShell";
import { downloadBlob } from "@/lib/tools-kit/download";
import { extensionForMime, startCanvasRecording, type Recording } from "@/lib/tools-kit/overlay";
import { MAX_BYTES } from "@/lib/tools-kit/types";

export default function VideoMergerTool() {
  return (
    <FileDropShell
      accept="video/*,.mp4,.webm,.mov,.m4v"
      maxBytes={MAX_BYTES.audio}
      maxFiles={6}
      instructions="按拖入顺序把最多 6 段素材首尾接起来，重录成一个 WebM。画幅取第一段，其余居中留黑边，不会拉伸变形。"
      renderResult={(files, { clear }) => <Merger files={files} clear={clear} />}
    />
  );
}

function Merger({ files, clear }: { files: File[]; clear: () => void }) {
  const [recording, setRecording] = useState(false);
  const [progress, setProgress] = useState(0);
  const [movie, setMovie] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const activeRef = useRef<Recording | null>(null);

  const urls = useMemo(() => files.map((file) => URL.createObjectURL(file)), [files]);
  useEffect(() => {
    return () => {
      for (const url of urls) URL.revokeObjectURL(url);
    };
  }, [urls]);

  const record = async () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    setRecording(true);
    setError(null);
    setProgress(0);
    setMovie(null);
    const elements: HTMLVideoElement[] = [];
    try {
      for (const url of urls) {
        const video = document.createElement("video");
        video.src = url;
        video.muted = true;
        video.playsInline = true;
        video.preload = "auto";
        await new Promise<void>((resolve, reject) => {
          video.onloadedmetadata = () => resolve();
          video.onerror = () => reject(new Error("有一段素材浏览器解不开。"));
          window.setTimeout(() => reject(new Error("读取元数据超时。")), 15000);
        });
        elements.push(video);
      }
      const first = elements[0];
      canvas.width = first.videoWidth || 1280;
      canvas.height = first.videoHeight || 720;
      const ctx = canvas.getContext("2d");
      if (!ctx) throw new Error("画布不可用。");

      const total = elements.reduce((sum, video) => sum + (video.duration || 0), 0) || 1;
      const active = startCanvasRecording(canvas, null, { fps: 30, videoBitsPerSecond: 8_000_000 });
      activeRef.current = active;

      let done = 0;
      for (const video of elements) {
        video.currentTime = 0;
        await video.play();
        await new Promise<void>((resolve) => {
          let raf = 0;
          const draw = () => {
            ctx.fillStyle = "#000";
            ctx.fillRect(0, 0, canvas.width, canvas.height);
            const scale = Math.min(canvas.width / (video.videoWidth || 1), canvas.height / (video.videoHeight || 1));
            const width = (video.videoWidth || 1) * scale;
            const height = (video.videoHeight || 1) * scale;
            ctx.drawImage(video, (canvas.width - width) / 2, (canvas.height - height) / 2, width, height);
            setProgress(Math.min(1, (done + video.currentTime) / total));
            if (!video.ended) raf = requestAnimationFrame(draw);
          };
          const end = () => {
            video.removeEventListener("ended", end);
            cancelAnimationFrame(raf);
            resolve();
          };
          video.addEventListener("ended", end);
          raf = requestAnimationFrame(draw);
          window.setTimeout(end, Math.max(4000, (video.duration || 0) * 1000 + 6000));
        });
        done += video.duration || 0;
      }

      const blob = await active.stop();
      activeRef.current = null;
      setMovie(URL.createObjectURL(blob));
      setProgress(1);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "拼接失败。");
      await activeRef.current?.stop().catch(() => undefined);
      activeRef.current = null;
    } finally {
      for (const video of elements) {
        video.pause();
        video.removeAttribute("src");
      }
      setRecording(false);
    }
  };

  return (
    <div className="space-y-4">
      <p className="text-sm text-muted-foreground">{files.length} 段素材，按下列顺序拼接</p>
      <ol className="list-decimal space-y-1 pl-5 text-sm">
        {files.map((file, index) => (
          <li key={file.name + index}>{file.name}</li>
        ))}
      </ol>
      {error ? <p className="text-sm text-destructive">{error}</p> : null}

      <canvas ref={canvasRef} className="hidden" />

      <Button onClick={record} disabled={recording}>
        {recording ? `录制中 ${Math.round(progress * 100)}%` : "开始拼接并录制"}
      </Button>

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
              downloadBlob(blob, `merged.${extensionForMime(blob.type)}`);
            }}
          >
            下载成片
          </Button>
        </div>
      ) : null}

      <p className="text-xs text-muted-foreground">
        拼接是「画面录屏」而不是真正的封装合并：输出只有一条视频轨，音轨不参与（浏览器一次只能录一路音，多段音源切换会断）。要求音频也接上，先把各段音频合完再压回来。总时长等于各段之和，按实时速度录。
      </p>

      <button type="button" className="text-sm underline" onClick={clear}>
        换一组素材
      </button>
    </div>
  );
}
