"use client";

/**
 * Subtitle drift fixer: constant offset, or two-point linear retiming when the
 * error grows across the timeline (different frame rate, different cut).
 */

import { useEffect, useMemo, useState } from "react";
import { Download } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { FileDropShell } from "@/components/tools/shells/FileDropShell";
import { downloadBlob } from "@/lib/tools-kit/download";
import { linearRemap, parseSubtitles, serializeSubtitles, shiftCues, type Cue, type SubtitleFormat } from "@/lib/tools-kit/subtitle";
import { formatDuration } from "@/lib/tools-kit/timecode";
import { MAX_BYTES } from "@/lib/tools-kit/types";

/**
 * Anchors are clock times, not frame counts: a subtitle file carries milliseconds,
 * so asking for SMPTE frames here would force a frame-rate guess the file never
 * records. Accepts `H:MM:SS.mmm` and `MM:SS.mmm`.
 */
function anchorToMs(text: string): number | null {
  const match = text.trim().match(/^(?:([\d]+):)?(\d{1,2}):(\d{1,2})(?:[.,](\d{1,3}))?$/);
  if (!match) return null;
  const hours = Number(match[1] ?? 0);
  const minutes = Number(match[2]);
  const seconds = Number(match[3]);
  const fraction = match[4] ?? "0";
  const millis = fraction.length === 1 ? Number(fraction) * 100 : fraction.length === 2 ? Number(fraction) * 10 : Number(fraction);
  return ((hours * 60 + minutes) * 60 + seconds) * 1000 + millis;
}

export default function SubtitleDriftFixerTool() {
  return (
    <FileDropShell
      accept=".srt,.vtt,.ass,.ssa,text/plain"
      maxBytes={MAX_BYTES.text}
      maxFiles={1}
      instructions="把字幕时间轴上错的位置拧回来：整轨平移一个固定偏移，或按两个参考点做线性伸缩（适合帧率不同、片头被剪过导致的越到后面越偏）。"
      renderResult={(files, { clear }) => <Fixer file={files[0]} clear={clear} />}
    />
  );
}

