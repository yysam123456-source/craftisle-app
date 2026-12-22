"use client";

/**
 * Multitouch Test — draws every active touch point and reports how many fingers
 * the screen reports at once. Touch points are captured with `touch-action:
 * none` so the browser does not scroll or zoom while the test runs.
 */

import { useRef, useState } from "react";
import { Hand, RotateCcw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { touchSummary, type TouchPoint } from "@/lib/tools-kit/device-metrics";

type Point = TouchPoint & { id: number };

const COLORS = ["bg-primary", "bg-emerald-500", "bg-amber-500", "bg-rose-500", "bg-violet-500", "bg-cyan-500", "bg-lime-500", "bg-fuchsia-500"];

export default function MultitouchTestTool() {
  const [points, setPoints] = useState<Point[]>([]);
  const [maxCount, setMaxCount] = useState(0);
  const [seen, setSeen] = useState(0);
  const areaRef = useRef<HTMLDivElement | null>(null);

  const read = (event: React.TouchEvent<HTMLDivElement>): Point[] => {
    const rect = areaRef.current?.getBoundingClientRect();
    const list = Array.from(event.touches).map((touch) => ({
      id: touch.identifier,
      x: Math.round(touch.clientX - (rect?.left ?? 0)),
      y: Math.round(touch.clientY - (rect?.top ?? 0)),
    }));
    setSeen((current) => Math.max(current, list.length));
    setMaxCount((current) => Math.max(current, list.length));
    return list;
  };

  const summary = touchSummary(points);

  return (
    <div className="space-y-5">
      <div
        ref={areaRef}
        className="relative h-80 touch-none select-none overflow-hidden rounded-xl border-2 border-dashed border-muted bg-muted/20"
        onTouchStart={(event) => {
          event.preventDefault();
          setPoints(read(event));
        }}
        onTouchMove={(event) => {
          event.preventDefault();
          setPoints(read(event));
        }}
        onTouchEnd={(event) => {
          event.preventDefault();
          setPoints(read(event));
        }}
        onTouchCancel={() => setPoints([])}
      >
        {points.length === 0 ? (
          <div className="flex h-full flex-col items-center justify-center gap-2 text-muted-foreground">
            <Hand className="h-8 w-8" />
            <span className="px-6 text-center text-sm">
              Touch this area with one finger, then with as many as the screen allows.
            </span>
          </div>
        ) : null}
        {points.map((point, index) => (
          <div
            key={point.id}
            className={`pointer-events-none absolute flex h-16 w-16 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full text-xs font-bold text-white ${COLORS[index % COLORS.length]}`}
            style={{ left: point.x, top: point.y }}
          >
            {index + 1}
          </div>
        ))}
        <div className="pointer-events-none absolute bottom-2 left-3 font-mono text-xs text-muted-foreground">
          {points.length} active
        </div>
      </div>

      <div className="grid gap-3 sm:grid-cols-4">
        {[
          { label: "Active now", value: summary.count },
          { label: "Most at once", value: maxCount },
          { label: "Closest pair", value: summary.closestPx === null ? "—" : `${summary.closestPx} px` },
          { label: "Spread", value: summary.box ? `${summary.box.width} × ${summary.box.height} px` : "—" },
        ].map((item) => (
          <div key={item.label} className="rounded-lg border p-3">
            <div className="text-xs uppercase tracking-wide text-muted-foreground">{item.label}</div>
            <div className="mt-1 font-mono text-lg">{item.value}</div>
          </div>
        ))}
      </div>

      <Card>
        <CardContent className="flex flex-wrap items-center justify-between gap-3 py-4 text-sm text-muted-foreground">
          <span>
            The browser reported up to <span className="font-mono text-foreground">{seen}</span> simultaneous contacts.
            A desktop touchscreen usually stops at 10; a phone is limited by the digitiser, not the page.
          </span>
          <Button
            size="sm"
            variant="ghost"
            onClick={() => {
              setPoints([]);
              setMaxCount(0);
              setSeen(0);
            }}
          >
            <RotateCcw className="mr-2 h-4 w-4" /> Reset
          </Button>
        </CardContent>
      </Card>
    </div>
  );
}
