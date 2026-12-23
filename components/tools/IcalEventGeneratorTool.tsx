"use client";

/** Build one calendar event: title, start, duration, place, and the .ics to hand out. */

import { Button } from "@/components/ui/button";
import { FieldCalcShell } from "@/components/tools/shells/FieldCalcShell";
import { downloadText } from "@/lib/tools-kit/download";
import { buildEvent, formatStamp, parseIcs } from "@/lib/tools-kit/ics";
import { fail, ok, type FieldSpec, type ResultRow, type ToolOutcome } from "@/lib/tools-kit/types";

const fields: FieldSpec[] = [
  { kind: "text", key: "summary", label: "标题", placeholder: "季度评审", hint: "必填，就是日历里显示的那一行" },
  { kind: "text", key: "start", label: "开始时间", placeholder: "2026-03-04 14:30", hint: "用 2026-03-04 14:30 或 2026-03-04T14:30；只写日期就是全天" },
  { kind: "number", key: "minutes", label: "时长（分钟）", placeholder: "60", hint: "全天事件会忽略这个值" },
  { kind: "select", key: "allDay", label: "全天", options: [
    { value: "no", label: "否，按时间" },
    { value: "yes", label: "是，整天" },
  ] },
  { kind: "text", key: "location", label: "地点", placeholder: "3 号会议室 / Zoom" },
  { kind: "text", key: "organizer", label: "组织者邮箱（可选）", placeholder: "yang@example.com" },
  { kind: "text", key: "description", label: "说明（可选）", placeholder: "带上上周的稿子" },
];

function compute(values: Record<string, string>): ToolOutcome<ResultRow[]> {
  const summary = (values.summary ?? "").trim();
  if (!summary) return fail("标题不能为空。");
  const start = (values.start ?? "").trim();
  if (!start) return fail("填写开始时间，例如 2026-03-04 14:30。");

  const allDay = (values.allDay ?? "no") === "yes";
  const minutes = allDay ? 0 : Number(values.minutes || 60);
  if (!allDay && (!Number.isFinite(minutes) || minutes <= 0)) return fail("时长要填正数分钟。");

  const built = buildEvent({
    summary,
    start,
    minutes,
    allDay,
    location: values.location ?? "",
    description: values.description ?? "",
    organizer: values.organizer ?? "",
  });
  if (!built.ok) return fail(built.issues[0].message);

  const reread = parseIcs(built.value);
  const event = reread.ok ? reread.value.events[0] : null;

  return ok([
    { label: "标题", value: summary },
    { label: "开始", value: event ? formatStamp(event.start) : start },
    { label: "结束", value: event && event.end ? formatStamp(event.end) : allDay ? "整天" : "—" },
    { label: "地点", value: (values.location ?? "").trim() || "—" },
    { label: "日历行数", value: String(built.value.split("\r\n").length), hint: "CRLF 行尾，可直接存成 .ics" },
  ]);
}

function IcsFootnote({ values }: { values: Record<string, string> }) {
  const built = buildEvent({
    summary: (values.summary ?? "").trim() || "(无标题)",
    start: (values.start ?? "").trim(),
    minutes: Number(values.minutes || 60),
    allDay: (values.allDay ?? "no") === "yes",
    location: values.location ?? "",
    description: values.description ?? "",
    organizer: values.organizer ?? "",
  });
  if (!built.ok) return null;
  const name = ((values.summary ?? "event").trim() || "event").replace(/[\\/:*?"<>|\s]+/g, "-").slice(0, 40);
  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between">
        <p className="text-sm font-medium">生成的 .ics</p>
        <Button variant="outline" size="sm" onClick={() => downloadText(`${name}.ics`, built.value, "text/calendar;charset=utf-8")}>
          下载 .ics
        </Button>
      </div>
      <pre className="max-h-64 overflow-auto rounded-lg border bg-muted/30 p-3 text-xs leading-relaxed">{built.value}</pre>
    </div>
  );
}

export default function IcalEventGeneratorTool() {
  return (
    <FieldCalcShell
      fields={fields}
      initialValues={{ summary: "", start: "", minutes: "60", allDay: "no" }}
      compute={compute}
      resultLabel="事件摘要"
      footnote={(values) => <IcsFootnote values={values} />}
      resetLabel="重置"
    />
  );
}