function Fixer({ file, clear }: { file: File; clear: () => void }) {
  const [source, setSource] = useState("");
  const [cues, setCues] = useState<Cue[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [mode, setMode] = useState<"offset" | "two-point">("offset");
  const [offsetSeconds, setOffsetSeconds] = useState("0");
  const [outFormat, setOutFormat] = useState<"keep" | SubtitleFormat>("keep");
  const [anchorA, setAnchorA] = useState("00:00:00.000");
  const [targetA, setTargetA] = useState("00:00:00.000");
  const [anchorB, setAnchorB] = useState("00:10:00.000");
  const [targetB, setTargetB] = useState("00:10:00.000");

  useEffect(() => {
    let alive = true;
    setCues(null);
    setError(null);
    file
      .text()
      .then((text) => {
        if (!alive) return;
        setSource(text);
        const parsed = parseSubtitles(text);
        if (!parsed.ok) {
          setError(parsed.issues.map((issue) => issue.message).join(" "));
          return;
        }
        setCues(parsed.value);
        if (parsed.value.length > 1) {
          const last = parsed.value[parsed.value.length - 1];
          setAnchorB(formatDuration(last.endMs));
          setTargetB(formatDuration(last.endMs));
        }
      })
      .catch(() => {
        if (alive) setError("读取文件失败。");
      });
    return () => {
      alive = false;
    };
  }, [file]);

  const originalFormat: SubtitleFormat = useMemo(() => {
    if (/^\uFEFF?WEBVTT/.test(source)) return "vtt";
    if (/\[Events\]/i.test(source)) return "ass";
    return "srt";
  }, [source]);

  const result = useMemo(() => {
    if (!cues) return null;
    try {
      let retimed: Cue[];
      if (mode === "offset") {
        const offsetMs = Number(offsetSeconds) * 1000;
        if (!Number.isFinite(offsetMs)) return { error: "偏移量要填数字（秒，可为负）。" };
        retimed = shiftCues(cues, offsetMs);
      } else {
        const a = anchorToMs(anchorA);
        const aTarget = anchorToMs(targetA);
        const b = anchorToMs(anchorB);
        const bTarget = anchorToMs(targetB);
        if (a === null || aTarget === null || b === null || bTarget === null) {
          return { error: "时间要写成 时:分:秒.毫秒，例如 00:10:00.480。" };
        }
        retimed = linearRemap(cues, a, aTarget, b, bTarget);
      }
      const format = outFormat === "keep" ? originalFormat : outFormat;
      return { cues: retimed, text: serializeSubtitles(retimed, format), format };
    } catch (caught) {
      return { error: caught instanceof Error ? caught.message : "处理失败。" };
    }
  }, [cues, mode, offsetSeconds, anchorA, anchorB, targetA, targetB, outFormat, originalFormat]);

  const shiftedCount = useMemo(() => {
    if (!cues || !result || !("cues" in result) || !result.cues) return 0;
    return result.cues.filter((cue, index) => cue.startMs !== cues[index]?.startMs).length;
  }, [cues, result]);

  const ext = result && "format" in result && result.format ? result.format : originalFormat;

  return (
    <div className="space-y-4">
      <div className="text-sm text-muted-foreground">
        {file.name} · 识别为 {originalFormat.toUpperCase()} · {cues ? `${cues.length} 条` : "解析中"}
      </div>
      {error ? <p className="text-sm text-destructive">{error}</p> : null}

      <div className="grid gap-4 sm:grid-cols-2">
        <div className="space-y-2">
          <Label>修正方式</Label>
          <Select value={mode} onValueChange={(value) => setMode(value as "offset" | "two-point")}>
            <SelectTrigger>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="offset">整轨平移固定偏移</SelectItem>
              <SelectItem value="two-point">两点线性伸缩</SelectItem>
            </SelectContent>
          </Select>
          <p className="text-xs text-muted-foreground">
            {mode === "offset"
              ? "整轨早/晚固定秒数时用它：字幕比嘴快 1.2 秒，就填 -1.2。"
              : "越往后越偏时用它：找两个能对齐的位置，一个靠前一个靠后，误差会按比例摊平。"}
          </p>
        </div>
        <div className="space-y-2">
          <Label>输出格式</Label>
          <Select value={outFormat} onValueChange={(value) => setOutFormat(value as typeof outFormat)}>
            <SelectTrigger>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="keep">与原文件一致</SelectItem>
              <SelectItem value="srt">SRT</SelectItem>
              <SelectItem value="vtt">WebVTT</SelectItem>
              <SelectItem value="ass">ASS/SSA</SelectItem>
            </SelectContent>
          </Select>
        </div>
      </div>

      {mode === "offset" ? (
        <div className="max-w-xs space-y-2">
          <Label htmlFor="offset">偏移（秒，正数=推后，负数=提前）</Label>
          <Input id="offset" value={offsetSeconds} onChange={(event) => setOffsetSeconds(event.target.value)} inputMode="decimal" />
        </div>
      ) : (
        <div className="grid gap-3 sm:grid-cols-2">
          <Anchor id="a-src" label="参考点 1：字幕里的时间" value={anchorA} onChange={setAnchorA} />
          <Anchor id="a-dst" label="参考点 1：应落在" value={targetA} onChange={setTargetA} />
          <Anchor id="b-src" label="参考点 2：字幕里的时间" value={anchorB} onChange={setAnchorB} />
          <Anchor id="b-dst" label="参考点 2：应落在" value={targetB} onChange={setTargetB} />
        </div>
      )}

      {result && "error" in result && result.error ? <p className="text-sm text-destructive">{result.error}</p> : null}

      {result && "text" in result && result.text && cues ? (
        <div className="space-y-3 rounded-lg border p-4">
          <p className="text-sm">
            共 {cues.length} 条，{shiftedCount} 条时间被改动。
            {result.cues && result.cues[0] ? ` 首条 ${formatDuration(result.cues[0].startMs)}` : ""}
            {result.cues && result.cues.at(-1) ? ` · 末条结束 ${formatDuration(result.cues.at(-1)!.endMs)}` : ""}
          </p>
          <ul className="max-h-48 space-y-1 overflow-auto text-xs text-muted-foreground">
            {result.cues?.slice(0, 20).map((cue, index) => (
              <li key={index} className="tabular-nums">
                {cue.index}. {formatDuration(cue.startMs)} → {formatDuration(cue.endMs)}
              </li>
            ))}
          </ul>
          <div className="flex flex-wrap gap-2">
            <Button
              type="button"
              onClick={() =>
                downloadBlob(
                  new Blob([result.text!], { type: "text/plain;charset=utf-8" }),
                  `${file.name.replace(/\.[^.]+$/, "")}-retimed.${ext === "vtt" ? "vtt" : ext === "ass" ? "ass" : "srt"}`,
                )
              }
            >
              <Download className="mr-2 h-4 w-4" />
              下载修正后的字幕
            </Button>
            <Button type="button" variant="outline" onClick={clear}>
              换一个文件
            </Button>
          </div>
        </div>
      ) : null}
    </div>
  );
}

function Anchor({ id, label, value, onChange }: { id: string; label: string; value: string; onChange: (next: string) => void }) {
  return (
    <div className="space-y-2">
      <Label htmlFor={id}>{label}</Label>
      <Input id={id} value={value} onChange={(event) => onChange(event.target.value)} placeholder="00:10:00.480" />
    </div>
  );
}
