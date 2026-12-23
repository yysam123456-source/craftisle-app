"use client";

/** Preview an ASS script on top of its video, with the file's own styling. */

import { useEffect, useMemo, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { FileDropShell } from "@/components/tools/shells/FileDropShell";
import { downloadBlob } from "@/lib/tools-kit/download";
import { layoutAssCue, parseAssScript, styleForCue, type AssScript } from "@/lib/tools-kit/ass-style";
import { extensionForMime, startCanvasRecording, type Recording } from "@/lib/tools-kit/overlay";
import { parseSubtitles, type Cue } from "@/lib/tools-kit/subtitle";
import { MAX_BYTES } from "@/lib/tools-kit/types";

export default function AssSubtitlePreviewTool() {
  return (
    <FileDropShell
      accept="video/*,.mp4,.webm,.mov,.m4v,.ass,.ssa,text/plain"
      maxBytes={MAX_BYTES.audio}
      maxFiles={2}
      instructions="放下视频和 .ass 字幕，按文件里的字体大小、颜色、描边和位置画出来。可以边播边看，也能录成带字幕的 WebM。"
      renderResult={(files, { clear }) => <Previewer files={files} clear={clear} />}
    />
  );
}

function Previewer({ files, clear }: { files: File[]; clear: () => void }) {
  const videoFile = files.find((file) => (file.type || "").startsWith("video") || /\.(mp4|webm|mov|m4v)$/i.test(file.name));
  const assFile = files.find((file) => file !== videoFile);
  const [script, setScript] = useState<AssScript | null>(null);
  const [cues, setCues] = useState<Cue[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [recording, setRecording] = useState(false);
  const [movie, setMovie] = useState<string | null>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const activeRef = useRef<Recording | null>(null);
  const rafRef = useRef<number | null>(null);

  const url = useMemo(() => (videoFile ? URL.createObjectURL(videoFile) : ""), [videoFile]);
  useEffect(() => () => URL.revokeObjectURL(url), [url]);

  useEffect(() => {
    if (!assFile) return;
    assFile
      .text()
      .then((text) => {
        setScript(parseAssScript(text));
        const parsed = parseSubtitles(text, "ass");
        if (!parsed.ok) {
          setError(parsed.issues[0]?.message ?? "ASS 解析失败。");
          return;
        }
        setCues(parsed.value);
        setError(null);
      })
      .catch(() => setError("读不出字幕文件。"));
  }, [assFile]);

  useEffect(() => {
    const video = videoRef.current;
    const canvas = canvasRef.current;
    if (!video || !canvas) return;
    canvas.width = video.videoWidth || 960;
    canvas.height = video.videoHeight || 540;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    const draw = () => {
      ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
      if (script) {
        const now = video.currentTime * 1000;
        for (const cue of cues) {
          if (now < cue.startMs || now > cue.endMs) continue;
          paintCue(ctx, cue, script, canvas.width, canvas.height);
        }
      }
      rafRef.current = requestAnimationFrame(draw);
    };
    rafRef.current = requestAnimationFrame(draw);
    return () => {
      if (rafRef.current !== null) cancelAnimationFrame(rafRef.current);
    };
  }, [cues, script]);

  const record = async () => {
    const video = videoRef.current;
    const canvas = canvasRef.current;
    if (!video || !canvas || !script) return;
    setRecording(true);
    setError(null);
    try {
      const active = startCanvasRecording(canvas, video, { fps: 30, videoBitsPerSecond: 8_000_000 });
      activeRef.current = active;
      video.currentTime = 0;
      await video.play();
      await new Promise<void>((resolve) => {
        const done = () => {
          video.removeEventListener("ended", done);
          resolve();
        };
        video.addEventListener("ended", done);
        window.setTimeout(done, Math.max(5000, (video.duration || 0) * 1000 + 8000));
      });
      const blob = await active.stop();
      activeRef.current = null;
      setMovie(URL.createObjectURL(blob));
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "录制失败。");
      await activeRef.current?.stop().catch(() => undefined);
      activeRef.current = null;
    } finally {
      setRecording(false);
    }
  };

  const styles = script ? script.styleOrder.map((name) => script.styles[name]) : [];

  return (
    <div className="space-y-4">
      <p className="text-sm text-muted-foreground">
        {videoFile ? videoFile.name : "没有视频"} · {assFile ? assFile.name : "没有 .ass 文件"}
      </p>
      {error ? <p className="text-sm text-destructive">{error}</p> : null}

      <div className="relative">
        {url ? <video ref={videoRef} src={url} className="w-full rounded-lg border" controls playsInline /> : null}
        <canvas ref={canvasRef} className="pointer-events-none absolute inset-0 h-full w-full" />
      </div>

      {script ? (
        <div className="space-y-2">
          <p className="text-xs text-muted-foreground">
            脚本分辨率 {script.playResX}×{script.playResY} · {styles.length} 个样式 · {cues.length} 条对白
          </p>
          <div className="flex flex-wrap gap-2">
            {styles.map((style) => (
              <span key={style.name} className="rounded-full border px-2 py-0.5 text-xs">
                {style.name} · {style.fontName} {style.fontSize} · 对齐 {style.alignment}
              </span>
            ))}
          </div>
        </div>
      ) : null}

      <div className="flex flex-wrap gap-2">
        <Button onClick={record} disabled={recording || !script || !videoFile}>
          {recording ? "录制中…" : "录成带样式的成片"}
        </Button>
      </div>

      {movie ? (
        <div className="space-y-2">
          <video src={movie} controls className="w-full rounded-lg border" />
          <Button
            variant="outline"
            onClick={async () => {
              const blob = await (await fetch(movie)).blob();
              downloadBlob(blob, `${(videoFile?.name ?? "video").replace(/\.[^.]+$/, "")}-ass.${extensionForMime(blob.type)}`);
            }}
          >
            下载成片
          </Button>
        </div>
      ) : null}

      <p className="text-xs text-muted-foreground">
        这里只还原字号、颜色、描边、对齐和边距。\k 卡拉 OK、\pos 定位、旋转和动画标签不处理——那些要完整的 libass。录制时字幕按播放时间实时画进画面。
      </p>

      <button type="button" className="text-sm underline" onClick={clear}>
        换一组文件
      </button>
    </div>
  );
}

function paintCue(ctx: CanvasRenderingContext2D, cue: Cue, script: AssScript, width: number, height: number): void {
  const style = styleForCue(script, cue.style);
  const layout = layoutAssCue(cue.text, style, script, width, height, (line, fontSize) => {
    ctx.font = `${style.italic ? "italic " : ""}${style.bold ? "700" : "400"} ${fontSize}px "${style.fontName}", sans-serif`;
    return ctx.measureText(line).width;
  });
  ctx.font = `${style.italic ? "italic " : ""}${style.bold ? "700" : "400"} ${layout.fontSize}px "${style.fontName}", sans-serif`;
  ctx.textAlign = layout.align;
  ctx.textBaseline = "top";
  const lineHeight = layout.fontSize * 1.18;
  layout.lines.forEach((line, index) => {
    const y = layout.y + index * lineHeight;
    if (layout.shadowOffset > 0) {
      ctx.fillStyle = "rgba(0,0,0,0.55)";
      ctx.fillText(line, layout.x + layout.shadowOffset, y + layout.shadowOffset);
    }
    if (layout.outlineWidth > 0) {
      ctx.strokeStyle = layout.outlineColor;
      ctx.lineWidth = layout.outlineWidth * 2;
      ctx.lineJoin = "round";
      ctx.strokeText(line, layout.x, y);
    }
    ctx.fillStyle = layout.color;
    ctx.fillText(line, layout.x, y);
  });
}
