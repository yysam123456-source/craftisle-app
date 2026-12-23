"use client";

/** CUE sheet plus a single audio file: play and export the split. */

import { useEffect, useMemo, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { FileDropShell } from "@/components/tools/shells/FileDropShell";
import { Textarea } from "@/components/ui/textarea";
import { downloadText } from "@/lib/tools-kit/download";
import { cueToCsv, parseCue, secondsToMsf, trackDuration } from "@/lib/tools-kit/cue-sheet";
import { fmtBytes } from "@/lib/tools-kit/format";
import { MAX_BYTES } from "@/lib/tools-kit/types";

export default function BinCuePlayerTool() {
  return (
    <FileDropShell
      accept=".cue,audio/*,.flac,.wav,.mp3,.ape,.m4a"
      maxBytes={MAX_BYTES.audio}
      maxFiles={2}
      instructions="拖一个 .cue 和它对应的整轨音频，就能按曲目分段试听并导出曲目表。CUE 里的时间码按 75 帧/秒解释。"
      renderResult={(files, { clear }) => <Player files={files} clear={clear} />}
    />
  );
}

function Player({ files, clear }: { files: File[]; clear: () => void }) {
  const cueFile = files.find((file) => /\.cue$/i.test(file.name) || file.type === "");
  const audioFile = files.find((file) => file !== cueFile);
  const [cueText, setCueText] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [playing, setPlaying] = useState<number | null>(null);
  const audioRef = useRef<HTMLAudioElement | null>(null);

  useEffect(() => {
    if (!cueFile) return;
    cueFile
      .text()
      .then(setCueText)
      .catch(() => setError("读不出 CUE 文件内容。"));
  }, [cueFile]);

  const sheet = useMemo(() => parseCue(cueText), [cueText]);
  const audioUrl = useMemo(() => (audioFile ? URL.createObjectURL(audioFile) : ""), [audioFile]);

  useEffect(() => {
    return () => {
      if (audioUrl) URL.revokeObjectURL(audioUrl);
    };
  }, [audioUrl]);

  const playTrack = (index: number) => {
    const audio = audioRef.current;
    const track = sheet.tracks[index];
    if (!audio || !track) return;
    audio.currentTime = track.startSeconds;
    void audio.play();
    setPlaying(index);
  };

  useEffect(() => {
    const audio = audioRef.current;
    if (!audio) return;
    const onTime = () => {
      if (playing === null) return;
      const track = sheet.tracks[playing];
      if (!track) return;
      const end = track.endSeconds ?? audio.duration;
      if (Number.isFinite(end) && audio.currentTime >= end) {
        audio.pause();
        setPlaying(null);
      }
    };
    audio.addEventListener("timeupdate", onTime);
    return () => audio.removeEventListener("timeupdate", onTime);
  }, [playing, sheet]);

  return (
    <div className="space-y-4">
      <p className="text-sm text-muted-foreground">
        {cueFile ? cueFile.name : "没有识别到 .cue"} · {audioFile ? `${audioFile.name}（${fmtBytes(audioFile.size)}）` : "没有音频，只能看曲目表"}
      </p>
      {error ? <p className="text-sm text-destructive">{error}</p> : null}

      <Textarea value={cueText} onChange={(event) => setCueText(event.target.value)} rows={8} className="font-mono text-xs" placeholder="把 CUE 内容粘进来也可以" />

      {sheet.issues.length ? (
        <ul className="list-disc pl-5 text-xs text-amber-600">
          {sheet.issues.slice(0, 5).map((issue) => (
            <li key={issue}>{issue}</li>
          ))}
        </ul>
      ) : null}

      {sheet.tracks.length ? (
        <div className="overflow-x-auto rounded-lg border">
          <table className="w-full text-sm">
            <thead className="bg-muted/50 text-xs text-muted-foreground">
              <tr>
                <th className="px-2 py-2 text-left">#</th>
                <th className="px-2 py-2 text-left">曲目</th>
                <th className="px-2 py-2 text-left">起始</th>
                <th className="px-2 py-2 text-left">结束</th>
                <th className="px-2 py-2 text-right">时长</th>
                <th className="px-2 py-2" />
              </tr>
            </thead>
            <tbody>
              {sheet.tracks.map((track, index) => (
                <tr key={`${track.number}-${index}`} className="border-t">
                  <td className="px-2 py-1.5">{track.number}</td>
                  <td className="px-2 py-1.5">{track.title || "—"}</td>
                  <td className="px-2 py-1.5 font-mono text-xs">{secondsToMsf(track.startSeconds)}</td>
                  <td className="px-2 py-1.5 font-mono text-xs">{track.endSeconds === null ? "末尾" : secondsToMsf(track.endSeconds)}</td>
                  <td className="px-2 py-1.5 text-right tabular-nums">{formatShort(trackDuration(track))}</td>
                  <td className="px-2 py-1.5 text-right">
                    <Button size="sm" variant={playing === index ? "default" : "outline"} onClick={() => playTrack(index)} disabled={!audioFile}>
                      {playing === index ? "播放中" : "试听"}
                    </Button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : null}

      {audioUrl ? <audio ref={audioRef} src={audioUrl} controls className="w-full" preload="metadata" /> : null}

      <Button variant="outline" onClick={() => downloadText(cueToCsv(sheet), `${(cueFile?.name ?? "tracks").replace(/\.cue$/i, "")}-tracks.csv`, "text/csv")} disabled={!sheet.tracks.length}>
        导出曲目表 CSV
      </Button>

      <p className="text-xs text-muted-foreground">
        这里只做分段试听和曲目表，不做切割导出：无损切轨要保证帧对齐，用专门的拆分工具更稳。
      </p>

      <button type="button" className="text-sm underline" onClick={clear}>
        换一组文件
      </button>
    </div>
  );
}

function formatShort(seconds: number): string {
  const total = Math.max(0, Math.round(seconds));
  return `${Math.floor(total / 60)}:${String(total % 60).padStart(2, "0")}`;
}
