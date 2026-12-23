"use client";

/**
 * What this browser can actually play and record.
 *
 * canPlayType returns "", "maybe" or "probably" — a "maybe" is not a promise,
 * so the UI says so instead of colouring everything green.
 */

import { useEffect, useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

const VIDEO_TYPES: { label: string; mime: string; note: string }[] = [
  { label: "MP4 / H.264", mime: 'video/mp4; codecs="avc1.42E01E"', note: "最通用的分发格式" },
  { label: "MP4 / H.265", mime: 'video/mp4; codecs="hvc1"', note: "Safari 与部分硬件解码器" },
  { label: "WebM / VP9", mime: 'video/webm; codecs="vp9"', note: "Chrome、Firefox、Edge" },
  { label: "WebM / AV1", mime: 'video/webm; codecs="av01.0.05M.08"', note: "新版本 Chromium 与 Firefox" },
  { label: "Ogg / Theora", mime: 'video/ogg; codecs="theora"', note: "旧格式，Firefox 仍在" },
  { label: "MKV", mime: "video/x-matroska", note: "浏览器普遍不支持容器，不是编码问题" },
];

const AUDIO_TYPES: { label: string; mime: string; note: string }[] = [
  { label: "MP3", mime: "audio/mpeg", note: "全平台可解，但不能编码" },
  { label: "AAC / M4A", mime: 'audio/mp4; codecs="mp4a.40.2"', note: "Safari 录音默认格式" },
  { label: "WAV (PCM)", mime: "audio/wav", note: "无损，体积大" },
  { label: "Ogg / Vorbis", mime: 'audio/ogg; codecs="vorbis"', note: "Firefox、Chrome" },
  { label: "Opus", mime: 'audio/ogg; codecs="opus"', note: "WebRTC 默认编码" },
  { label: "FLAC", mime: "audio/flac", note: "Chrome、Firefox、Safari 16+" },
];

const RECORD_TYPES = ["audio/webm;codecs=opus", "audio/webm", "audio/mp4", "audio/ogg;codecs=opus"];

function verdict(value: string): { text: string; tone: string } {
  if (value === "probably") return { text: "支持", tone: "text-emerald-600" };
  if (value === "maybe") return { text: "可能支持", tone: "text-amber-600" };
  return { text: "不支持", tone: "text-muted-foreground" };
}

export default function MediaCodecTestTool() {
  const [video, setVideo] = useState<Record<string, string>>({});
  const [audio, setAudio] = useState<Record<string, string>>({});
  const [record, setRecord] = useState<Record<string, boolean>>({});
  const [env, setEnv] = useState<string[]>([]);

  useEffect(() => {
    const videoElement = document.createElement("video");
    const audioElement = document.createElement("audio");
    const videoResult: Record<string, string> = {};
    const audioResult: Record<string, string> = {};
    for (const item of VIDEO_TYPES) videoResult[item.mime] = videoElement.canPlayType(item.mime);
    for (const item of AUDIO_TYPES) audioResult[item.mime] = audioElement.canPlayType(item.mime);

    const recordResult: Record<string, boolean> = {};
    for (const mime of RECORD_TYPES) {
      recordResult[mime] = typeof MediaRecorder !== "undefined" && MediaRecorder.isTypeSupported(mime);
    }

    const facts: string[] = [];
    if (typeof MediaRecorder !== "undefined") facts.push("MediaRecorder 可用");
    if (typeof AudioContext !== "undefined") facts.push("Web Audio 可用");
    if (typeof navigator.mediaDevices?.getUserMedia === "function") facts.push("麦克风/摄像头可请求");
    if ("mediaCapabilities" in navigator) {
      facts.push("Media Capabilities API 可用（能查是否硬件解码）");
    }
    if (typeof SharedArrayBuffer !== "undefined") facts.push("SharedArrayBuffer 可用（多线程解码可能）");
    if (typeof WebAssembly !== "undefined") facts.push("WebAssembly 可用（能跑 ffmpeg.wasm 一类解码器）");

    setVideo(videoResult);
    setAudio(audioResult);
    setRecord(recordResult);
    setEnv(facts);
  }, []);

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader>
          <CardTitle>视频格式</CardTitle>
        </CardHeader>
        <CardContent>
          <Table rows={VIDEO_TYPES.map((item) => ({ ...item, value: video[item.mime] ?? "" }))} />
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>音频格式</CardTitle>
        </CardHeader>
        <CardContent>
          <Table rows={AUDIO_TYPES.map((item) => ({ ...item, value: audio[item.mime] ?? "" }))} />
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>录音编码（MediaRecorder）</CardTitle>
        </CardHeader>
        <CardContent className="space-y-2">
          <ul className="space-y-1 text-sm">
            {RECORD_TYPES.map((mime) => (
              <li key={mime} className="flex items-center justify-between gap-3">
                <span className="font-mono text-xs">{mime}</span>
                <span className={record[mime] ? "text-emerald-600" : "text-muted-foreground"}>
                  {record[mime] ? "支持" : "不支持"}
                </span>
              </li>
            ))}
          </ul>
          <p className="text-xs text-muted-foreground">
            没有任何一种浏览器能编码 MP3，所以本站的音频导出统一是 WAV；Safari 录 MP4/AAC，Chrome 与 Firefox 录 WebM/Opus。
          </p>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>运行时能力</CardTitle>
        </CardHeader>
        <CardContent>
          <ul className="list-disc pl-5 text-sm">
            {env.map((fact) => (
              <li key={fact}>{fact}</li>
            ))}
          </ul>
        </CardContent>
      </Card>
    </div>
  );
}

function Table({ rows }: { rows: { label: string; mime: string; note: string; value: string }[] }) {
  return (
    <table className="w-full text-sm">
      <thead className="text-xs text-muted-foreground">
        <tr>
          <th className="py-1 text-left">格式</th>
          <th className="py-1 text-left">说明</th>
          <th className="py-1 text-right">结果</th>
        </tr>
      </thead>
      <tbody>
        {rows.map((row) => {
          const result = verdict(row.value);
          return (
            <tr key={row.mime} className="border-t align-top">
              <td className="py-2">
                <div>{row.label}</div>
                <div className="font-mono text-[10px] text-muted-foreground">{row.mime}</div>
              </td>
              <td className="py-2 text-muted-foreground">{row.note}</td>
              <td className={`py-2 text-right ${result.tone}`}>{result.text}</td>
            </tr>
          );
        })}
      </tbody>
    </table>
  );
}
