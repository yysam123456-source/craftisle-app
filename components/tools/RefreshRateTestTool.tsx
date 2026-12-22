"use client";

/**
 * Refresh Rate Test — samples requestAnimationFrame deltas and reports the
 * median rate, jitter and dropped frames. The rate comes from the median, not
 * the mean, so one background tab stall cannot fake a 30 Hz display.
 */

import { useEffect, useRef, useState } from "react";
import { Gauge, Play, Square } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { refreshStats, type RefreshStats } from "@/lib/tools-kit/device-metrics";

const TARGET_SAMPLES = 240;

export default function RefreshRateTestTool() {
  const [running, setRunning] = useState(false);
  const [stats, setStats] = useState<RefreshStats | null>(null);
  const [histogram, setHistogram] = useState<{ bucket: string; count: number }[]>([]);
  const [phase, setPhase] = useState(0);
  const frameRef = useRef<number | null>(null);
  const samplesRef = useRef<number[]>([]);
  const lastRef = useRef<number>(0);

  const stop = () => {
    if (frameRef.current !== null) cancelAnimationFrame(frameRef.current);
    frameRef.current = null;
    setRunning(false);
    const collected = samplesRef.current;
    const result = refreshStats(collected);
    setStats(result);
    const buckets = [
      { label: "≤ 7 ms", test: (t: number) => t <= 7 },
      { label: "7–9 ms", test: (t: number) => t > 7 && t <= 9 },
      { label: "9–12 ms", test: (t: number) => t > 9 && t <= 12 },
      { label: "12–18 ms", test: (t: number) => t > 12 && t <= 18 },
      { label: "18–25 ms", test: (t: number) => t > 18 && t <= 25 },
      { label: "> 25 ms", test: (t: number) => t > 25 },
    ];
    setHistogram(
      buckets.map((bucket) => ({
        bucket: bucket.label,
        count: collected.filter((t) => bucket.test(t)).length,
      }))
    );
  };

  const start = () => {
    samplesRef.current = [];
    setStats(null);
    setHistogram([]);
    setRunning(true);
    lastRef.current = 0;

    const tick = (now: number) => {
      if (lastRef.current) {
        samplesRef.current.push(now - lastRef.current);
        setPhase((value) => (value + 6) % 360);
      }
      lastRef.current = now;
      if (samplesRef.current.length >= TARGET_SAMPLES) {
        setRunning(false);
        const collected = samplesRef.current;
        setStats(refreshStats(collected));
        const buckets = [
          { label: "≤ 7 ms", test: (t: number) => t <= 7 },
          { label: "7–9 ms", test: (t: number) => t > 7 && t <= 9 },
          { label: "9–12 ms", test: (t: number) => t > 9 && t <= 12 },
          { label: "12–18 ms", test: (t: number) => t > 12 && t <= 18 },
          { label: "18–25 ms", test: (t: number) => t > 18 && t <= 25 },
          { label: "> 25 ms", test: (t: number) => t > 25 },
        ];
        setHistogram(
          buckets.map((bucket) => ({
            bucket: bucket.label,
            count: collected.filter((t) => bucket.test(t)).length,
          }))
        );
        frameRef.current = null;
        return;
      }
      frameRef.current = requestAnimationFrame(tick);
    };
    frameRef.current = requestAnimationFrame(tick);
  };

  useEffect(() => () => {
    if (frameRef.current !== null) cancelAnimationFrame(frameRef.current);
  }, []);

  const maxCount = Math.max(1, ...histogram.map((row) => row.count));

  return (
    <div className="space-y-5">
      <Card>
        <CardContent className="flex flex-col items-center gap-5 py-8">
          <div
            className="h-24 w-24 rounded-full border-4 border-primary/30 border-t-primary transition-transform duration-75"
            style={{ transform: `rotate(${phase}deg)` }}
          />
          <p className="text-center text-sm text-muted-foreground">
            {running
              ? "Measuring. Keep this tab in front and avoid scrolling."
              : `Ready. ${TARGET_SAMPLES} frames take about ${(TARGET_SAMPLES / 60).toFixed(0)} s at 60 Hz.`}
          </p>
          <Button onClick={running ? stop : start} variant={running ? "outline" : "default"}>
            {running ? <Square className="mr-2 h-4 w-4" /> : <Play className="mr-2 h-4 w-4" />}
            {running ? "Stop early" : "Start test"}
          </Button>
        </CardContent>
      </Card>

      {stats ? (
        <>
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="flex items-center gap-2 text-base">
                <Gauge className="h-4 w-4 text-muted-foreground" />
                {stats.fps.toFixed(1)} fps
                {stats.matchedTier ? (
                  <span className="rounded bg-primary/10 px-2 py-0.5 text-xs font-medium text-primary">
                    looks like {stats.matchedTier} Hz
                  </span>
                ) : null}
              </CardTitle>
            </CardHeader>
            <CardContent className="grid gap-3 sm:grid-cols-2">
              {[
                { label: "Median frame", value: `${stats.medianFrameMs} ms` },
                { label: "Jitter (mean deviation)", value: `${stats.jitterMs} ms` },
                { label: "Longest frame", value: `${stats.worstFrameMs} ms` },
                { label: "Frames over 1.5× median", value: String(stats.dropped) },
              ].map((row) => (
                <div key={row.label} className="rounded-lg border p-3">
                  <div className="text-xs uppercase tracking-wide text-muted-foreground">{row.label}</div>
                  <div className="mt-1 font-mono text-lg">{row.value}</div>
                </div>
              ))}
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-base">Frame time distribution ({stats.samples} frames)</CardTitle>
            </CardHeader>
            <CardContent className="space-y-2">
              {histogram.map((row) => (
                <div key={row.bucket} className="flex items-center gap-3">
                  <span className="w-20 text-xs text-muted-foreground">{row.bucket}</span>
                  <div className="h-3 flex-1 rounded bg-muted">
                    <div className="h-3 rounded bg-primary" style={{ width: `${(row.count / maxCount) * 100}%` }} />
                  </div>
                  <span className="w-10 text-right font-mono text-xs">{row.count}</span>
                </div>
              ))}
              <p className="pt-2 text-xs text-muted-foreground">
                A single pile at 16.7 ms is a 60 Hz panel; a pile at 6.9 ms is 144 Hz. Two piles means the compositor is
                throttling some frames.
              </p>
            </CardContent>
          </Card>
        </>
      ) : null}
    </div>
  );
}
