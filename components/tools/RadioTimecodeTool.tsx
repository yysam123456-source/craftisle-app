"use client";

/** Broadcast airtime to SMPTE timecode, with in/out points for a rundown. */

import { useMemo, useState } from "react";
import { FRAME_RATES, findFrameRate, framesToTimecode, parseTimecode, timecodeToFrames } from "@/lib/tools-kit/timecode";

function pad(value: number): string {
  return String(value).padStart(2, "0");
}

export default function RadioTimecodeTool() {
  const [airtime, setAirtime] = useState("06:00:00");
  const [fps, setFps] = useState(25);
  const [segments, setSegments] = useState("00:02:30\n00:00:30\n00:04:00");

  const rate = findFrameRate(fps);
  const rows = useMemo(() => {
    const start = parseTimecode(airtime);
    if (!start) return [];
    let cursor = timecodeToFrames(start, fps);
    return segments
      .split(/\r?\n/)
      .map((line) => line.trim())
      .filter(Boolean)
      .map((line, index) => {
        const duration = parseTimecode(line);
        if (!duration) return { index: index + 1, in: "—", out: "—", length: line };
        const length = timecodeToFrames(duration, fps);
        const inPoint = framesToTimecode(cursor, fps, rate?.dropFrameCapable ?? false);
        const outPoint = framesToTimecode(cursor + length - 1, fps, rate?.dropFrameCapable ?? false);
        cursor += length;
        return { index: index + 1, in: inPoint, out: outPoint, length: framesToTimecode(length, fps, false) };
      });
  }, [airtime, fps, segments, rate?.dropFrameCapable]);

  const totalFrames = rows.reduce((sum, row) => {
    const tc = parseTimecode(row.length);
    return tc ? sum + timecodeToFrames(tc, fps) : sum;
  }, 0);
  const endFrame = rows.length && parseTimecode(rows[rows.length - 1].out) ? timecodeToFrames(parseTimecode(rows[rows.length - 1].out)!, fps) + 1 : 0;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-end gap-3 text-sm">
        <label className="flex flex-col gap-1">
          <span className="text-xs text-muted-foreground">开播时间（时:分:秒）</span>
          <input className="h-9 w-32 rounded-md border bg-background px-2 tabular-nums" value={airtime} onChange={(event) => setAirtime(event.target.value)} />
        </label>
        <label className="flex flex-col gap-1">
          <span className="text-xs text-muted-foreground">帧率</span>
          <select className="h-9 rounded-md border bg-background px-2" value={fps} onChange={(event) => setFps(Number(event.target.value))}>
            {FRAME_RATES.map((item) => (
              <option key={item.fps} value={item.fps}>
                {item.label}
              </option>
            ))}
          </select>
        </label>
        <p className="text-xs text-muted-foreground">
          {rate ? `${rate.dropFrameCapable ? "支持丢帧" : "非丢帧"} · ${rate.label}` : "未知帧率"}
        </p>
      </div>

      <div className="space-y-2">
        <p className="text-sm font-medium">节目单时长（每行一段 时:分:秒）</p>
        <textarea
          className="min-h-[120px] w-full rounded-md border bg-background p-2 font-mono text-sm"
          value={segments}
          onChange={(event) => setSegments(event.target.value)}
          spellCheck={false}
        />
      </div>

      {rows.length ? (
        <div className="overflow-hidden rounded-md border">
          <table className="w-full text-sm">
            <thead className="bg-muted/40 text-xs text-muted-foreground">
              <tr>
                <th className="p-2 text-left font-medium">#</th>
                <th className="p-2 text-left font-medium">入点</th>
                <th className="p-2 text-left font-medium">出点</th>
                <th className="p-2 text-left font-medium">时长</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((row) => (
                <tr key={row.index} className="border-t">
                  <td className="p-2 tabular-nums text-muted-foreground">{row.index}</td>
                  <td className="p-2 font-mono tabular-nums">{row.in}</td>
                  <td className="p-2 font-mono tabular-nums">{row.out}</td>
                  <td className="p-2 font-mono tabular-nums">{row.length}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <p className="rounded-md border border-destructive/40 p-3 text-sm text-destructive">开播时间不是有效的 时:分:秒。</p>
      )}

      <p className="text-xs text-muted-foreground tabular-nums">
        合计 {framesToTimecode(totalFrames, fps, false)}，结束于 {endFrame ? framesToTimecode(endFrame, fps, rate?.dropFrameCapable ?? false) : "—"}。
        丢帧时间码只在 29.97 与 59.94 这类小数帧率下有意义，数值上跳号、实际不丢画面。
      </p>
      <p className="text-xs text-muted-foreground">时间码从 00:00:00 起算，这里把它平移到开播时刻，方便直接对播出日志。</p>
    </div>
  );
}
