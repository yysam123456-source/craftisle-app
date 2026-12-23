"use client";

/** Subtitle QC: reading speed, line shape, timing overlaps. */

import { useEffect, useMemo, useState } from "react";
import { FileDropShell } from "@/components/tools/shells/FileDropShell";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { checkCues, detectFormat, parseSubtitles, totalCueDurationMs, type CheckOptions, type Cue, type CueIssue } from "@/lib/tools-kit/subtitle";
import { formatDuration } from "@/lib/tools-kit/timecode";
import { MAX_BYTES } from "@/lib/tools-kit/types";

const CODE_LABELS: Record<string, string> = {
  "negative-duration": "时长为零或负",
  "short-duration": "停留过短",
  "long-duration": "停留过长",
  overlap: "时间重叠",
  "short-gap": "间隔过短",
  "reading-speed": "阅读速度过快",
  "empty-text": "空字幕",
  "too-many-lines": "行数过多",
  "line-too-long": "单行过长",
};

export default function SubtitleCheckerTool() {
  return (
    <FileDropShell
      accept=".srt,.vtt,.ass,.ssa,text/plain"
      maxBytes={MAX_BYTES.text}
      maxFiles={1}
      instructions="检查字幕能不能读：阅读速度（字/秒）、单行长度、行数、停留时长、时间轴重叠。SRT、WebVTT、ASS 都支持，全部在本机解析。"
      renderResult={(files, { clear }) => <Checker file={files[0]} clear={clear} />}
    />
  );
}

function Checker({ file, clear }: { file: File; clear: () => void }) {
  const [cues, setCues] = useState<Cue[] | null>(null);
  const [format, setFormat] = useState<string>("");
  const [error, setError] = useState<string | null>(null);
  const [maxCps, setMaxCps] = useState("21");
  const [maxLineLength, setMaxLineLength] = useState("42");
  const [maxLines, setMaxLines] = useState("2");
  const [minDuration, setMinDuration] = useState("700");
  const [maxDuration, setMaxDuration] = useState("7000");
  const [minGap, setMinGap] = useState("0");

  useEffect(() => {
    let alive = true;
    setCues(null);
    setError(null);
    file
      .text()
      .then((text) => {
        if (!alive) return;
        const parsed = parseSubtitles(text);
        if (!parsed.ok) {
          setError(parsed.issues.map((issue) => issue.message).join(" "));
          return;
        }
        setCues(parsed.value);
        const detected = detectFormat(text);
        setFormat(detected === "vtt" ? "WebVTT" : detected === "ass" ? "ASS/SSA" : "SRT");
      })
      .catch(() => {
        if (alive) setError("读取文件失败。");
      });
    return () => {
      alive = false;
    };
  }, [file]);

  const options: CheckOptions = useMemo(
    () => ({
      maxCps: Number(maxCps) || 21,
      maxLineLength: Number(maxLineLength) || 42,
      maxLines: Number(maxLines) || 2,
      minDurationMs: Number(minDuration) || 700,
      maxDurationMs: Number(maxDuration) || 7000,
      minGapMs: Number(minGap) || 0,
    }),
    [maxCps, maxLineLength, maxLines, minDuration, maxDuration, minGap],
  );

  const issues: CueIssue[] = useMemo(() => (cues ? checkCues(cues, options) : []), [cues, options]);

  const counts = useMemo(() => {
    const map = new Map<string, number>();
    for (const issue of issues) map.set(issue.code, (map.get(issue.code) ?? 0) + 1);
    return [...map.entries()].sort((a, b) => b[1] - a[1]);
  }, [issues]);

  const errors = issues.filter((issue) => issue.level === "error").length;

  return (
    <div className="space-y-4">
      <div className="text-sm text-muted-foreground">
        {file.name} · {format || "识别中"}
        {cues ? ` · ${cues.length} 条 · 字幕总时长 ${formatDuration(totalCueDurationMs(cues))}` : ""}
      </div>

      {error ? <p className="text-sm text-destructive">{error}</p> : null}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
        <Field id="max-cps" label="阅读速度上限（字/秒）" value={maxCps} onChange={setMaxCps} hint="中文常用 9–12，西文 15–21" />
        <Field id="max-line" label="单行字符上限" value={maxLineLength} onChange={setMaxLineLength} hint="428 宽画面约 42 个西文字符" />
        <Field id="max-lines" label="行数上限" value={maxLines} onChange={setMaxLines} />
        <Field id="min-dur" label="最短停留（ms）" value={minDuration} onChange={setMinDuration} />
        <Field id="max-dur" label="最长停留（ms）" value={maxDuration} onChange={setMaxDuration} />
        <Field id="min-gap" label="最小间隔（ms）" value={minGap} onChange={setMinGap} hint="0 表示不检查" />
      </div>

      {cues ? (
        <div className="space-y-3">
          <div className="flex flex-wrap gap-2 text-sm">
            <Badge tone={errors > 0 ? "bad" : "good"}>{errors} 个必须修</Badge>
            <Badge tone={issues.length - errors > 0 ? "warn" : "good"}>{issues.length - errors} 个建议修</Badge>
            {issues.length === 0 ? <span className="text-muted-foreground">按当前阈值没有发现问题。</span> : null}
          </div>

          {counts.length > 0 ? (
            <div className="flex flex-wrap gap-2 text-xs">
              {counts.map(([code, count]) => (
                <span key={code} className="rounded-full border px-2 py-1">
                  {CODE_LABELS[code] ?? code} × {count}
                </span>
              ))}
            </div>
          ) : null}

          {issues.length > 0 ? (
            <ul className="max-h-96 space-y-1 overflow-auto rounded-lg border p-3 text-sm">
              {issues.slice(0, 300).map((issue, position) => (
                <li key={`${issue.code}-${issue.cue}-${position}`} className="flex gap-2">
                  <span className={issue.level === "error" ? "text-destructive" : "text-amber-600"}>
                    {issue.level === "error" ? "必改" : "建议"}
                  </span>
                  <span>{issue.message}</span>
                </li>
              ))}
              {issues.length > 300 ? <li className="text-muted-foreground">另有 {issues.length - 300} 条未列出。</li> : null}
            </ul>
          ) : null}

          <button type="button" className="text-sm underline" onClick={clear}>
            换一个文件
          </button>
        </div>
      ) : null}
    </div>
  );
}

function Field({
  id,
  label,
  value,
  onChange,
  hint,
}: {
  id: string;
  label: string;
  value: string;
  onChange: (next: string) => void;
  hint?: string;
}) {
  return (
    <div className="space-y-1">
      <Label htmlFor={id}>{label}</Label>
      <Input id={id} value={value} onChange={(event) => onChange(event.target.value)} inputMode="numeric" />
      {hint ? <p className="text-xs text-muted-foreground">{hint}</p> : null}
    </div>
  );
}

function Badge({ tone, children }: { tone: "good" | "warn" | "bad"; children: React.ReactNode }) {
  const className =
    tone === "bad" ? "bg-destructive/10 text-destructive" : tone === "warn" ? "bg-amber-500/10 text-amber-700" : "bg-emerald-500/10 text-emerald-700";
  return <span className={`rounded-full px-3 py-1 font-medium ${className}`}>{children}</span>;
}
