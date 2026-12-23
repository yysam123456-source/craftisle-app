"use client";

/** Check a translation file for the four defects that break a release. */

import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { FileDropShell } from "@/components/tools/shells/FileDropShell";
import { downloadText } from "@/lib/tools-kit/download";
import { checkReport, checkTranslations, parsePo, parseXliff, type TranslationCheck, type TranslationUnit } from "@/lib/tools-kit/xliff";
import { MAX_BYTES } from "@/lib/tools-kit/types";

const KIND_LABEL: Record<string, string> = {
  untranslated: "未翻译",
  identical: "与原文相同",
  placeholder: "占位符",
  tag: "标签",
  fuzzy: "fuzzy",
  whitespace: "空白",
};

export default function XliffPoTranslationCheckerTool() {
  return (
    <FileDropShell
      accept=".xliff,.xlf,.po,.pot,text/xml,text/plain"
      maxBytes={MAX_BYTES.text}
      maxFiles={1}
      instructions="Drop an .xliff / .xlf / .po file. Empty targets, targets identical to the source, placeholders that were dropped or duplicated, and inline tags that moved are all listed by unit id."
      renderResult={(files, { clear }) => <Checker file={files[0]} clear={clear} />}
    />
  );
}

function Checker({ file, clear }: { file: File; clear: () => void }) {
  const [units, setUnits] = useState<TranslationUnit[] | null>(null);
  const [format, setFormat] = useState<"xliff" | "po">("xliff");
  const [error, setError] = useState<string | null>(null);
  const [flagFuzzy, setFlagFuzzy] = useState(true);
  const [allowIdentical, setAllowIdentical] = useState(false);

  useEffect(() => {
    let alive = true;
    setUnits(null);
    setError(null);

    (async () => {
      const text = await file.text();
      if (!alive) return;
      if (/\.po(t)?$/i.test(file.name)) {
        const parsed = parsePo(text);
        if (!alive) return;
        if (!parsed.length) setError("没有读到 PO 条目（msgid/msgstr）。");
        else {
          setUnits(parsed);
          setFormat("po");
        }
        return;
      }
      const parsed = parseXliff(text);
      if (!alive) return;
      if (parsed.ok) {
        setUnits(parsed.value);
        setFormat("xliff");
      } else setError(parsed.issues[0].message);
    })();

    return () => {
      alive = false;
    };
  }, [file]);

  if (error) {
    return (
      <div className="space-y-3">
        <p role="alert" className="text-sm text-destructive">{error}</p>
        <Button variant="ghost" onClick={clear}>换一个文件</Button>
      </div>
    );
  }
  if (!units) return <p className="text-sm text-muted-foreground">正在读 {file.name}…</p>;

  const check: TranslationCheck = checkTranslations(units, { flagFuzzy, allowIdentical });
  const report = checkReport(check, file.name);
  const coverage = check.total ? Math.round((check.translated / check.total) * 100) : 0;

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-sm">
          {file.name} · {format === "po" ? "gettext PO" : "XLIFF"} · {check.total} 条 · 已译 {check.translated}（{coverage}%）
        </p>
        <Button variant="ghost" size="sm" onClick={clear}>换一个文件</Button>
      </div>

      <div className="flex flex-wrap gap-4 text-xs">
        <label className="flex items-center gap-1.5">
          <input type="checkbox" checked={flagFuzzy} onChange={(event) => setFlagFuzzy(event.target.checked)} />
          把 fuzzy 记为问题
        </label>
        <label className="flex items-center gap-1.5">
          <input type="checkbox" checked={allowIdentical} onChange={(event) => setAllowIdentical(event.target.checked)} />
          允许译文与原文相同（同形词语言）
        </label>
      </div>

      <div className="grid grid-cols-2 gap-2 sm:grid-cols-6">
        {(["untranslated", "placeholder", "tag", "identical", "fuzzy", "whitespace"] as const).map((kind) => (
          <div key={kind} className="rounded-md border border-border p-3">
            <p className="text-xs text-muted-foreground">{KIND_LABEL[kind]}</p>
            <p className={`text-xl font-semibold ${check.byKind[kind] ? "text-amber-600" : "text-muted-foreground"}`}>{check.byKind[kind]}</p>
          </div>
        ))}
      </div>

      {check.issues.length ? (
        <div className="max-h-96 overflow-auto">
          <table className="w-full text-left text-xs">
            <thead className="text-muted-foreground">
              <tr>
                <th className="py-1 pr-3 font-normal">单元</th>
                <th className="py-1 pr-3 font-normal">类型</th>
                <th className="py-1 font-normal">说明</th>
              </tr>
            </thead>
            <tbody>
              {check.issues.slice(0, 300).map((issue, index) => (
                <tr key={`${issue.id}-${issue.kind}-${index}`} className="border-t border-border/60 align-top">
                  <td className="py-1 pr-3 font-mono">{issue.id}</td>
                  <td className="py-1 pr-3 whitespace-nowrap">{KIND_LABEL[issue.kind]}</td>
                  <td className="py-1 text-muted-foreground">{issue.detail}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <p className="rounded-md border border-emerald-500/30 bg-emerald-500/5 p-3 text-sm text-emerald-700">
          没有发现问题：{check.total} 条都已翻译，占位符与标签一致。
        </p>
      )}

      <div className="flex flex-wrap gap-2">
        <Button size="sm" onClick={() => downloadText(report, "translation-check.md", "text/markdown;charset=utf-8")}>下载报告</Button>
      </div>
    </div>
  );
}
