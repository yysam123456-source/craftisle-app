"use client";

/** Read a .ics file: every event as a row, plus whatever the parser could not use. */

import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { downloadText } from "@/lib/tools-kit/download";
import { eventsToCsv, formatStamp, parseIcs, type IcsCalendar } from "@/lib/tools-kit/ics";
import { FileDropShell } from "@/components/tools/shells/FileDropShell";
import { MAX_BYTES } from "@/lib/tools-kit/types";

export default function IcsCalendarViewerTool() {
  return (
    <FileDropShell
      accept=".ics,text/calendar"
      maxBytes={MAX_BYTES.text}
      maxFiles={1}
      instructions="Drop one .ics file exported from Google Calendar, Outlook or Apple Calendar. Events are listed with their start, end, location and recurrence; nothing is uploaded."
      renderResult={(files, { clear }) => <Viewer files={files} clear={clear} />}
    />
  );
}

function Viewer({ files, clear }: { files: File[]; clear: () => void }) {
  const [calendar, setCalendar] = useState<IcsCalendar | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let alive = true;
    setCalendar(null);
    setError(null);
    (async () => {
      const text = await files[0].text();
      if (!alive) return;
      const parsed = parseIcs(text);
      if (!parsed.ok) {
        setError(parsed.issues[0].message);
        return;
      }
      setCalendar(parsed.value);
    })().catch((cause: unknown) => alive && setError(String(cause)));
    return () => {
      alive = false;
    };
  }, [files]);

  if (error) {
    return (
      <div className="rounded-lg border border-destructive/40 bg-destructive/5 p-4 text-sm">
        <p className="font-medium text-destructive">读取失败</p>
        <p className="mt-1 text-muted-foreground">{error}</p>
        <Button variant="outline" size="sm" className="mt-3" onClick={clear}>
          换一个文件
        </Button>
      </div>
    );
  }

  if (!calendar) return <p className="text-sm text-muted-foreground">正在解析…</p>;

  const events = calendar.events;
  const allDay = events.filter((event) => event.allDay).length;
  const recurring = events.filter((event) => event.rrule).length;
  const places = new Set(events.map((event) => event.location).filter(Boolean));

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {[
          { label: "事件", value: String(events.length) },
          { label: "全天", value: String(allDay) },
          { label: "重复事件", value: String(recurring) },
          { label: "地点", value: String(places.size) },
        ].map((item) => (
          <div key={item.label} className="rounded-lg border p-3">
            <p className="text-xs text-muted-foreground">{item.label}</p>
            <p className="text-xl font-semibold tabular-nums">{item.value}</p>
          </div>
        ))}
      </div>

      <p className="text-sm text-muted-foreground">
        {calendar.calendarName ? `日历「${calendar.calendarName}」` : "未命名日历"}
        {calendar.timezones.length > 0 ? ` · 含时区定义 ${calendar.timezones.join("、")}` : ""}
        {` · 表里的时间是文件里写的本地时间，没有做时区换算`}
      </p>

      <div className="overflow-x-auto rounded-lg border">
        <table className="w-full min-w-[640px] text-sm">
          <thead className="bg-muted/50 text-left">
            <tr>
              <th className="p-2 font-medium">开始</th>
              <th className="p-2 font-medium">结束</th>
              <th className="p-2 font-medium">标题</th>
              <th className="p-2 font-medium">地点</th>
              <th className="p-2 font-medium">重复</th>
            </tr>
          </thead>
          <tbody>
            {events.map((event, index) => (
              <tr key={`${event.uid || event.summary}-${index}`} className="border-t align-top">
                <td className="whitespace-nowrap p-2 tabular-nums">{formatStamp(event.start)}</td>
                <td className="whitespace-nowrap p-2 tabular-nums">{formatStamp(event.end) || "—"}</td>
                <td className="p-2">
                  <span className="font-medium">{event.summary}</span>
                  {event.attendees.length > 0 ? (
                    <span className="block text-xs text-muted-foreground">参与人：{event.attendees.join("、")}</span>
                  ) : null}
                </td>
                <td className="p-2">{event.location || "—"}</td>
                <td className="p-2 text-xs text-muted-foreground">{event.rrule || "单次"}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {calendar.issues.length > 0 ? (
        <div className="rounded-lg border border-amber-500/40 bg-amber-500/5 p-3 text-sm">
          <p className="font-medium">解析提示</p>
          <ul className="mt-1 list-disc space-y-1 pl-5 text-muted-foreground">
            {calendar.issues.map((issue) => (
              <li key={issue}>{issue}</li>
            ))}
          </ul>
        </div>
      ) : null}

      <div className="flex flex-wrap gap-2">
        <Button
          variant="outline"
          size="sm"
          disabled={events.length === 0}
          onClick={() => downloadText("events.csv", eventsToCsv(events), "text/csv;charset=utf-8")}
        >
          下载为 CSV
        </Button>
        <Button variant="ghost" size="sm" onClick={clear}>
          清空
        </Button>
      </div>
    </div>
  );
}
