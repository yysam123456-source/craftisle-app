"use client";

/** Paste a shot list, get totals and a clean export. */

import { useMemo, useState } from "react";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { downloadText } from "@/lib/tools-kit/download";
import { formatClock, parseShotList, shotTotals, toCsv, toMarkdown } from "@/lib/tools-kit/shot-list";

const SAMPLE = `number,description,lens,movement,seconds,notes
1,城市夜景航拍,24mm,drone,6.5,开机镜
2,人物推门入场,35mm,handheld,4.0,跟着背影
3,产品细节,100mm,static,3.0,需要补光
4,结尾留白,50mm,slow push,5.5,接标题`;

export default function ShotListEditorTool() {
  const [text, setText] = useState(SAMPLE);
  const [title, setTitle] = useState("分镜表");

  const parsed = useMemo(() => parseShotList(text), [text]);
  const totals = useMemo(() => shotTotals(parsed.shots), [parsed]);

  return (
    <div className="space-y-4">
      <div className="grid gap-3 sm:grid-cols-4">
        <div className="rounded-lg border p-3">
          <div className="text-xs text-muted-foreground">镜头数</div>
          <div className="text-2xl font-semibold">{totals.count}</div>
        </div>
        <div className="rounded-lg border p-3">
          <div className="text-xs text-muted-foreground">总时长</div>
          <div className="text-2xl font-semibold">{formatClock(totals.seconds)}</div>
        </div>
        <div className="rounded-lg border p-3">
          <div className="text-xs text-muted-foreground">平均每镜</div>
          <div className="text-2xl font-semibold">{totals.average.toFixed(1)}s</div>
        </div>
        <div className="rounded-lg border p-3">
          <div className="text-xs text-muted-foreground">运镜种类</div>
          <div className="text-2xl font-semibold">{Object.keys(totals.byMovement).length}</div>
        </div>
      </div>

      <div className="space-y-2">
        <Textarea
          value={text}
          onChange={(event) => setText(event.target.value)}
          rows={10}
          className="font-mono text-xs"
          placeholder="number,description,lens,movement,seconds,notes（也接受 Tab 分隔）"
        />
        <p className="text-xs text-muted-foreground">
          第一行有 number/description/seconds 之类的表头就按表头对齐，没有就按「镜号、内容、焦段、运镜、秒数、备注」的顺序读；中文表头（镜号/内容/时长/备注）同样识别。
        </p>
      </div>

      {parsed.issues.length ? (
        <ul className="list-disc rounded-lg border border-amber-300/50 bg-amber-50/40 p-3 pl-7 text-xs text-amber-700 dark:bg-amber-950/20">
          {parsed.issues.slice(0, 6).map((issue) => (
            <li key={issue}>{issue}</li>
          ))}
        </ul>
      ) : null}

      <div className="overflow-x-auto rounded-lg border">
        <table className="w-full text-sm">
          <thead className="bg-muted/50 text-xs text-muted-foreground">
            <tr>
              <th className="px-2 py-2 text-left">#</th>
              <th className="px-2 py-2 text-left">画面</th>
              <th className="px-2 py-2 text-left">焦段</th>
              <th className="px-2 py-2 text-left">运镜</th>
              <th className="px-2 py-2 text-right">时长</th>
              <th className="px-2 py-2 text-left">备注</th>
            </tr>
          </thead>
          <tbody>
            {parsed.shots.map((shot, index) => (
              <tr key={`${shot.number}-${index}`} className="border-t">
                <td className="px-2 py-1.5">{shot.number}</td>
                <td className="px-2 py-1.5">{shot.description || "—"}</td>
                <td className="px-2 py-1.5 text-muted-foreground">{shot.lens || "—"}</td>
                <td className="px-2 py-1.5 text-muted-foreground">{shot.movement || "—"}</td>
                <td className="px-2 py-1.5 text-right tabular-nums">{shot.seconds.toFixed(1)}s</td>
                <td className="px-2 py-1.5 text-muted-foreground">{shot.notes}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="flex flex-wrap items-end gap-2">
        <input
          value={title}
          onChange={(event) => setTitle(event.target.value)}
          className="h-9 w-40 rounded-md border bg-transparent px-2 text-sm"
          aria-label="导出标题"
        />
        <Button
          variant="outline"
          onClick={() => downloadText(toCsv(parsed.shots), `${title || "shot-list"}.csv`, "text/csv")}
        >
          导出 CSV
        </Button>
        <Button
          variant="outline"
          onClick={() => downloadText(toMarkdown(parsed.shots, title || "Shot list"), `${title || "shot-list"}.md`, "text/markdown")}
        >
          导出 Markdown
        </Button>
      </div>
    </div>
  );
}
