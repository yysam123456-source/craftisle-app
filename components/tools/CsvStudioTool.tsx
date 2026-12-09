"use client";

import { useCallback, useMemo, useRef, useState } from "react";
import { useIncomingFile } from "@/lib/file-store/use-incoming-file";
import { Upload, Trash2, Download, Copy, Sparkles, AlertTriangle, ShieldAlert } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
} from "recharts";
import {
  parseCsv,
  profileColumns,
  countDuplicateRows,
  cleanCsv,
  stringifyCsv,
  type CsvData,
  type CleanOp,
} from "@/lib/csv-studio";

const PII_LABEL: Record<string, string> = {
  email: "Email",
  phone: "Phone",
  "credit-card": "Card number",
  ip: "IP address",
  ssn: "SSN",
};

/**
 * CSV Studio —— P0-1 工作台。
 * 上传 CSV → 列类型推断/统计/缺失/重复/PII 检测 → 一键清洗 → 图表 → 导出。
 * 全部本地，无上传。
 */
export default function CsvStudioTool() {
  const [text, setText] = useState("");
  const [data, setData] = useState<CsvData | null>(null);
  const [ops, setOps] = useState<CleanOp[]>(["trim"]);
  const fileRef = useRef<HTMLInputElement>(null);

  const parse = useCallback((raw: string) => {
    if (!raw.trim()) {
      setData(null);
      return;
    }
    try {
      const parsed = parseCsv(raw);
      if (parsed.headers.length === 0) {
        toast.error("No valid CSV rows found");
        return;
      }
      setData(parsed);
      toast.success(`Parsed ${parsed.rows.length} rows × ${parsed.headers.length} columns`);
    } catch {
      toast.error("Failed to parse CSV");
    }
  }, []);

  const handleFile = useCallback(
    async (file?: File) => {
      if (!file) return;
      const raw = await file.text();
      setText(raw);
      parse(raw);
    },
    [parse],
  );

  // 接住拖放/上一工具交出的 CSV —— 用户不需要重新选择
  useIncomingFile(handleFile);

  const profiles = useMemo(() => (data ? profileColumns(data) : []), [data]);
  const dupes = useMemo(() => (data ? countDuplicateRows(data.rows) : 0), [data]);

  const cleaned = useMemo(() => (data ? cleanCsv(data, ops) : null), [data, ops]);
  const cleanOutput = useMemo(() => (cleaned ? stringifyCsv(cleaned) : ""), [cleaned]);

  const toggleOp = (op: CleanOp) => {
    setOps((prev) => (prev.includes(op) ? prev.filter((x) => x !== op) : [...prev, op]));
  };

  const download = () => {
    if (!cleanOutput) return;
    const blob = new Blob([cleanOutput], { type: "text/csv;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "cleaned.csv";
    a.click();
    URL.revokeObjectURL(url);
  };

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(cleanOutput);
      toast.success("Copied to clipboard");
    } catch {
      toast.error("Copy failed");
    }
  };

  const chartData = profiles.map((p) => ({
    name: p.name.length > 12 ? `${p.name.slice(0, 12)}…` : p.name,
    filled: p.filled,
    missing: p.missing,
  }));

  return (
    <div className="space-y-6">
      {/* 输入区 */}
      <div className="rounded-xl border border-dashed bg-muted/20 p-4">
        <div className="flex flex-wrap items-center gap-3">
          <input
            ref={fileRef}
            type="file"
            accept=".csv,.tsv,text/csv,text/plain"
            className="hidden"
            onChange={(e) => void handleFile(e.target.files?.[0])}
          />
          <Button onClick={() => fileRef.current?.click()} variant="outline" size="sm">
            <Upload className="mr-1 h-4 w-4" /> Choose CSV
          </Button>
          <span className="text-sm text-muted-foreground">
            or paste below · delimiter auto-detected · files never leave your device
          </span>
        </div>
        <Textarea
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder="Paste CSV here, e.g.&#10;name,email,age&#10;Alice,alice@example.com,30"
          className="mt-3 min-h-32 font-mono text-sm"
        />
        <div className="mt-3 flex gap-2">
          <Button onClick={() => parse(text)} size="sm">
            <Sparkles className="mr-1 h-4 w-4" /> Analyze
          </Button>
          <Button
            variant="ghost"
            size="sm"
            onClick={() => {
              setText("");
              setData(null);
            }}
          >
            <Trash2 className="mr-1 h-4 w-4" /> Clear
          </Button>
        </div>
      </div>

      {data && (
        <>
          {/* 概览 */}
          <div className="grid gap-3 sm:grid-cols-4">
            <div className="rounded-lg border bg-card p-4">
              <p className="text-xs text-muted-foreground">Rows</p>
              <p className="mt-1 text-2xl font-bold">{data.rows.length}</p>
            </div>
            <div className="rounded-lg border bg-card p-4">
              <p className="text-xs text-muted-foreground">Columns</p>
              <p className="mt-1 text-2xl font-bold">{data.headers.length}</p>
            </div>
            <div className="rounded-lg border bg-card p-4">
              <p className="text-xs text-muted-foreground">Delimiter</p>
              <p className="mt-1 text-2xl font-bold font-mono">
                {data.delimiter === "\t" ? "TAB" : data.delimiter}
              </p>
            </div>
            <div className="rounded-lg border bg-card p-4">
              <p className="text-xs text-muted-foreground">Duplicate rows</p>
              <p className="mt-1 text-2xl font-bold text-amber-600">{dupes}</p>
            </div>
          </div>

          {/* PII 警告 */}
          {profiles.some((p) => p.pii) && (
            <div className="flex items-start gap-3 rounded-lg border border-amber-300 bg-amber-50 p-4 text-sm text-amber-900 dark:bg-amber-950/30 dark:text-amber-200">
              <ShieldAlert className="mt-0.5 h-5 w-5 shrink-0" />
              <div>
                <p className="font-semibold">Potential personal data detected</p>
                <p className="mt-1">
                  {profiles
                    .filter((p) => p.pii)
                    .map((p) => `${p.name} (${PII_LABEL[p.pii || ""]})`)
                    .join(", ")}
                  . Consider masking before sharing this file.
                </p>
              </div>
            </div>
          )}

          {/* 列 Profile 表 */}
          <section>
            <h2 className="text-lg font-semibold">Column profile</h2>
            <div className="mt-3 overflow-x-auto rounded-lg border">
              <table className="w-full text-sm">
                <thead className="bg-muted/50">
                  <tr>
                    <th className="px-3 py-2 text-left font-medium">Column</th>
                    <th className="px-3 py-2 text-left font-medium">Type</th>
                    <th className="px-3 py-2 text-right font-medium">Filled</th>
                    <th className="px-3 py-2 text-right font-medium">Missing</th>
                    <th className="px-3 py-2 text-right font-medium">Unique</th>
                    <th className="px-3 py-2 text-left font-medium">Samples</th>
                  </tr>
                </thead>
                <tbody>
                  {profiles.map((p) => (
                    <tr key={p.index} className="border-t">
                      <td className="px-3 py-2 font-medium">
                        {p.name}
                        {p.pii && (
                          <Badge variant="outline" className="ml-2 text-xs text-amber-600">
                            PII
                          </Badge>
                        )}
                      </td>
                      <td className="px-3 py-2">
                        <Badge variant="secondary" className="text-xs">{p.type}</Badge>
                        {p.type === "number" && p.min !== undefined && (
                          <span className="ml-2 text-xs text-muted-foreground">
                            {p.min}–{p.max}
                          </span>
                        )}
                      </td>
                      <td className="px-3 py-2 text-right">{p.filled}</td>
                      <td className={`px-3 py-2 text-right ${p.missing > 0 ? "text-amber-600" : ""}`}>
                        {p.missing}
                      </td>
                      <td className="px-3 py-2 text-right">{p.unique}</td>
                      <td className="max-w-48 truncate px-3 py-2 text-xs text-muted-foreground">
                        {p.samples.join(" · ")}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>

          {/* 缺失值图表 */}
          {profiles.length > 0 && (
            <section>
              <h2 className="text-lg font-semibold">Filled vs missing per column</h2>
              <div className="mt-3 h-56 rounded-lg border bg-card p-3">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={chartData}>
                    <XAxis dataKey="name" tick={{ fontSize: 10 }} />
                    <YAxis tick={{ fontSize: 10 }} />
                    <Tooltip />
                    <Bar dataKey="filled" fill="#3b82f6" name="Filled" />
                    <Bar dataKey="missing" fill="#f59e0b" name="Missing" />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </section>
          )}

          {/* 清洗 + 导出 */}
          <section className="rounded-xl border bg-card p-5">
            <h2 className="text-lg font-semibold">Clean &amp; export</h2>
            <div className="mt-3 flex flex-wrap gap-2">
              {(
                [
                  ["trim", "Trim whitespace"],
                  ["dedupe", "Remove duplicate rows"],
                  ["dropEmptyRows", "Drop empty rows"],
                  ["normalizeHeaders", "Normalize headers"],
                ] as [CleanOp, string][]
              ).map(([op, label]) => (
                <Button
                  key={op}
                  size="sm"
                  variant={ops.includes(op) ? "default" : "outline"}
                  onClick={() => toggleOp(op)}
                >
                  {label}
                </Button>
              ))}
            </div>
            <p className="mt-3 text-sm text-muted-foreground">
              Output: {cleaned?.rows.length || 0} rows × {cleaned?.headers.length || 0} columns
            </p>
            <div className="mt-3 flex gap-2">
              <Button onClick={download} size="sm">
                <Download className="mr-1 h-4 w-4" /> Download cleaned CSV
              </Button>
              <Button onClick={() => void copy()} variant="outline" size="sm">
                <Copy className="mr-1 h-4 w-4" /> Copy
              </Button>
            </div>
          </section>
        </>
      )}

      {!data && (
        <div className="flex items-center gap-2 rounded-lg border border-dashed p-4 text-sm text-muted-foreground">
          <AlertTriangle className="h-4 w-4" />
          Paste or choose a CSV file, then click Analyze to see column profiles and cleaning options.
        </div>
      )}
    </div>
  );
}
