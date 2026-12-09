"use client";

/**
 * Video Studio — P0-5.
 * Trim / rotate / flip / crop / resize / frame rate / mute / format conversion,
 * plus a frame extractor and thumbnail grid. Everything is local.
 *
 * Reuses Mediabunny (WebCodecs, no wasm, no COOP/COEP) already validated by
 * VideoCompressTool. Native <video> + Canvas handle preview and frame grabs.
 */

import { useCallback, useEffect, useRef, useState } from "react";
import { useIncomingFile } from "@/lib/file-store/use-incoming-file";
import {
  Upload, Download, RotateCw, FlipHorizontal2, VolumeX, Scissors, Film,
  Image as ImageIcon, Loader2, AlertTriangle, Info,
} from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import {
  ALL_FORMATS, BlobSource, BufferTarget, Conversion, Input as MediaInput, Output,
  Mp4OutputFormat, WebMOutputFormat, QUALITY_MEDIUM,
  type Rotation, type CropRectangle,
} from "mediabunny";

type OutFormat = "mp4" | "webm";
type Op = "trim" | "rotate" | "flip" | "crop" | "resize" | "fps" | "mute" | "convert";

const OPS: { id: Op; label: string; icon: typeof Scissors }[] = [
  { id: "trim", label: "Trim", icon: Scissors },
  { id: "rotate", label: "Rotate", icon: RotateCw },
  { id: "flip", label: "Flip", icon: FlipHorizontal2 },
  { id: "crop", label: "Crop", icon: Film },
  { id: "resize", label: "Resize", icon: ImageIcon },
  { id: "fps", label: "Frame rate", icon: Film },
  { id: "mute", label: "Mute", icon: VolumeX },
  { id: "convert", label: "Convert", icon: Download },
];

function fmtTime(n: number): string {
  if (!Number.isFinite(n)) return "—";
  const m = Math.floor(n / 60);
  const s = Math.floor(n % 60);
  return `${m}:${String(s).padStart(2, "0")}`;
}
function fmtBytes(n: number): string {
  return n >= 1048576 ? `${(n / 1048576).toFixed(1)} MB` : `${Math.round(n / 1024)} KB`;
}

