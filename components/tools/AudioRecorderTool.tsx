"use client";

/**
 * Microphone recorder: capture with MediaRecorder, then convert to WAV locally
 * so the download is lossless and openable everywhere.
 */

import { useCallback, useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { downloadBlob } from "@/lib/tools-kit/download";
import { decodeAudioFile } from "@/components/tools/audio/audio-context";
import { encodeWav, formatDuration, peakLevel, peakToDb, durationSeconds } from "@/lib/tools-kit/wav";
import { gainToDb } from "@/lib/tools-kit/audio-gen";

type Take = {
  blob: Blob;
  mime: string;
  seconds: number;
  wav: Blob | null;
  wavInfo: { sampleRate: number; channels: number; peakDb: number } | null;
  note: string | null;
};

function pickMime(): string {
  if (typeof MediaRecorder === "undefined") return "";
  const candidates = ["audio/webm;codecs=opus", "audio/webm", "audio/mp4", "audio/ogg;codecs=opus"];
  return candidates.find((type) => MediaRecorder.isTypeSupported(type)) || "";
}

export default function AudioRecorderTool() {
  const [recording, setRecording] = useState(false);
  const [elapsed, setElapsed] = useState(0);
  const [levelDb, setLevelDb] = useState(-120);
  const [peakDb, setPeakDb] = useState(-120);
  const [takes, setTakes] = useState<Take[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [prefix, setPrefix] = useState("recording");

  const recorderRef = useRef<MediaRecorder | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const ctxRef = useRef<AudioContext | null>(null);
  const rafRef = useRef<number | null>(null);
  const startedRef = useRef(0);
  const chunksRef = useRef<BlobPart[]>([]);
  const holdRef = useRef(-120);

  const stopEverything = useCallback(() => {
    if (rafRef.current !== null) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    streamRef.current?.getTracks().forEach((track) => track.stop());
    streamRef.current = null;
    void ctxRef.current?.close();
    ctxRef.current = null;
    setRecording(false);
  }, []);

  useEffect(() => stopEverything, [stopEverything]);

  const finalize = useCallback(
    async (blob: Blob, mime: string, seconds: number) => {
      const stamp = new Date();
      const name = `${prefix || "recording"}-${stamp.getFullYear()}${String(stamp.getMonth() + 1).padStart(2, "0")}${String(
        stamp.getDate(),
      ).padStart(2, "0")}-${String(stamp.getHours()).padStart(2, "0")}${String(stamp.getMinutes()).padStart(2, "0")}${String(
        stamp.getSeconds(),
      ).padStart(2, "0")}`;
      let wav: Blob | null = null;
      let wavInfo: Take["wavInfo"] = null;
      let note: string | null = null;
      try {
        const file = new File([blob], `${name}.webm`, { type: mime });
        const audio = await decodeAudioFile(file);
        const peak = peakLevel(audio);
        wav = new Blob([encodeWav(audio, 16) as unknown as BlobPart], { type: "audio/wav" });
        wavInfo = { sampleRate: audio.sampleRate, channels: audio.channels.length, peakDb: peakToDb(peak) };
        note = `已转成 16-bit WAV，长度 ${durationSeconds(audio).toFixed(2)} 秒`;
      } catch {
        note = "这个浏览器无法把录到的原始格式解码成 WAV，只能提供原始录音（多数播放器仍可直接播放）。";
      }
      setTakes((prev) => [{ blob, mime, seconds, wav, wavInfo, note }, ...prev]);
      downloadBlob(wav ?? blob, `${name}.${wav ? "wav" : mime.includes("mp4") ? "m4a" : "webm"}`);
    },
    [prefix],
  );

  const start = useCallback(async () => {
    setError(null);
    if (typeof MediaRecorder === "undefined" || !navigator.mediaDevices?.getUserMedia) {
      setError("当前浏览器不支持录音（MediaRecorder 不可用）。Chrome、Edge、Safari 14+ 与 Firefox 都支持。");
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      streamRef.current = stream;
      const mime = pickMime();
      const recorder = mime ? new MediaRecorder(stream, { mimeType: mime }) : new MediaRecorder(stream);
      recorderRef.current = recorder;
      chunksRef.current = [];

      recorder.ondataavailable = (event) => {
        if (event.data && event.data.size > 0) chunksRef.current.push(event.data);
      };
      recorder.onstop = () => {
        const blob = new Blob(chunksRef.current, { type: recorder.mimeType || mime || "audio/webm" });
        const seconds = (performance.now() - startedRef.current) / 1000;
        chunksRef.current = [];
        void finalize(blob, recorder.mimeType || mime || "audio/webm", seconds);
      };

      const AudioCtor: typeof AudioContext =
        window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      const ctx = new AudioCtor();
      ctxRef.current = ctx;
      const analyser = ctx.createAnalyser();
      analyser.fftSize = 1024;
      ctx.createMediaStreamSource(stream).connect(analyser);
      const buffer = new Float32Array(analyser.fftSize);
      holdRef.current = -120;

      startedRef.current = performance.now();
      recorder.start(250);
      setRecording(true);
      setElapsed(0);

      const tick = () => {
        analyser.getFloatTimeDomainData(buffer);
        let sum = 0;
        let peak = 0;
        for (let index = 0; index < buffer.length; index += 1) {
          sum += buffer[index] * buffer[index];
          if (Math.abs(buffer[index]) > peak) peak = Math.abs(buffer[index]);
        }
        holdRef.current = Math.max(holdRef.current, gainToDb(peak));
        setLevelDb(gainToDb(Math.sqrt(sum / buffer.length)));
        setPeakDb(holdRef.current);
        setElapsed((performance.now() - startedRef.current) / 1000);
        rafRef.current = requestAnimationFrame(tick);
      };
      rafRef.current = requestAnimationFrame(tick);
    } catch (cause) {
      setError(
        cause instanceof DOMException && cause.name === "NotAllowedError"
          ? "浏览器拒绝了麦克风权限。允许后重新点开始。"
          : `打不开麦克风：${cause instanceof Error ? cause.message : String(cause)}`,
      );
      stopEverything();
    }
  }, [finalize, stopEverything]);

  const stop = useCallback(() => {
    const recorder = recorderRef.current;
    if (recorder && recorder.state !== "inactive") recorder.stop();
    recorderRef.current = null;
    stopEverything();
  }, [stopEverything]);

  return (
    <div className="space-y-6">
      <div className="rounded-lg border p-4 space-y-3">
        <p className="text-sm text-muted-foreground">
          直接录一段麦克风，停止后自动转成 WAV 并下载。录音只在浏览器内存里，不会上传；关掉页面就没了。
        </p>
        <div className="grid gap-3 sm:grid-cols-[1fr_auto_auto] sm:items-end">
          <div className="space-y-2">
            <Label htmlFor="prefix">文件名前缀</Label>
            <Input id="prefix" value={prefix} onChange={(event) => setPrefix(event.target.value)} placeholder="recording" />
          </div>
          <Button onClick={() => void start()} disabled={recording}>
            开始录音
          </Button>
          <Button variant="outline" onClick={stop} disabled={!recording}>
            停止并保存
          </Button>
        </div>
        {error ? <p className="text-sm text-destructive">{error}</p> : null}
      </div>

      <div className="rounded-lg border p-4 space-y-2">
        <div className="flex items-center justify-between">
          <span className="text-sm">{recording ? "录音中…" : "待机"}</span>
          <span className="font-mono text-lg tabular-nums">{formatDuration(elapsed * 1000)}</span>
        </div>
        <Meter label="电平" db={levelDb} />
        <Meter label="峰值" db={peakDb} />
      </div>

      {takes.length > 0 ? (
        <ul className="space-y-3">
          {takes.map((take, index) => (
            <li key={`${take.seconds}-${index}`} className="rounded-lg border p-3 space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
                <span className="font-medium">{take.mime || "audio"} · 约 {take.seconds.toFixed(1)} 秒</span>
                <div className="flex gap-2">
                  {take.wav ? (
                    <Button size="sm" variant="outline" onClick={() => downloadBlob(take.wav!, `take-${index + 1}.wav`)}>
                      下载 WAV
                    </Button>
                  ) : null}
                  <Button
                    size="sm"
                    variant="ghost"
                    onClick={() => downloadBlob(take.blob, `take-${index + 1}.${take.mime.includes("mp4") ? "m4a" : "webm"}`)}
                  >
                    下载原始
                  </Button>
                </div>
              </div>
              <audio controls src={URL.createObjectURL(take.blob)} className="w-full" />
              {take.wavInfo ? (
                <p className="text-xs text-muted-foreground tabular-nums">
                  {take.wavInfo.sampleRate} Hz · {take.wavInfo.channels} 声道 · 峰值 {take.wavInfo.peakDb.toFixed(1)} dBFS
                </p>
              ) : null}
              {take.note ? <p className="text-xs text-muted-foreground">{take.note}</p> : null}
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  );
}

function Meter({ label, db }: { label: string; db: number }) {
  const ratio = Math.max(0, Math.min(1, (db + 60) / 60));
  const color = db > -3 ? "bg-red-500" : db > -12 ? "bg-amber-500" : "bg-emerald-500";
  return (
    <div className="flex items-center gap-3">
      <span className="w-10 text-xs text-muted-foreground">{label}</span>
      <div className="h-3 flex-1 overflow-hidden rounded bg-muted">
        <div className={`h-full ${color} transition-[width] duration-75`} style={{ width: `${ratio * 100}%` }} />
      </div>
      <span className="w-20 text-right text-xs tabular-nums">{db.toFixed(1)} dB</span>
    </div>
  );
}
