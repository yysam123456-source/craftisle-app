"use client";

/**
 * Gamepad Tester — polls the Gamepad API and shows buttons, axes and drift.
 *
 * Browsers only expose a gamepad after the user presses a button on it, so the
 * empty state says exactly that instead of waiting silently.
 */

import { useEffect, useRef, useState } from "react";
import { Gamepad2 } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { axisLabel, buttonLabel, gamepadSummary, type GamepadSummary } from "@/lib/tools-kit/device-metrics";

export default function GamepadTesterTool() {
  const [pads, setPads] = useState<GamepadSummary[]>([]);
  const [rawAxes, setRawAxes] = useState<Record<number, number[]>>({});
  const frameRef = useRef<number | null>(null);

  useEffect(() => {
    const poll = () => {
      const connected = navigator.getGamepads?.() ?? [];
      const summaries: GamepadSummary[] = [];
      const axes: Record<number, number[]> = {};
      connected.forEach((pad, index) => {
        if (!pad) return;
        summaries.push(gamepadSummary(pad));
        axes[index] = Array.from(pad.axes).map((value) => Math.round(value * 100) / 100);
      });
      setPads(summaries);
      setRawAxes(axes);
      frameRef.current = requestAnimationFrame(poll);
    };
    frameRef.current = requestAnimationFrame(poll);
    return () => {
      if (frameRef.current !== null) cancelAnimationFrame(frameRef.current);
    };
  }, []);

  if (pads.length === 0) {
    return (
      <Card>
        <CardContent className="flex flex-col items-center gap-3 py-16 text-center">
          <Gamepad2 className="h-10 w-10 text-muted-foreground" />
          <p className="text-sm font-medium">No controller detected</p>
          <p className="max-w-md text-sm text-muted-foreground">
            Connect a controller and press any button on it. Browsers hide a gamepad until it sends an input, and some
            require the page to be focused.
          </p>
        </CardContent>
      </Card>
    );
  }

  return (
    <div className="space-y-5">
      {pads.map((pad, index) => (
        <Card key={`${pad.id}-${index}`}>
          <CardHeader className="pb-3">
            <CardTitle className="flex flex-wrap items-center gap-2 text-base">
              <Gamepad2 className="h-4 w-4 text-muted-foreground" />
              {pad.id}
              <span className="rounded bg-muted px-2 py-0.5 text-xs font-normal text-muted-foreground">
                {pad.mapping}
              </span>
              <span className="rounded bg-muted px-2 py-0.5 text-xs font-normal text-muted-foreground">
                {pad.buttonCount} buttons
              </span>
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-5">
            <div className="grid grid-cols-4 gap-2 sm:grid-cols-8">
              {Array.from({ length: pad.buttonCount }).map((_, buttonIndex) => {
                const pressed = pad.pressed.includes(buttonIndex);
                const analog = pad.analog.find((item) => item.index === buttonIndex);
                return (
                  <div
                    key={buttonIndex}
                    className={`rounded-lg border p-2 text-center text-[11px] transition-colors ${
                      pressed ? "border-primary bg-primary text-primary-foreground" : "bg-muted/40"
                    }`}
                  >
                    <div className="font-medium">{buttonLabel(buttonIndex)}</div>
                    <div className="font-mono opacity-80">{analog ? analog.value.toFixed(2) : pressed ? "1.00" : "0.00"}</div>
                  </div>
                );
              })}
            </div>

            <div className="space-y-3">
              {(rawAxes[index] ?? []).map((value, axisIndex) => (
                <div key={axisIndex} className="flex items-center gap-3">
                  <span className="w-28 shrink-0 text-xs text-muted-foreground">{axisLabel(axisIndex)}</span>
                  <div className="relative h-2 flex-1 rounded bg-muted">
                    <div className="absolute left-1/2 top-0 h-2 w-px bg-foreground/30" />
                    <div
                      className="absolute top-0 h-2 rounded bg-primary"
                      style={{
                        left: value >= 0 ? "50%" : `${50 + value * 50}%`,
                        width: `${Math.abs(value) * 50}%`,
                      }}
                    />
                  </div>
                  <span className="w-12 text-right font-mono text-xs">{value.toFixed(2)}</span>
                </div>
              ))}
            </div>

            <p className="text-xs text-muted-foreground">
              {pad.driftingAxes.length === 0
                ? "All axes rest at zero: no stick drift at this moment."
                : `Axes off centre while untouched: ${pad.driftingAxes
                    .map((axis) => `${axisLabel(axis.index)} ${axis.value}`)
                    .join(", ")}. A resting value above 0.08 is usually stick drift; a small offset on a trigger axis is normal.`}
            </p>
          </CardContent>
        </Card>
      ))}
    </div>
  );
}
