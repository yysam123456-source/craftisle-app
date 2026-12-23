"use client";

/** CMX 3600 edit list to a spreadsheet-ready table. */

import { useState } from "react";
import { DualTextShell } from "@/components/tools/shells/DualTextShell";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { parseEdl, rowsToCsv, summarize, toRows } from "@/lib/tools-kit/edl";

const SAMPLE = `TITLE: Demo reel
001  AX       V     C        00:00:00:00 00:00:05:12 01:00:00:00 01:00:05:12
* FROM CLIP NAME: opening.mov
002  BX       V     D    024 00:00:10:00 00:00:14:00 01:00:05:12 01:00:09:12
* FROM CLIP NAME: interview_A.mov`;

export default function EdlToCsvTool() {
  const [fps, setFps] = useState("25");

  return (
    <DualTextShell
      inputLabel="CMX 3600 剪辑表"
      outputLabel="CSV"
      inputPlaceholder="把 .edl 内容粘进来，或先点「试试示例」"
      initialInput={SAMPLE}
      runLabel="转成表格"
      downloadName="edit-list.csv"
      downloadMime="text/csv;charset=utf-8"
      rows={14}
      options={
        <div className="space-y-2">
          <Label>时间线帧率</Label>
          <Select value={fps} onValueChange={setFps}>
            <SelectTrigger className="w-40">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {["23.976", "24", "25", "29.97", "30", "50", "59.94", "60"].map((rate) => (
                <SelectItem key={rate} value={rate}>
                  {rate} fps
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      }
      onRun={(input) => {
        const doc = parseEdl(input, Number(fps));
        if (doc.events.length === 0) {
          return { ok: false, issues: [{ message: doc.warnings[0] ?? "没有解析到事件。" }] };
        }
        return { ok: true, value: rowsToCsv(toRows(doc)) };
      }}
      derive={(input) => {
        if (!input.trim()) return null;
        const doc = parseEdl(input, Number(fps));
        if (doc.events.length === 0) {
          return <p className="text-sm text-destructive">{doc.warnings[0]}</p>;
        }
        const stats = summarize(doc);
        const total = stats.totalFrames === null ? "—" : `${(stats.totalFrames / Number(fps)).toFixed(2)} 秒`;
        return (
          <div className="space-y-1 text-sm text-muted-foreground">
            <p>
              {doc.title ? `《${doc.title}》· ` : ""}
              {stats.events} 个事件 · {stats.cuts} 个切点 · {stats.dissolves} 个叠化 · 总时长 {total}
            </p>
            {doc.warnings.length > 0 ? (
              <ul className="list-disc pl-5 text-xs text-amber-600">
                {doc.warnings.slice(0, 4).map((line) => (
                  <li key={line}>{line}</li>
                ))}
              </ul>
            ) : null}
          </div>
        );
      }}
    />
  );
}
