"use client";

/**
 * JSON Lines Viewer — turns one-record-per-line JSON into a readable table,
 * with per-column type summaries so a malformed field is obvious at a glance.
 */

import { useMemo, useState } from "react";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { JSONL_NOTES, parseJsonl } from "@/lib/tools-kit/jsonlines";

const SAMPLE = `{"id":1,"name":"ada","plan":"free","seats":3,"active":true}
{"id":2,"name":"lin","plan":"pro","seats":12,"active":true,"note":"renewed"}
{"id":3,"name":"moe","plan":"pro","seats":"7","active":false}`;

const ROW_CAPS = [20, 50, 200, 1000];

type Json = null | boolean | number | string | Json[] | { [key: string]: Json };

function typeOf(value: Json | undefined): string {
  if (value === undefined) return "—";
  if (value === null) return "null";
  if (Array.isArray(value)) return "array";
  return typeof value;
}

function cellText(value: Json | undefined): string {
  if (value === undefined) return "";
  if (value === null) return "null";
  if (typeof value === "string") return value;
  return JSON.stringify(value);
}

export default function JsonlViewerTool() {
  const [input, setInput] = useState(SAMPLE);
  const [cap, setCap] = useState(50);
  const [filter, setFilter] = useState("");

  const parsed = useMemo(() => parseJsonl(input), [input]);

  const rows = useMemo(() => {
    if (!parsed.ok) return [] as { line: number; value: Json }[];
    return parsed.value.rows.map((value, index) => ({ line: index + 1, value: value as Json }));
  }, [parsed]);

  const columns = useMemo(() => {
    const seen: string[] = [];
    for (const row of rows) {
      if (row.value !== null && typeof row.value === "object" && !Array.isArray(row.value)) {
        for (const key of Object.keys(row.value as { [key: string]: Json })) {
          if (!seen.includes(key)) seen.push(key);
        }
      }
    }
    return seen;
  }, [rows]);

  const filtered = useMemo(() => {
    const needle = filter.trim().toLowerCase();
    if (!needle) return rows;
    return rows.filter((row) => JSON.stringify(row.value).toLowerCase().includes(needle));
  }, [rows, filter]);

  const typeSummary = useMemo(() => {
    const summary: Record<string, Record<string, number>> = {};
    for (const key of columns) {
      summary[key] = {};
      for (const row of rows) {
        const value = row.value !== null && typeof row.value === "object" && !Array.isArray(row.value)
          ? (row.value as { [key: string]: Json })[key]
          : undefined;
        const type = typeOf(value);
        summary[key][type] = (summary[key][type] ?? 0) + 1;
      }
    }
    return summary;
  }, [columns, rows]);

  const visible = filtered.slice(0, cap);

  return (
    <div className="space-y-5">
      <div className="grid gap-4 lg:grid-cols-[minmax(0,420px)_1fr]">
        <div className="space-y-1.5">
          <Label htmlFor="jlv-input">JSON Lines in</Label>
          <Textarea
            id="jlv-input"
            value={input}
            onChange={(event) => setInput(event.target.value)}
            placeholder={SAMPLE}
            className="min-h-64 font-mono text-xs"
          />
          <div className="grid grid-cols-2 gap-2">
            <div className="space-y-1">
              <Label htmlFor="jlv-filter" className="text-xs">
                Filter (substring of a record)
              </Label>
              <input
                id="jlv-filter"
                value={filter}
                onChange={(event) => setFilter(event.target.value)}
                placeholder="pro"
                className="w-full rounded-md border border-input bg-background px-2.5 py-1.5 text-xs"
              />
            </div>
            <div className="space-y-1">
              <Label htmlFor="jlv-cap" className="text-xs">
                Row cap
              </Label>
              <select
                id="jlv-cap"
                value={cap}
                onChange={(event) => setCap(Number(event.target.value))}
                className="w-full rounded-md border border-input bg-background px-2.5 py-1.5 text-xs"
              >
                {ROW_CAPS.map((value) => (
                  <option key={value} value={value}>
                    {value} rows
                  </option>
                ))}
              </select>
            </div>
          </div>
          <div className="flex gap-2">
            <Button variant="outline" size="sm" onClick={() => setInput(SAMPLE)}>
              Load sample
            </Button>
            <Button variant="ghost" size="sm" onClick={() => setInput("")}>
              Clear
            </Button>
          </div>
        </div>

        <div className="space-y-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <Label>Records</Label>
            <p className="text-xs text-muted-foreground">
              {parsed.ok
                ? `${filtered.length} of ${rows.length} record(s) · ${columns.length} column(s) · showing ${visible.length}`
                : "waiting for valid JSON Lines"}
            </p>
          </div>

          {!parsed.ok ? (
            <div className="rounded-lg border border-destructive/40 bg-destructive/5 p-4 text-sm text-destructive">
              {parsed.issues[0].message}
            </div>
          ) : rows.length === 0 ? (
            <p className="rounded-lg border bg-muted/30 p-6 text-sm text-muted-foreground">
              No records yet. Paste one JSON value per line.
            </p>
          ) : columns.length === 0 ? (
            <pre className="overflow-auto rounded-lg border bg-muted/20 p-4 font-mono text-xs">
              {rows.slice(0, cap).map((row) => cellText(row.value)).join("\n")}
            </pre>
          ) : (
            <div className="overflow-auto rounded-lg border">
              <table className="w-full border-collapse text-xs">
                <thead className="bg-muted/60">
                  <tr>
                    <th className="whitespace-nowrap border-b px-2 py-1.5 text-left font-medium text-muted-foreground">#</th>
                    {columns.map((column) => (
                      <th key={column} className="border-b px-2 py-1.5 text-left align-bottom font-medium">
                        <span className="block font-mono">{column}</span>
                        <span className="mt-0.5 block text-[10px] font-normal text-muted-foreground">
                          {Object.entries(typeSummary[column] ?? {})
                            .filter(([type]) => type !== "—")
                            .map(([type, count]) => `${type}×${count}`)
                            .join(" · ") || "missing"}
                        </span>
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {visible.map((row) => (
                    <tr key={row.line} className="odd:bg-background even:bg-muted/20">
                      <td className="whitespace-nowrap border-b px-2 py-1.5 text-muted-foreground">{row.line}</td>
                      {columns.map((column) => {
                        const value =
                          row.value !== null && typeof row.value === "object" && !Array.isArray(row.value)
                            ? (row.value as { [key: string]: Json })[column]
                            : undefined;
                        const text = cellText(value);
                        return (
                          <td key={column} className="max-w-[280px] truncate border-b px-2 py-1.5 font-mono" title={text}>
                            {value === undefined ? <span className="text-muted-foreground/60">—</span> : text}
                          </td>
                        );
                      })}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {filtered.length > visible.length ? (
            <p className="text-xs text-muted-foreground">
              {filtered.length - visible.length} more record(s) hidden by the row cap — raise it above to see them.
            </p>
          ) : null}
        </div>
      </div>

      <ul className="space-y-1 text-xs text-muted-foreground">
        {JSONL_NOTES.map((note) => (
          <li key={note}>• {note}</li>
        ))}
      </ul>
    </div>
  );
}
