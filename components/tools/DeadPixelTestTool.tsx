"use client";

/**
 * Dead Pixel Test — a full-screen colour sweep. Click, tap or press space to
 * advance, Esc to leave. The colours and their order live in display-test.ts so
 * the sequence is reviewable rather than buried in JSX.
 */

import { useCallback, useEffect, useState } from "react";
import { Maximize2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { COLOUR_STEPS, nextStepIndex, stepAt } from "@/lib/tools-kit/display-test";

export default function DeadPixelTestTool() {
  const [active, setActive] = useState(false);
  const [index, setIndex] = useState(0);

  const advance = useCallback(() => setIndex((value) => nextStepIndex(value)), []);

  useEffect(() => {
    if (!active) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") setActive(false);
      else if (event.key === " " || event.key === "ArrowRight" || event.key === "Enter") {
        event.preventDefault();
        advance();
      } else if (event.key === "ArrowLeft") {
        event.preventDefault();
        setIndex((value) => (value - 1 + COLOUR_STEPS.length) % COLOUR_STEPS.length);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [active, advance]);

  const step = stepAt(index);

  if (active) {
    return (
      <div
        role="button"
        tabIndex={0}
        aria-label={`${step.label}，点击进入下一色，Esc 退出`}
        onClick={advance}
        className="fixed inset-0 z-50 flex cursor-pointer flex-col items-center justify-end pb-10"
        style={{ backgroundColor: step.hex }}
      >
        <div className="rounded-full bg-black/60 px-4 py-2 text-center text-xs text-white">
          {step.label} · {index + 1}/{COLOUR_STEPS.length} · 点击或空格继续 · Esc 退出
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-5">
      <Card>
        <CardContent className="flex flex-col items-center gap-4 py-8 text-center">
          <p className="max-w-md text-sm text-muted-foreground">
            全屏依次显示 10 种纯色。贴近屏幕，逐色检查是否有始终亮着或始终不亮的点：黑屏看亮点、白屏看暗点、三原色看对应子像素。
          </p>
          <Button
            onClick={() => {
              setIndex(0);
              setActive(true);
            }}
          >
            <Maximize2 className="mr-2 h-4 w-4" />
            开始全屏测试
          </Button>
        </CardContent>
      </Card>

      <div className="grid grid-cols-5 gap-2 sm:grid-cols-10">
        {COLOUR_STEPS.map((entry, i) => (
          <button
            key={entry.id}
            type="button"
            onClick={() => {
              setIndex(i);
              setActive(true);
            }}
            className="aspect-square rounded-md border text-[10px] font-medium shadow-sm"
            style={{ backgroundColor: entry.hex, color: i < 4 || i === 8 ? "#ffffff" : "#000000" }}
            aria-label={`单测 ${entry.label}`}
          >
            {entry.id === "gray50" || entry.id === "gray25" ? "灰" : ""}
          </button>
        ))}
      </div>

      <p className="text-xs text-muted-foreground">
        提示：手机浏览器全屏后地址栏会自动隐藏，检查边框附近时把页面下拉到顶部即可。若某个点只在单一颜色下可见，通常是被卡住的子像素，而不是坏点。
      </p>
    </div>
  );
}