export default function VideoStudioTool() {
  const [file, setFile] = useState<File | null>(null);
  const [url, setUrl] = useState<string | null>(null);
  const [meta, setMeta] = useState<{ w: number; h: number; duration: number } | null>(null);
  const [op, setOp] = useState<Op>("trim");
  const [format, setFormat] = useState<OutFormat>("mp4");
  const [trimStart, setTrimStart] = useState(0);
  const [trimEnd, setTrimEnd] = useState(0);
  const [rotation, setRotation] = useState<Rotation>(90);
  const [flip, setFlip] = useState(true);
  const [crop, setCrop] = useState({ left: 0, top: 0, width: 0, height: 0 });
  const [resizeW, setResizeW] = useState(0);
  const [fps, setFps] = useState(30);
  const [busy, setBusy] = useState(false);
  const [progress, setProgress] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [resultUrl, setResultUrl] = useState<string | null>(null);
  const [resultSize, setResultSize] = useState(0);
  const [frames, setFrames] = useState<string[]>([]);
  const urlsRef = useRef<string[]>([]);
  const videoRef = useRef<HTMLVideoElement>(null);
  const conversionRef = useRef<Conversion | null>(null);

  const track = useCallback((u: string) => {
    urlsRef.current.push(u);
    return u;
  }, []);

  useEffect(() => () => {
    urlsRef.current.forEach((u) => URL.revokeObjectURL(u));
    urlsRef.current = [];
  }, []);

  const loadFile = useCallback(async (f?: File) => {
    if (!f) return;
    setError(null);
    setResultUrl(null);
    setFrames([]);
    if (!/\.(mp4|m4v|mov|webm|mkv|avi)$/i.test(f.name)) {
      setError("Supported containers: MP4, MOV, WebM, MKV, AVI.");
      return;
    }
    if (f.size > 500 * 1024 * 1024) {
      setError("Files above 500 MB may exhaust browser memory — use a shorter clip.");
    }
    setFile(f);
    const u = track(URL.createObjectURL(f));
    setUrl(u);
    try {
      const input = new MediaInput({ source: new BlobSource(f), formats: ALL_FORMATS });
      const vt = await input.getPrimaryVideoTrack();
      if (!vt) throw new Error("No video track found.");
      const w = await vt.getDisplayWidth();
      const h = await vt.getDisplayHeight();
      const duration = (await input.getDurationFromMetadata()) ?? 0;
      setMeta({ w, h, duration });
      setTrimStart(0);
      setTrimEnd(duration);
      setCrop({ left: 0, top: 0, width: w, height: h });
      setResizeW(w);
      toast.success(`Loaded ${f.name} · ${w}×${h} · ${fmtTime(duration)}`);
    } catch (e) {
      setError((e as Error)?.message || "Could not read this video");
    }
  }, [track]);

  // 接住拖放/上一工具交出的视频
  useIncomingFile(loadFile);

  /** Extract N evenly spaced frames to JPEG data URLs via <video> + Canvas. */
  const extractFrames = useCallback(async (count: number) => {
    if (!url || !meta) return;
    setBusy(true);
    setError(null);
    try {
      const video = document.createElement("video");
      video.src = url;
      video.muted = true;
      video.preload = "auto";
      await new Promise<void>((resolve, reject) => {
        video.onloadeddata = () => resolve();
        video.onerror = () => reject(new Error("Could not decode video for frame extraction"));
      });
      const canvas = document.createElement("canvas");
      const scale = Math.min(1, 360 / Math.max(meta.w, meta.h));
      canvas.width = Math.max(1, Math.round(meta.w * scale));
      canvas.height = Math.max(1, Math.round(meta.h * scale));
      const ctx = canvas.getContext("2d");
      if (!ctx) throw new Error("Canvas unavailable");
      const out: string[] = [];
      const duration = meta.duration || 0;
      for (let i = 0; i < count; i += 1) {
        const t = (duration * (i + 0.5)) / count;
        await new Promise<void>((resolve) => {
          video.onseeked = () => resolve();
          video.currentTime = Math.min(Math.max(0, t), Math.max(0, duration - 0.01));
        });
        ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
        out.push(canvas.toDataURL("image/jpeg", 0.72));
      }
      setFrames(out);
      toast.success(`Extracted ${out.length} frames`);
    } catch (e) {
      setError((e as Error)?.message || "Frame extraction failed");
    } finally {
      setBusy(false);
    }
  }, [url, meta]);

  /** Apply the selected operation through Mediabunny. */
  const apply = useCallback(async () => {
    if (!file || !meta) return;
    setBusy(true);
    setProgress(0);
    setError(null);
    setResultUrl(null);
    try {
      const input = new MediaInput({ source: new BlobSource(file), formats: ALL_FORMATS });
      const target = new BufferTarget();
      const output = new Output({
        format: format === "webm" ? new WebMOutputFormat() : new Mp4OutputFormat(),
        target,
      });

      const video: Parameters<typeof Conversion.init>[0]["video"] = {};
      if (op === "rotate") video.rotate = rotation;
      if (op === "flip") video.flip = flip;
      if (op === "crop") {
        const c: CropRectangle = {
          left: Math.max(0, crop.left),
          top: Math.max(0, crop.top),
          width: Math.max(2, Math.min(crop.width, meta.w)),
          height: Math.max(2, Math.min(crop.height, meta.h)),
        };
        video.crop = c;
      }
      if (op === "resize") {
        video.width = Math.max(2, Math.round(resizeW || meta.w));
        video.height = Math.max(2, Math.round((resizeW || meta.w) * (meta.h / meta.w)));
        video.fit = "contain";
      }
      if (op === "fps") video.frameRate = Math.max(1, Math.min(120, fps || 30));
      video.quality = QUALITY_MEDIUM;

      const conversion = await Conversion.init({
        input,
        output,
        video,
        audio: op === "mute" ? { discard: true } : { quality: QUALITY_MEDIUM },
        ...(op === "trim" && trimEnd > trimStart ? { trim: { start: trimStart, end: trimEnd } } : {}),
      });
      if (!conversion.isValid) {
        const reasons = conversion.discardedTracks.map((t) => `${t.track.type}: ${t.reason}`).join("; ");
        throw new Error(`Cannot re-encode this file${reasons ? ` (${reasons})` : ""}. Try WebM.`);
      }
      conversionRef.current = conversion;
      conversion.onProgress = (p) => setProgress(Math.min(99, Math.round(p * 100)));
      await conversion.execute();
      setProgress(100);
      const buffer = target.buffer;
      if (!buffer) throw new Error("Encoder produced no output.");
      const blob = new Blob([buffer], { type: format === "webm" ? "video/webm" : "video/mp4" });
      setResultSize(blob.size);
      setResultUrl(track(URL.createObjectURL(blob)));
      toast.success(`Done · ${fmtBytes(blob.size)}`);
    } catch (e) {
      const msg = (e as Error)?.message || String(e);
      setError(`${msg} — Mediabunny needs WebCodecs (Chrome/Edge 94+, Safari 16.4+, Firefox 130+).`);
    } finally {
      conversionRef.current = null;
      setBusy(false);
    }
  }, [file, meta, op, format, rotation, flip, crop, resizeW, fps, trimStart, trimEnd, track]);

  const download = () => {
    if (!resultUrl || !file) return;
    const a = document.createElement("a");
    a.href = resultUrl;
    a.download = `${file.name.replace(/\.[^.]+$/, "")}-studio.${format}`;
    a.click();
  };

  const currentUrl = resultUrl || url;

  return (
    <div className="space-y-5">
      {/* Load */}
      <div className="rounded-xl border border-dashed bg-muted/20 p-4">
        <div className="flex flex-wrap items-center gap-3">
          <input type="file" accept="video/*,.mp4,.mov,.webm,.mkv" className="hidden" id="vs-file"
            onChange={(e) => void loadFile(e.target.files?.[0])} />
          <Button variant="outline" size="sm" disabled={busy} onClick={() => document.getElementById("vs-file")?.click()}>
            <Upload className="mr-1 h-4 w-4" /> Choose video
          </Button>
          <span className="text-sm text-muted-foreground">MP4 / MOV / WebM / MKV / AVI · decoded locally, nothing uploaded</span>
          {meta && <Badge variant="secondary">{meta.w}×{meta.h} · {fmtTime(meta.duration)}</Badge>}
        </div>
        <div onDragOver={(e) => e.preventDefault()} onDrop={(e) => { e.preventDefault(); void loadFile(e.dataTransfer.files?.[0]); }}
          className="mt-2 text-xs text-muted-foreground">Drag a video onto this area to load it.</div>
      </div>

      {error && (
        <div className="flex gap-2 rounded-lg border border-red-300 bg-red-50 p-3 text-sm text-red-800 dark:bg-red-950/30 dark:text-red-200">
          <AlertTriangle className="h-4 w-4 shrink-0" /><span>{error}</span>
        </div>
      )}

      {!meta ? (
        <div className="rounded-xl border p-8 text-center text-sm text-muted-foreground">
          Load a video to trim, rotate, flip, crop, resize, change frame rate, mute, convert, or extract frames.
          Everything runs in your browser.
        </div>
      ) : (
        <>
          {/* Preview */}
          <div className="rounded-xl border p-4">
            {currentUrl ? (
              <video ref={videoRef} src={currentUrl} controls className="max-h-[380px] w-full rounded-lg bg-black" />
            ) : null}
            {resultUrl && <p className="mt-2 text-xs text-green-700 dark:text-green-300">Showing result · {fmtBytes(resultSize)}</p>}
          </div>

          {/* Operation tabs */}
          <div className="flex flex-wrap gap-2">
            {OPS.map(({ id, label, icon: Icon }) => (
              <Button key={id} size="sm" variant={op === id ? "default" : "outline"} onClick={() => setOp(id)}>
                <Icon className="mr-1 h-4 w-4" /> {label}
              </Button>
            ))}
          </div>

          {/* Per-op controls */}
          <div className="space-y-3 rounded-xl border p-4">
            {op === "trim" && (
              <div className="flex flex-wrap items-end gap-3">
                <label className="text-xs text-muted-foreground">Start (s)
                  <Input type="number" min={0} max={trimEnd} step={0.1} value={trimStart}
                    onChange={(e) => setTrimStart(Number(e.target.value))} className="mt-1 w-28" />
                </label>
                <label className="text-xs text-muted-foreground">End (s)
                  <Input type="number" min={trimStart} max={meta.duration} step={0.1} value={trimEnd}
                    onChange={(e) => setTrimEnd(Number(e.target.value))} className="mt-1 w-28" />
                </label>
                <Badge variant="outline">Keeps {fmtTime(Math.max(0, trimEnd - trimStart))}</Badge>
              </div>
            )}
            {op === "rotate" && (
              <label className="block text-xs text-muted-foreground">Rotation
                <select value={rotation} onChange={(e) => setRotation(Number(e.target.value) as Rotation)}
                  className="mt-1 block rounded border bg-background px-2 py-2 text-sm">
                  <option value={0}>0°</option><option value={90}>90°</option>
                  <option value={180}>180°</option><option value={270}>270°</option>
                </select>
              </label>
            )}
            {op === "flip" && (
              <label className="flex items-center gap-2 text-sm">
                <input type="checkbox" checked={flip} onChange={(e) => setFlip(e.target.checked)} /> Flip horizontally
              </label>
            )}
            {op === "crop" && (
              <div className="flex flex-wrap items-end gap-3">
                {([["left", "Left"], ["top", "Top"], ["width", "Width"], ["height", "Height"]] as const).map(([k, label]) => (
                  <label key={k} className="text-xs text-muted-foreground">{label}
                    <Input type="number" min={0} value={crop[k]} onChange={(e) => setCrop((c) => ({ ...c, [k]: Number(e.target.value) }))}
                      className="mt-1 w-24" />
                  </label>
                ))}
                <Badge variant="outline">Source {meta.w}×{meta.h}</Badge>
              </div>
            )}
            {op === "resize" && (
              <div className="flex flex-wrap items-end gap-3">
                <label className="text-xs text-muted-foreground">Width (px)
                  <Input type="number" min={2} value={resizeW} onChange={(e) => setResizeW(Number(e.target.value))} className="mt-1 w-28" />
                </label>
                <Badge variant="outline">Height auto ≈ {Math.round((resizeW || meta.w) * (meta.h / meta.w))}px</Badge>
                <span className="text-xs text-muted-foreground">Aspect ratio preserved (contain).</span>
              </div>
            )}
            {op === "fps" && (
              <label className="text-xs text-muted-foreground">Frame rate (fps)
                <Input type="number" min={1} max={120} value={fps} onChange={(e) => setFps(Number(e.target.value))} className="mt-1 w-28" />
              </label>
            )}
            {(op === "mute" || op === "convert") && (
              <p className="text-sm text-muted-foreground">
                {op === "mute" ? "The audio track will be discarded entirely." : "Re-encode with the selected container. Useful for changing MP4 ↔ WebM."}
              </p>
            )}

            <div className="flex flex-wrap items-center gap-2 pt-2">
              <label className="flex items-center gap-2 text-xs text-muted-foreground">Output
                <select value={format} onChange={(e) => setFormat(e.target.value as OutFormat)} className="rounded border bg-background px-2 py-1 text-sm">
                  <option value="mp4">MP4</option><option value="webm">WebM</option>
                </select>
              </label>
              <Button size="sm" disabled={busy} onClick={() => void apply()}>
                {busy ? <Loader2 className="mr-1 h-4 w-4 animate-spin" /> : <Download className="mr-1 h-4 w-4" />}
                {busy ? `Processing ${progress}%` : "Apply"}
              </Button>
              {resultUrl && <Button size="sm" variant="outline" onClick={download}><Download className="mr-1 h-4 w-4" /> Download</Button>}
            </div>
          </div>

          {/* Frame extractor */}
          <div className="space-y-3 rounded-xl border p-4">
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-sm font-medium">Frame extractor &amp; thumbnails</span>
              {[4, 8, 12].map((n) => (
                <Button key={n} size="sm" variant="outline" disabled={busy} onClick={() => void extractFrames(n)}>Extract {n}</Button>
              ))}
            </div>
            {frames.length > 0 && (
              <div className="grid grid-cols-4 gap-2 sm:grid-cols-6">
                {frames.map((src, i) => (
                  <a key={i} href={src} download={`frame-${i + 1}.jpg`} className="rounded border p-1 hover:border-primary">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={src} alt={`Frame ${i + 1}`} className="h-20 w-full object-cover" />
                    <div className="mt-1 text-center text-[10px] text-muted-foreground">#{i + 1}</div>
                  </a>
                ))}
              </div>
            )}
          </div>

          <div className="flex gap-2 rounded-lg border border-blue-200 bg-blue-50 p-3 text-xs text-blue-900 dark:bg-blue-950/30 dark:text-blue-200">
            <Info className="h-4 w-4 shrink-0" />
            <span>
              <b>Honest limits:</b> requires WebCodecs (Chrome/Edge 94+, Safari 16.4+, Firefox 130+). Very large files may
              exhaust browser memory. Frame extraction decodes the source at reduced resolution for thumbnails.
              No upload, no account, no watermark.
            </span>
          </div>
        </>
      )}
    </div>
  );
}
