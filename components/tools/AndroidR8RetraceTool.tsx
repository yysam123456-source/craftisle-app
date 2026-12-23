"use client";

/** Turn an obfuscated R8/ProGuard stack trace back into class, method and line names. */

import { useState } from "react";
import { Copy, Download, Play, Check } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { copyText } from "@/lib/tools-kit/copy";
import { downloadText } from "@/lib/tools-kit/download";
import { parseMapping, retrace, type RetraceResult } from "@/lib/tools-kit/retrace";

const MAPPING_SAMPLE = [
  "com.demo.MainActivity -> a.a:",
  '    # {"id":"sourceFile","fileName":"MainActivity.kt"}',
  "    10:20:void onCreate():10:20 -> b",
  "    1:3:void render(android.view.View):30:40 -> c",
].join("\n");

const TRACE_SAMPLE = [
  "java.lang.NullPointerException: Attempt to invoke virtual method on a null object",
  "\tat a.a.b(SourceFile:15)",
  "\tat a.a.c(Main.kt:2)",
  "\tat android.app.Activity.performCreate(Activity.java:8000)",
].join("\n");

export default function AndroidR8RetraceTool() {
  const [mappingText, setMappingText] = useState(MAPPING_SAMPLE);
  const [trace, setTrace] = useState(TRACE_SAMPLE);
  const [result, setResult] = useState<RetraceResult | null>(null);
  const [summary, setSummary] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  function run() {
    setError(null);
    setResult(null);
    const mapping = parseMapping(mappingText);
    if (!mapping.classCount) {
      setError("没有从 mapping 里读到任何类，确认贴的是 mapping.txt 而不是混淆后的 dex 列表。");
      return;
    }
    const retraced = retrace(trace, mapping);
    if (!retraced.frames.length) {
      setError("堆栈里没有可读的行。");
      return;
    }
    setSummary(`${mapping.classCount} 个类 · ${mapping.memberCount} 个成员 · 还原 ${retraced.mapped}/${retraced.total} 行`);
    setResult(retraced);
  }

  const output = result ? result.frames.map((frame) => frame.text).join("\n") : "";

  async function handleCopy() {
    if (!output) return;
    if (await copyText(output)) {
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    }
  }

  return (
    <div className="space-y-4">
      <div className="grid gap-4 md:grid-cols-2">
        <div className="space-y-2">
          <label htmlFor="mapping-input" className="text-sm font-medium">
            mapping.txt
          </label>
          <Textarea
            id="mapping-input"
            value={mappingText}
            onChange={(event) => setMappingText(event.target.value)}
            rows={12}
            spellCheck={false}
            className="font-mono text-xs"
            placeholder={MAPPING_SAMPLE}
          />
        </div>
        <div className="space-y-2">
          <label htmlFor="trace-input" className="text-sm font-medium">
            崩溃堆栈
          </label>
          <Textarea
            id="trace-input"
            value={trace}
            onChange={(event) => setTrace(event.target.value)}
            rows={12}
            spellCheck={false}
            className="font-mono text-xs"
            placeholder={TRACE_SAMPLE}
          />
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <Button type="button" onClick={run} disabled={!mappingText.trim() || !trace.trim()}>
          <Play className="mr-1 h-3.5 w-3.5" /> 还原
        </Button>
        <Button
          type="button"
          variant="ghost"
          onClick={() => {
            setMappingText(MAPPING_SAMPLE);
            setTrace(TRACE_SAMPLE);
            setResult(null);
            setError(null);
          }}
        >
          填入示例
        </Button>
        <span className="text-xs text-muted-foreground">mapping 只在本页解析，不会上传。</span>
      </div>

      {error ? <p role="alert" className="text-sm text-destructive">{error}</p> : null}

      {result ? (
        <div className="space-y-3">
          <p className="text-xs text-muted-foreground">{summary}</p>
          <div className="space-y-1 rounded-md border border-border bg-muted/30 p-3 font-mono text-xs">
            {result.frames.map((frame, index) => (
              <div key={`${frame.raw}-${index}`} className={frame.mapped ? "text-foreground" : "text-muted-foreground"}>
                <div className="whitespace-pre-wrap break-all">{frame.text}</div>
                {frame.lineNote ? <div className="pl-4 text-[11px] text-muted-foreground">{frame.lineNote}</div> : null}
              </div>
            ))}
          </div>
          <div className="flex flex-wrap gap-2">
            <Button type="button" variant="outline" onClick={handleCopy}>
              {copied ? <Check className="mr-1 h-3.5 w-3.5" /> : <Copy className="mr-1 h-3.5 w-3.5" />}
              {copied ? "已复制" : "复制堆栈"}
            </Button>
            <Button type="button" variant="outline" onClick={() => downloadText(output, "retraced-stack.txt")}>
              <Download className="mr-1 h-3.5 w-3.5" /> 下载
            </Button>
          </div>
        </div>
      ) : null}
    </div>
  );
}
