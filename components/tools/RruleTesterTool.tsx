"use client";

/** RRULE tester: paste a rule and a start, see the next occurrences it produces. */

import { FieldCalcShell } from "@/components/tools/shells/FieldCalcShell";
import { describeRrule, expandRrule, formatStamp, parseRrule, parseStamp } from "@/lib/tools-kit/ics";
import { fail, ok, type FieldSpec, type ResultRow, type ToolOutcome } from "@/lib/tools-kit/types";

const fields: FieldSpec[] = [
  { kind: "text", key: "dtstart", label: "第一次开始（DTSTART）", placeholder: "2026-01-05 09:00", hint: "2026-01-05 09:00 或 2026-01-05T09:00" },
  { kind: "text", key: "rrule", label: "重复规则（RRULE）", placeholder: "FREQ=WEEKLY;BYDAY=MO,WE;COUNT=6", hint: "支持 FREQ / INTERVAL / COUNT / UNTIL / BYDAY" },
  { kind: "number", key: "limit", label: "最多列出几次", placeholder: "20", hint: "上限 200，COUNT 更小时以 COUNT 为准" },
];

function compute(values: Record<string, string>): ToolOutcome<ResultRow[]> {
  const start = parseStamp((values.dtstart ?? "").trim().replace("T", " "));
  if (!start) return fail("开始时间看不懂，用 2026-01-05 09:00。");
  const rule = parseRrule(values.rrule ?? "");
  if (!rule.ok) return fail(rule.issues[0].message);

  const limit = Math.min(200, Math.max(1, Number(values.limit || 20) || 20));
  const occurrences = expandRrule(start, rule.value, limit);
  if (occurrences.length === 0) return fail("这条规则没有产生任何日期，检查 UNTIL 是否早于 DTSTART。");

  const days = occurrences.map((stamp) => formatStamp(stamp).slice(0, 10));
  const uniqueDays = new Set(days);
  const weekdays = occurrences.map((stamp) => new Date(Date.UTC(stamp.y, stamp.m - 1, stamp.d)).getUTCDay());
  const weekend = weekdays.filter((day) => day === 0 || day === 6).length;

  return ok([
    { label: "规则", value: describeRrule(rule.value) },
    { label: "列出的次数", value: String(occurrences.length) },
    { label: "第一次", value: formatStamp(occurrences[0]) },
    { label: "最后一次", value: formatStamp(occurrences[occurrences.length - 1]) },
    { label: "覆盖天数", value: String(uniqueDays.size), hint: "同一天出现多次时会小于次数" },
    { label: "落在周末", value: `${weekend} 次` },
  ]);
}

function OccurrenceFootnote({ values }: { values: Record<string, string> }) {
  const start = parseStamp((values.dtstart ?? "").trim().replace("T", " "));
  const rule = parseRrule(values.rrule ?? "");
  if (!start || !rule.ok) return null;
  const limit = Math.min(200, Math.max(1, Number(values.limit || 20) || 20));
  const occurrences = expandRrule(start, rule.value, limit);
  if (occurrences.length === 0) return null;

  return (
    <div className="rounded-lg border">
      <p className="border-b bg-muted/40 p-2 text-sm font-medium">展开的日期</p>
      <ol className="grid max-h-64 grid-cols-2 gap-x-4 p-3 text-sm sm:grid-cols-3">
        {occurrences.map((stamp, index) => (
          <li key={`${stamp.y}-${stamp.m}-${stamp.d}-${index}`} className="tabular-nums text-muted-foreground">
            <span className="mr-2 inline-block w-6 text-right text-xs">{index + 1}</span>
            {formatStamp(stamp)}
          </li>
        ))}
      </ol>
    </div>
  );
}

export default function RruleTesterTool() {
  return (
    <FieldCalcShell
      fields={fields}
      initialValues={{ dtstart: "2026-01-05 09:00", rrule: "FREQ=WEEKLY;BYDAY=MO,WE;COUNT=6", limit: "20" }}
      compute={compute}
      resultLabel="规则结果"
      footnote={(values) => <OccurrenceFootnote values={values} />}
      resetLabel="重置"
    />
  );
}
