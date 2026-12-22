"use client";

/**
 * Mouse Tester — buttons, wheel, double-click and report rate for a real mouse.
 *
 * The rate is measured only while the pointer moves inside the test area, and
 * it is the interval between `mousemove` events, so a wireless mouse that
 * sleeps between reports shows a low rate rather than a wrong one.
 */

import { useMemo, useRef, useState } from "react";
import { MousePointer2, RotateCcw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { pollingStats, type PollingStats } from "@/lib/tools-kit/device-metrics";

const BUTTON_NAMES = ["Left", "Right", "Middle", "Back", "Forward"];

export default function MouseTesterTool() {
  const [inside, setInside] = useState(false);
  const [position, setPosition] = useState<{ x: number; y: number } | null>(null);
  const [buttons, setButtons] = useState<number[]>([]);
  const [wheel, setWheel] = useState({ x: 0, y: 0 });
  const [clicks, setClicks] = useState<{ left: number; right: number; middle: number; double: number }>({
    left: 0,
    right: 0,
    middle: 0,
    double: 0,
  });
  const [stats, setStats] = useState<PollingStats | null>(null);
  const [capturing, setCapturing] = useState(false);
  const intervalsRef = useRef<number[]>([]);
  const lastMoveRef = useRef(0);

  const handleMove = (event: React.MouseEvent<HTMLDivElement>) => {
    const rect = event.currentTarget.getBoundingClientRect();
    setPosition({ x: Math.round(event.clientX - rect.left), y: Math.round(event.clientY - rect.top) });
    if (capturing) {
      const now = event.timeStamp;
      if (lastMoveRef.current) intervalsRef.current.push(now - lastMoveRef.current);
      lastMoveRef.current = now;
      if (intervalsRef.current.length >= 400) finishCapture();
    }
  };

  const finishCapture = () => {
    setStats(pollingStats(intervalsRef.current));
    setCapturing(false);
    lastMoveRef.current = 0;
  };

  const startCapture = () => {
    intervalsRef.current = [];
    lastMoveRef.current = 0;
    setStats(null);
    setCapturing(true);
  };

  const reset = () => {
    setClicks({ left: 0, right: 0, middle: 0, double: 0 });
    setWheel({ x: 0, y: 0 });
    setStats(null);
    intervalsRef.current = [];
    setCapturing(false);
  };

  const activeButtons = useMemo(() => buttons.map((index) => BUTTON_NAMES[index] ?? `Button ${index}`), [buttons]);

  return (
    <div className="space-y-5">
      <div
        className={`relative flex h-64 select-none items-center justify-center rounded-xl border-2 border-dashed transition-colors ${
          inside ? "border-primary bg-primary/5" : "border-muted"
        }`}
        onMouseEnter={() => setInside(true)}
        onMouseLeave={() => {
          setInside(false);
          setPosition(null);
        }}
        onMouseMove={handleMove}
        onMouseDown={(event) => {
          event.preventDefault();
          setButtons((current) => (current.includes(event.button) ? current : [...current, event.button]));
          setClicks((current) => ({
            ...current,
            left: current.left + (event.button === 0 ? 1 : 0),
            right: current.right + (event.button === 2 ? 1 : 0),
            middle: current.middle + (event.button === 1 ? 1 : 0),
          }));
        }}
        onMouseUp={(event) => setButtons((current) => current.filter((index) => index !== event.button))}
        onDoubleClick={() => setClicks((current) => ({ ...current, double: current.double + 1 }))}
        onContextMenu={(event) => event.preventDefault()}
        onWheel={(event) => {
          event.preventDefault();
          setWheel((current) => ({ x: current.x + event.deltaX, y: current.y + event.deltaY }));
        }}
      >
        {position ? (
          <div className="text-center">
            <div className="font-mono text-3xl font-bold text-primary">
              {position.x} , {position.y}
            </div>
            <div className="mt-1 text-xs text-muted-foreground">px from the top-left of this area</div>
            <div className="mt-3 flex flex-wrap justify-center gap-2">
              {activeButtons.length ? (
                activeButtons.map((name) => (
                  <span key={name} className="rounded bg-primary px-2 py-1 text-xs text-primary-foreground">
                    {name} down
                  </span>
                ))
              ) : (
                <span className="text-xs text-muted-foreground">no button held</span>
              )}
            </div>
          </div>
        ) : (
          <div className="flex flex-col items-center gap-2 text-muted-foreground">
            <MousePointer2 className="h-8 w-8" />
            <span className="text-sm">Move the pointer here, then click and scroll</span>
          </div>
        )}
      </div>

      <div className="grid gap-3 sm:grid-cols-4">
        {[
          { label: "Left clicks", value: clicks.left },
          { label: "Right clicks", value: clicks.right },
          { label: "Middle clicks", value: clicks.middle },
          { label: "Double clicks", value: clicks.double },
        ].map((item) => (
          <div key={item.label} className="rounded-lg border p-3">
            <div className="text-xs uppercase tracking-wide text-muted-foreground">{item.label}</div>
            <div className="mt-1 font-mono text-lg">{item.value}</div>
          </div>
        ))}
      </div>

      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-base">Wheel</CardTitle>
        </CardHeader>
        <CardContent className="flex flex-wrap items-center gap-6 text-sm">
          <span>
            Vertical total: <span className="font-mono">{wheel.y}</span>
          </span>
          <span>
            Horizontal total: <span className="font-mono">{wheel.x}</span>
          </span>
          <span className="text-muted-foreground">A trackpad reports many small deltas; a notched wheel reports steps of about 100.</span>
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-base">Report rate</CardTitle>
        </CardHeader>
        <CardContent className="space-y-3">
          <p className="text-sm text-muted-foreground">
            Start, then move the pointer steadily inside the box above for two or three seconds. The rate is the median
            gap between movement events.
          </p>
          <div className="flex flex-wrap gap-2">
            <Button size="sm" onClick={capturing ? finishCapture : startCapture} variant={capturing ? "outline" : "default"}>
              {capturing ? "Finish and show rate" : "Start measuring"}
            </Button>
            <Button size="sm" variant="ghost" onClick={reset}>
              <RotateCcw className="mr-2 h-4 w-4" /> Reset
            </Button>
          </div>
          {stats ? (
            <div className="grid gap-3 sm:grid-cols-3">
              <div className="rounded-lg border p-3">
                <div className="text-xs uppercase tracking-wide text-muted-foreground">Rate</div>
                <div className="mt-1 font-mono text-lg">{stats.hz} Hz</div>
              </div>
              <div className="rounded-lg border p-3">
                <div className="text-xs uppercase tracking-wide text-muted-foreground">Median gap</div>
                <div className="mt-1 font-mono text-lg">{stats.medianMs} ms</div>
              </div>
              <div className="rounded-lg border p-3">
                <div className="text-xs uppercase tracking-wide text-muted-foreground">Coalesced events</div>
                <div className="mt-1 font-mono text-lg">{stats.batched}</div>
              </div>
              <p className="text-xs text-muted-foreground sm:col-span-3">
                {stats.samples} intervals sampled. Around 125 Hz is a standard office mouse, 500–1000 Hz a gaming mouse.
                A low number can also mean the browser coalesced events, not that the mouse is slow.
              </p>
            </div>
          ) : null}
        </CardContent>
      </Card>
    </div>
  );
}
