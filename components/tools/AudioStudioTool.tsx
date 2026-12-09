"use client";

import { useCallback, useMemo, useRef, useState, useEffect } from "react";
import { useIncomingFile } from "@/lib/file-store/use-incoming-file";
import { Upload, Download, RotateCcw, Trash2, Sparkles, AlertTriangle } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  decodeFile,
  applyOps,
  analyze,
  computePeaks,
  encodeWav,
  durationOf,
  AUDIO_PRESETS,
  type AudioData,
  type AudioOp,
} from "@/lib/audio-studio";

const OP_LABEL: Record<AudioOp["type"], string> = {
  trim: "Trim",
  gain: "Volume",
  fade: "Fade in / out",
  reverse: "Reverse",
  speed: "Speed",
  removeSilence: "Remove silence",
  mono: "Stereo → Mono",
  normalize: "Normalize",
};

function Waveform({ data, color = "#3b82f6" }: { data: AudioData | null; color?: string }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const canvas = ref.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    const w = canvas.width;
    const h = canvas.height;
    ctx.clearRect(0, 0, w, h);
    ctx.fillStyle = "#f1f5f9";
    ctx.fillRect(0, 0, w, h);
    if (!data) {
      ctx.fillStyle = "#94a3b8";
      ctx.font = "12px sans-serif";
      ctx.textAlign = "center";
      ctx.fillText("Load an audio file to see the waveform", w / 2, h / 2);
      return;
    }
    const peaks = computePeaks(data, w);
    ctx.fillStyle = color;
    for (let i = 0; i < peaks.length; i += 1) {
      const amp = Math.max(1, peaks[i] * (h / 2));
      ctx.fillRect(i, h / 2 - amp, 1, amp * 2);
    }
  }, [data, color]);
  return <canvas ref={ref} width={720} height={140} className="w-full rounded-md border" />;
}

/** Render one editable control block per operation. */
function OpEditor({
  op,
  index,
  duration,
  onChange,
  onRemove,
}: {
  op: AudioOp;
  index: number;
  duration: number;
  onChange: (next: AudioOp) => void;
  onRemove: () => void;
}) {
  const num = (label: string, value: number, min: number, max: number, step: number, apply: (v: number) => void) => (
    <label className="flex items-center gap-2 text-xs text-muted-foreground">
      {label}
      <input
        type="number"
        value={value}
        min={min}
        max={max}
        step={step}
        onChange={(e) => apply(Number(e.target.value))}
        className="w-20 rounded border bg-background px-2 py-1 text-sm text-foreground"
      />
    </label>
  );

  return (
    <div className="rounded-lg border bg-muted/10 p-3 space-y-2">
      <div className="flex items-center justify-between">
        <Badge variant="secondary">{index + 1}. {OP_LABEL[op.type]}</Badge>
        <Button variant="ghost" size="sm" onClick={onRemove} aria-label="Remove operation">
          <Trash2 className="h-4 w-4" />
        </Button>
      </div>
      {op.type === "trim" && (
        <div className="flex flex-wrap gap-3">
          {num("Start (s)", op.start, 0, duration, 0.1, (v) => onChange({ ...op, start: v }))}
          {num("End (s)", op.end, 0, duration, 0.1, (v) => onChange({ ...op, end: v }))}
        </div>
      )}
      {op.type === "gain" && (
        <div className="flex flex-wrap items-center gap-3">
          {num("dB", op.db, -60, 20, 1, (v) => onChange({ ...op, db: v }))}
          <input type="range" min={-40} max={12} step={1} value={op.db} onChange={(e) => onChange({ ...op, db: Number(e.target.value) })} />
        </div>
      )}
      {op.type === "fade" && (
        <div className="flex flex-wrap gap-3">
          {num("In (s)", op.inSec, 0, 30, 0.1, (v) => onChange({ ...op, inSec: v }))}
          {num("Out (s)", op.outSec, 0, 30, 0.1, (v) => onChange({ ...op, outSec: v }))}
        </div>
      )}
      {op.type === "speed" && (
        <div className="flex flex-wrap items-center gap-3">
          {num("Rate", op.rate, 0.25, 4, 0.05, (v) => onChange({ ...op, rate: v }))}
          <span className="text-xs text-amber-600">Changing speed also changes pitch</span>
        </div>
      )}
      {op.type === "removeSilence" && (
        <div className="flex flex-wrap gap-3">
          {num("Threshold dB", op.thresholdDb, -80, 0, 1, (v) => onChange({ ...op, thresholdDb: v }))}
          {num("Min silence (ms)", op.minSilenceMs, 50, 5000, 50, (v) => onChange({ ...op, minSilenceMs: v }))}
          {num("Keep pad (ms)", op.padMs, 0, 1000, 20, (v) => onChange({ ...op, padMs: v }))}
        </div>
      )}
      {op.type === "normalize" && (
        <div className="flex flex-wrap items-center gap-3">
          <select
            value={op.mode}
            onChange={(e) => onChange({ ...op, mode: e.target.value as "peak" | "rms" })}
            className="rounded border bg-background px-2 py-1 text-sm"
          >
            <option value="peak">Peak</option>
            <option value="rms">RMS (approx. loudness)</option>
          </select>
          {num("Target dB", op.targetDb, -60, 0, 1, (v) => onChange({ ...op, targetDb: v }))}
          <span className="text-xs text-amber-600">Approx. dBFS, not broadcast LUFS</span>
        </div>
      )}
      {(op.type === "reverse" || op.type === "mono") && (
        <p className="text-xs text-muted-foreground">
          {op.type === "reverse" ? "Reverses each channel in place." : "Mixes all channels down to one."}
        </p>
      )}
    </div>
  );
}

