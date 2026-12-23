"use client";

/** A scrolling teleprompter that stays in the page, with no account and no camera. */

import { useCallback, useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";

const SAMPLE = `大家好，这里是 Craftisle 的使用说明。

今天讲三件事：第一，为什么要在浏览器里处理文件；第二，本地处理能省下什么；第三，哪些任务仍然需要服务端。

（停顿一秒）

先说第一件。`;

export default function TeleprompterTool() {
  const [text, setText] = useState(SAMPLE);
  const [fontSize, setFontSize] = useState("44");
  const [speed, setSpeed] = useState("60");
  const [mirror, setMirror] = useState(false);
  const [playing, setPlaying] = useState(false);
  const scrollerRef = useRef<HTMLDivElement | null>(null);

  const toggle = useCallback(() => setPlaying((value) => !value), []);

  useEffect(() => {
    if (!playing) return;
    let frame = 0;
    let previous = performance.now();
    const tick = (now: number) => {
      const element = scrollerRef.current;
      const delta = now - previous;
      previous = now;
      if (element) {
        element.scrollTop += ((Number(speed) || 0) * delta) / 1000;
        if (element.scrollTop + element.clientHeight >= element.scrollHeight - 1) setPlaying(false);
      }
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [playing, speed]);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.code === "Space" && event.target instanceof HTMLElement && ["TEXTAREA", "INPUT"].includes(event.target.tagName)) {
        return;
      }
      if (event.code === "Space") {
        event.preventDefault();
        toggle();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [toggle]);

  return (
    <div className="space-y-4">
      <div className="grid gap-3 sm:grid-cols-4">
        <div className="space-y-2">
          <Label htmlFor="size">字号（px）</Label>
          <Input id="size" value={fontSize} onChange={(event) => setFontSize(event.target.value)} inputMode="numeric" />
        </div>
        <div className="space-y-2">
          <Label htmlFor="speed">速度（px/秒）</Label>
          <Input id="speed" value={speed} onChange={(event) => setSpeed(event.target.value)} inputMode="numeric" />
        </div>
        <div className="space-y-2">
          <Label>镜像（给提词器玻璃用）</Label>
          <div className="flex h-10 items-center gap-2">
            <Switch checked={mirror} onCheckedChange={setMirror} id="mirror" />
            <span className="text-sm text-muted-foreground">{mirror ? "已镜像" : "正常"}</span>
          </div>
        </div>
        <div className="space-y-2">
          <Label>控制</Label>
          <div className="flex gap-2">
            <Button onClick={toggle}>{playing ? "暂停" : "开始"}</Button>
            <Button
              variant="outline"
              onClick={() => {
                setPlaying(false);
                if (scrollerRef.current) scrollerRef.current.scrollTop = 0;
              }}
            >
              回到开头
            </Button>
          </div>
        </div>
      </div>

      <Textarea value={text} onChange={(event) => setText(event.target.value)} rows={6} placeholder="把稿子放进来…" />

      <div
        ref={scrollerRef}
        className="h-[60vh] overflow-y-auto rounded-lg border bg-black p-8 text-white"
        style={{ transform: mirror ? "scaleX(-1)" : undefined }}
      >
        <div
          className="whitespace-pre-wrap leading-relaxed"
          style={{ fontSize: `${Number(fontSize) || 44}px` }}
        >
          {text}
        </div>
        {/* Padding so the last line can reach the reading line at the top. */}
        <div style={{ height: "60vh" }} />
      </div>
      <p className="text-xs text-muted-foreground">空格键开始/暂停。滚到底会自动停，不会跑飞。</p>
    </div>
  );
}
