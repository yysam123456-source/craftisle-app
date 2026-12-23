"use client";

/** Create Fillable PDF — a form you type, not drag. */

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { downloadBlob } from "@/lib/tools-kit/download";
import { buildFillablePdf, parseFieldSpec, type FieldSpec } from "@/lib/tools-kit/pdf-form";

const SAMPLE = `姓名 | text
邮箱 | text
部门 | choice | 技术/销售/财务
同意条款 | checkbox`;

interface Built {
  bytes: Uint8Array;
  pages: number;
  fields: number;
  unprintableLabels: string[];
}

export default function CreateFillablePdfTool() {
  const [title, setTitle] = useState("入职登记表");
  const [instructions, setInstructions] = useState("");
  const [spec, setSpec] = useState(SAMPLE);
  const [built, setBuilt] = useState<Built | null>(null);
  const [preview, setPreview] = useState<FieldSpec[] | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function run() {
    setBusy(true);
    setError(null);
    try {
      const specs = parseFieldSpec(spec);
      const result = await buildFillablePdf(specs, {
        title: title.trim() || "Fillable form",
        instructions: instructions.trim() || undefined,
      });
      setPreview(specs);
      setBuilt({
        bytes: result.bytes,
        pages: result.pages,
        fields: result.fields,
        unprintableLabels: result.unprintableLabels,
      });
    } catch (cause) {
      setError((cause as Error).message);
      setBuilt(null);
      setPreview(null);
    } finally {
      setBusy(false);
    }
  }

  const fileName = `${(title.trim() || "form").replace(/[\\/:*?"<>|]/g, "-")}.pdf`;

  return (
    <div className="space-y-4">
      <div className="grid gap-3 sm:grid-cols-2">
        <label className="flex flex-col gap-1 text-sm">
          表单标题
          <input
            value={title}
            onChange={(event) => setTitle(event.target.value)}
            className="rounded-md border border-input bg-background px-2 py-1 text-sm"
          />
        </label>
        <label className="flex flex-col gap-1 text-sm">
          说明（可选，显示在标题下方）
          <input
            value={instructions}
            onChange={(event) => setInstructions(event.target.value)}
            placeholder="例如：请用黑色签字笔或直接键盘填写"
            className="rounded-md border border-input bg-background px-2 py-1 text-sm"
          />
        </label>
      </div>

      <label className="flex flex-col gap-1 text-sm">
        字段（每行一个：标签 | 类型 | 选项）
        <textarea
          value={spec}
          onChange={(event) => setSpec(event.target.value)}
          rows={10}
          spellCheck={false}
          className="w-full rounded-md border border-input bg-background p-3 font-mono text-xs"
        />
      </label>
      <p className="text-xs text-muted-foreground">
        类型写 <code>text</code>、<code>checkbox</code> 或 <code>choice</code>；下拉字段的选项用 <code>/</code> 分隔。<code>#</code> 开头是注释。字段名同时是 PDF 里的键，必须唯一。
      </p>

      <div className="flex flex-wrap gap-2">
        <Button onClick={run} disabled={busy}>{busy ? "生成中…" : "生成可填写 PDF"}</Button>
        <Button variant="ghost" onClick={() => setSpec(SAMPLE)}>恢复示例</Button>
      </div>

      {error && <p role="alert" className="text-sm text-destructive">{error}</p>}

      {built && preview && (
        <div className="space-y-3">
          <p className="text-sm">
            {built.fields} 个字段，{built.pages} 页。文本框、复选框与下拉都带真实表单域，可在任意阅读器里直接填写。
          </p>
          <ul className="flex flex-wrap gap-2 text-xs">
            {preview.map((field) => (
              <li key={field.label} className="rounded-full border px-2 py-0.5">
                {field.label} · {field.kind === "text" ? "文本" : field.kind === "checkbox" ? "复选" : `下拉（${field.options.join("/")}）`}
              </li>
            ))}
          </ul>
          {built.unprintableLabels.length > 0 && (
            <p className="rounded-md border border-amber-300 bg-amber-50 p-3 text-xs text-amber-800">
              这些文字没能印到页面上：{built.unprintableLabels.join("、")}。内置字体只覆盖西文，中文字段名仍会作为表单键存在，但页面上没有可见标题——填写功能不受影响。
            </p>
          )}
          <Button size="sm" onClick={() => downloadBlob(new Blob([built.bytes as BlobPart], { type: "application/pdf" }), fileName)}>
            下载 PDF
          </Button>
        </div>
      )}
    </div>
  );
}
