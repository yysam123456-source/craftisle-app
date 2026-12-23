"use client";

/** Merge several .ics files into one, dropping repeats by UID + start. */

import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { downloadText } from "@/lib/tools-kit/download";
import { formatStamp, mergeCalendars, parseIcs, type IcsEvent, type MergeResult } from "@/lib/tools-kit/ics";
import { FileDropShell } from "@/components/tools/shells/FileDropShell";
import { MAX_BYTES } from "@/lib/tools-kit/types";

export default function IcsMergerTool() {
  return (
    <FileDropShell
      accept=".ics,text/calendar"
      maxBytes={MAX_BYTES.text}
      maxFiles={12}
      instructions="Drop two or more .ics files. Events keep their order by start time; the same UID at the same instant is kept once, and you get one merged file back."
      renderResult={(files, { clear }) => <Merger files={files} clear={clear} />}
    />
  );
}

function Merger({ files, clear }: { files: File[]; clear: () => void }) {
  const [merged, setMerged] = useState<MergeResult | null>(null);
  const [events, setEvents] = useState<IcsEvent[]>([]);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let alive = true;
    setMerged(null);
    setError(null);
    (async () => {
      const texts = await Promise.all(files.map(async (file) => file.text()));
      if (!alive) return;
      const parsed = texts.map((text) => parseIcs(text));
      const broken = parsed.findIndex((result) => !result.ok);
      if (broken >= 0) {
        const failure = parsed[broken];
        setError(`${files[broken].name}：${failure.ok ? "" : failure.issues[0].message}`);
        return;
      }
      const calendars = parsed.flatMap((result) => (result.ok ? [result.value] : []));
      const result = mergeCalendars(calendars);
      setMerged(result);
      setEvents(calendars.flatMap((calendar) => calendar.events));
    })().catch((cause: unknown) => alive && setError(String(cause)));
    return () => {
      alive = false;
    };
  }, [files]);

  if (error) {
    return (
      <div className="rounded-lg border border-destructive/40 bg-destructive/5 p-4 text-sm">
        <p className="font-medium text-destructive">合并失败</p>
        <p className="mt-1 text-muted-foreground">{error}</p>
        <Button variant="outline" size="sm" className="mt-3" onClick={clear}>
          重新选择
        </Button>
      </div>
    );
  }

  if (!merged) return <p className="text-sm text-muted-foreground">正在合并…</p>;

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {[
          { label: "输入文件", value: String(files.length) },
          { label: "读入事件", value: String(merged.stats.total) },
          { label: "合并后", value: String(merged.stats.kept) },
          { label: "去重", value: String(merged.stats.duplicates) },
        ].map((item) => (
          <div key={item.label} className="rounded-lg border p-3">
            <p className="text-xs text-muted-foreground">{item.label}</p>
            <p className="text-xl font-semibold tabular-nums">{item.value}</p>
          </div>
        ))}
      </div>

      <div className="max-h-72 overflow-auto rounded-lg border">
        <table className="w-full text-sm">
          <tbody>
            {events
              .slice()
              .sort((a, b) => String(formatStamp(a.start)).localeCompare(String(formatStamp(b.start))))
              .map((event, index) => (
                <tr key={`${event.uid}-${index}`} className="border-t">
                  <td className="whitespace-nowrap p-2 tabular-nums">{formatStamp(event.start)}</td>
                  <td className="p-2">{event.summary}</td>
                  <td className="p-2 text-xs text-muted-foreground">{event.location || ""}</td>
                </tr>
              ))}
          </tbody>
        </table>
      </div>

      {merged.issues.length > 0 ? (
        <details className="rounded-lg border p-3 text-sm">
          <summary className="cursor-pointer font-medium">去重明细（{merged.issues.length} 条）</summary>
          <ul className="mt-2 list-disc space-y-1 pl-5 text-muted-foreground">
            {merged.issues.slice(0, 50).map((issue, index) => (
              <li key={`${issue}-${index}`}>{issue}</li>
            ))}
          </ul>
        </details>
      ) : null}

      <div className="flex flex-wrap gap-2">
        <Button
          size="sm"
          disabled={merged.stats.kept === 0}
          onClick={() => downloadText("merged.ics", merged.ics, "text/calendar;charset=utf-8")}
        >
          下载合并后的 .ics
        </Button>
        <Button variant="ghost" size="sm" onClick={clear}>
          清空
        </Button>
      </div>
    </div>
  );
}
