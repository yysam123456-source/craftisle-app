"use client";

/** PDF Form to Excel — the field values, as a workbook. */

import { useState } from "react";
import { FileDropShell } from "@/components/tools/shells/FileDropShell";
import { Button } from "@/components/ui/button";
import { downloadBlob } from "@/lib/tools-kit/download";
import { listFormFields, type FormFieldValue } from "@/lib/tools-kit/pdf-form";
import { buildXlsx } from "@/lib/tools-kit/xlsx";
import { MAX_BYTES } from "@/lib/tools-kit/types";
import { usePdfBytes } from "@/components/tools/pdf/usePdfBytes";

export default function PdfFormToExcelTool() {
  return (
    <FileDropShell
      accept=".pdf,application/pdf"
      maxBytes={MAX_BYTES.pdf}
      maxFiles={1}
      instructions="Read a filled-in PDF form and put its field names and values into an .xlsx workbook you can sort, filter and archive. Useful for a stack of identical forms and for checking which ones came back blank."
      renderResult={(files, { clear }) => <Exporter file={files[0]} clear={clear} />}
    />
  );
}

function Exporter({ file, clear }: { file: File; clear: () => void }) {
  const { bytes, error: readError } = usePdfBytes(file);
  const [fields, setFields] = useState<FormFieldValue[] | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function read() {
    if (!bytes) return;
    setBusy(true);
    setError(null);
    try {
      setFields(await listFormFields(bytes));
    } catch (cause) {
      setError((cause as Error).message);
      setFields(null);
    } finally {
      setBusy(false);
    }
  }

  function save() {
    if (!fields) return;
    const rows: string[][] = [["字段", "类型", "当前值", "已填写"]];
    for (const field of fields) {
      rows.push([field.name, field.type, field.value, field.value === "" ? "否" : "是"]);
    }
    const xlsx = buildXlsx({ name: "表单字段", rows });
    downloadBlob(new Blob([xlsx as BlobPart], { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" }), `${file.name.replace(/\.pdf$/i, "")}-fields.xlsx`);
  }

  const filled = fields ? fields.filter((field) => field.value !== "").length : 0;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2">
        <Button onClick={read} disabled={busy || !bytes}>{busy ? "读取中…" : "读取表单字段"}</Button>
        {fields && fields.length > 0 && <Button variant="outline" onClick={save}>下载 Excel</Button>}
        <Button variant="ghost" onClick={clear}>换一个文件</Button>
      </div>

      {(readError || error) && <p role="alert" className="text-sm text-destructive">{readError ?? error}</p>}

      {fields && fields.length === 0 && (
        <p className="rounded-md border border-amber-300 bg-amber-50 p-3 text-xs text-amber-800">
          这份 PDF 没有表单字段，可能是扫描件或已被扁平化（打印成图片）。字段值已不存在，只能靠文字提取或 OCR。
        </p>
      )}

      {fields && fields.length > 0 && (
        <div className="space-y-3">
          <p className="text-sm">{fields.length} 个字段，其中 {filled} 个已填写。</p>
          <div className="max-h-72 overflow-auto rounded-md border">
            <table className="w-full text-left text-xs">
              <thead className="bg-muted/50">
                <tr><th className="px-2 py-1">字段</th><th className="px-2 py-1">类型</th><th className="px-2 py-1">当前值</th></tr>
              </thead>
              <tbody>
                {fields.map((field) => (
                  <tr key={field.name} className="border-t">
                    <td className="px-2 py-1 font-mono">{field.name}</td>
                    <td className="px-2 py-1 text-muted-foreground">{field.type}</td>
                    <td className="px-2 py-1">{field.value || <span className="text-muted-foreground">（空）</span>}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="text-xs text-muted-foreground">
            值按 PDF 里存的原样读取：复选框只记录开/关，日期是它被保存时的字符串，不做格式改写。
          </p>
        </div>
      )}
    </div>
  );
}
