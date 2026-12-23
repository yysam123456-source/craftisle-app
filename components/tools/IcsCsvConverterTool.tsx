"use client";

/** Calendar ↔ table: turn an .ics into CSV for a spreadsheet, or a table back into .ics. */

import { useState } from "react";
import { DualTextShell } from "@/components/tools/shells/DualTextShell";
import { buildCalendar, csvToCalendar, eventsToCsv, ICS_CSV_COLUMNS, parseIcs } from "@/lib/tools-kit/ics";
import { fail, ok, type ToolOutcome } from "@/lib/tools-kit/types";

type Direction = "ics-to-csv" | "csv-to-ics";

export default function IcsCsvConverterTool() {
  const [direction, setDirection] = useState<Direction>("ics-to-csv");
  const toCsv = direction === "ics-to-csv";

  return (
    <DualTextShell
      inputLabel={toCsv ? "iCalendar 内容" : "CSV 内容"}
      outputLabel={toCsv ? "CSV" : "iCalendar 内容"}
      inputPlaceholder={
        toCsv
          ? "BEGIN:VCALENDAR\nVERSION:2.0\nBEGIN:VEVENT\n…"
          : "开始,结束,全天,标题,地点,组织者,参与人,重复规则,状态,UID"
      }
      rows={14}
      runLabel={toCsv ? "转成 CSV" : "转成 .ics"}
      downloadName={toCsv ? "events.csv" : "events.ics"}
      downloadMime={toCsv ? "text/csv;charset=utf-8" : "text/calendar;charset=utf-8"}
      options={
        <label className="flex items-center gap-2 text-sm">
          <span className="text-muted-foreground">方向</span>
          <select
            className="h-9 rounded-md border bg-background px-2 text-sm"
            value={direction}
            onChange={(event) => setDirection(event.target.value as Direction)}
          >
            <option value="ics-to-csv">iCalendar → CSV</option>
            <option value="csv-to-ics">CSV → iCalendar</option>
          </select>
        </label>
      }
      onRun={(input) => run(input, toCsv)}
      footer={(output) =>
        output ? (
          <p className="text-xs text-muted-foreground">
            {toCsv
              ? `表头固定为：${ICS_CSV_COLUMNS.join(" / ")}；CSV → iCalendar 需要「开始」和「标题」两列。`
              : "写出的文件为 CRLF 行尾、单事件或整表事件，可直接导入日历应用。"}
          </p>
        ) : null
      }
    />
  );
}

function run(input: string, toCsv: boolean): ToolOutcome<string> {
  if (!input.trim()) return fail("先粘贴内容。");

  if (toCsv) {
    const parsed = parseIcs(input);
    if (!parsed.ok) return fail(parsed.issues[0].message);
    if (parsed.value.events.length === 0) return fail("日历里没有可导出的事件。");
    return ok(eventsToCsv(parsed.value.events));
  }

  const parsed = csvToCalendar(input);
  if (!parsed.ok) return fail(parsed.issues[0].message);
  return ok(buildCalendar(parsed.value.events, parsed.value.calendarName || "Imported table"));
}