/**
 * Audio Studio — P0-4. Waveform + operation stack + creator presets + WAV export.
 * All processing stays in the browser; files are never uploaded.
 */
export default function AudioStudioTool() {
  const [data, setData] = useState<AudioData | null>(null);
  const [ops, setOps] = useState<AudioOp[]>([]);
  const [busy, setBusy] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  const handleFile = useCallback(async (file?: File) => {
    if (!file) return;
    setBusy(true);
    try {
      const decoded = await decodeFile(file);
      setData(decoded);
      setOps([{ type: "trim", start: 0, end: durationOf(decoded) }]);
      toast.success(`Loaded ${file.name} · ${decoded.channels.length}ch · ${(decoded.sampleRate / 1000).toFixed(1)}kHz`);
    } catch {
      toast.error("This browser could not decode that audio file");
    } finally {
      setBusy(false);
    }
  }, []);

  // 接住拖放/上一工具交出的音频
  useIncomingFile(handleFile);

  const duration = useMemo(() => (data ? durationOf(data) : 0), [data]);
  const result = useMemo(() => (data ? applyOps(data, ops) : null), [data, ops]);
  const sourceInfo = useMemo(() => (data ? analyze(data) : null), [data]);
  const resultInfo = useMemo(() => (result ? analyze(result) : null), [result]);

  const addOp = (op: AudioOp) => setOps((prev) => [...prev, op]);
  const updateOp = (index: number, next: AudioOp) =>
    setOps((prev) => prev.map((o, i) => (i === index ? next : o)));
  const removeOp = (index: number) => setOps((prev) => prev.filter((_, i) => i !== index));
  const applyPreset = (name: string) => {
    const preset = AUDIO_PRESETS[name];
    if (!preset) return;
    setOps(preset.map((o) => ({ ...o })));
    toast.success(`Applied "${name}" preset`);
  };

  const download = () => {
    if (!result) return;
    const blob = encodeWav(result);
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "audio-studio-output.wav";
    a.click();
    URL.revokeObjectURL(url);
    toast.success("Downloaded WAV");
  };

  return (
    <div className="space-y-6">
      <div className="rounded-xl border border-dashed bg-muted/20 p-4">
        <div className="flex flex-wrap items-center gap-3">
          <input
            ref={fileRef}
            type="file"
            accept="audio/*,.mp3,.wav,.m4a,.ogg,.flac"
            className="hidden"
            onChange={(e) => void handleFile(e.target.files?.[0])}
          />
          <Button onClick={() => fileRef.current?.click()} variant="outline" size="sm" disabled={busy}>
            <Upload className="mr-1 h-4 w-4" /> {busy ? "Decoding…" : "Choose audio"}
          </Button>
          <span className="text-sm text-muted-foreground">
            drop or choose · MP3/WAV/M4A/OGG · decoded locally, nothing uploaded
          </span>
          {data && (
            <Button variant="ghost" size="sm" onClick={() => { setData(null); setOps([]); }}>
              <RotateCcw className="mr-1 h-4 w-4" /> Reset
            </Button>
          )}
        </div>
        {/* Allow dropping onto the input zone */}
        <div
          onDragOver={(e) => e.preventDefault()}
          onDrop={(e) => {
            e.preventDefault();
            void handleFile(e.dataTransfer.files?.[0]);
          }}
          className="mt-3"
        >
          <Waveform data={data} />
        </div>
      </div>

      {sourceInfo && (
        <div className="flex flex-wrap gap-2 text-xs">
          <Badge variant="outline">Duration {sourceInfo.duration.toFixed(2)}s</Badge>
          <Badge variant="outline">Peak {sourceInfo.peakDb.toFixed(1)} dB</Badge>
          <Badge variant="outline">RMS {sourceInfo.rmsDb.toFixed(1)} dB</Badge>
          <Badge variant="outline">{sourceInfo.channels} channel(s)</Badge>
          <Badge variant="outline">{(sourceInfo.sampleRate / 1000).toFixed(1)} kHz</Badge>
        </div>
      )}

      <div className="space-y-2">
        <div className="flex items-center gap-2 flex-wrap">
          <Sparkles className="h-4 w-4 text-primary" />
          <span className="text-sm font-medium">Creator presets</span>
          {Object.keys(AUDIO_PRESETS).map((name) => (
            <Button key={name} size="sm" variant="secondary" onClick={() => applyPreset(name)} disabled={!data}>
              {name}
            </Button>
          ))}
        </div>
        <p className="text-xs text-muted-foreground">
          Podcast / voiceover presets cut long silences, normalize level and add micro fades in one click.
        </p>
      </div>

      <div className="space-y-3">
        <div className="flex items-center justify-between flex-wrap gap-2">
          <span className="text-sm font-medium">Operation stack (applied top → bottom)</span>
          <div className="flex flex-wrap gap-2">
            {(["trim", "gain", "fade", "reverse", "speed", "removeSilence", "mono", "normalize"] as AudioOp["type"][]).map((t) => (
              <Button key={t} size="sm" variant="outline" onClick={() => addOp(
                t === "trim" ? { type: "trim", start: 0, end: duration }
                : t === "gain" ? { type: "gain", db: 0 }
                : t === "fade" ? { type: "fade", inSec: 0.05, outSec: 0.05 }
                : t === "reverse" ? { type: "reverse" }
                : t === "speed" ? { type: "speed", rate: 1 }
                : t === "removeSilence" ? { type: "removeSilence", thresholdDb: -42, minSilenceMs: 500, padMs: 150 }
                : t === "mono" ? { type: "mono" }
                : { type: "normalize", mode: "peak", targetDb: -3 }
              )} disabled={!data}>
                + {OP_LABEL[t]}
              </Button>
            ))}
          </div>
        </div>
        {ops.length === 0 && <p className="text-sm text-muted-foreground">No operations yet. Add one above or use a preset.</p>}
        {ops.map((op, i) => (
          <OpEditor
            key={`${op.type}-${i}`}
            op={op}
            index={i}
            duration={duration}
            onChange={(next) => updateOp(i, next)}
            onRemove={() => removeOp(i)}
          />
        ))}
      </div>

      {result && resultInfo && (
        <div className="space-y-3 rounded-xl border p-4">
          <div className="flex items-center justify-between flex-wrap gap-2">
            <span className="text-sm font-medium">Result preview</span>
            <div className="flex flex-wrap gap-2 text-xs">
              <Badge variant="outline">{resultInfo.duration.toFixed(2)}s</Badge>
              <Badge variant="outline">Peak {resultInfo.peakDb.toFixed(1)} dB</Badge>
              <Badge variant="outline">RMS {resultInfo.rmsDb.toFixed(1)} dB</Badge>
            </div>
          </div>
          <Waveform data={result} color="#16a34a" />
          <Button onClick={download} disabled={!ops.length}>
            <Download className="mr-1 h-4 w-4" /> Download WAV
          </Button>
        </div>
      )}

      <div className="flex gap-2 rounded-lg border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900 dark:bg-amber-950/30 dark:text-amber-200">
        <AlertTriangle className="h-4 w-4 shrink-0" />
        <span>
          Honest limits: output is always 16-bit PCM WAV. Speed changes also change pitch (no time-stretch).
          Normalization targets approximate dBFS, not a certified LUFS loudness standard. Large files may be
          slow because decoding and processing happen in this tab.
        </span>
      </div>
    </div>
  );
}
