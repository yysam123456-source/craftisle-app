"use client";

/** Invoice Studio — 9 document templates, filled locally and exported to PDF. */

import { useMemo, useState } from "react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Download, Plus, Trash2, Loader2, FileText } from "lucide-react";
import { toast } from "sonner";
import {
  DOC_TYPES, defaultDocument, computeTotals, renderDocumentPdf, downloadDocumentPdf,
  type DocumentData, type DocTypeId,
} from "@/lib/invoice-studio";

export default function InvoiceStudioTool() {
  const [data, setData] = useState<DocumentData>(() => defaultDocument("invoice"));
  const [busy, setBusy] = useState(false);
  const totals = useMemo(() => computeTotals(data.items, data.taxPct), [data.items, data.taxPct]);

  const set = <K extends keyof DocumentData>(key: K, value: DocumentData[K]) =>
    setData((d) => ({ ...d, [key]: value }));

  const setItem = (index: number, key: keyof DocumentData["items"][number], value: string | number) =>
    setData((d) => ({
      ...d,
      items: d.items.map((it, i) => i === index ? { ...it, [key]: value } : it),
    }));

  const generate = async () => {
    setBusy(true);
    try {
      const bytes = await renderDocumentPdf(data);
      downloadDocumentPdf(bytes, data);
      toast.success("PDF downloaded");
    } catch (e) {
      toast.error((e as Error)?.message || "Could not generate PDF");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-5">
      <div>
        <p className="mb-3 text-sm text-muted-foreground">
          Pick a document type, fill in the details and download a clean A4 PDF.
          Everything is generated in your browser — no account, no upload, no watermark.
        </p>
        <div className="flex flex-wrap gap-2">
          {DOC_TYPES.map((t) => (
            <Button key={t.id} size="sm" variant={data.type === t.id ? "default" : "outline"}
              onClick={() => setData((d) => ({ ...defaultDocument(t.id as DocTypeId), from: d.from, to: d.to }))}>
              {t.label}
            </Button>
          ))}
        </div>
      </div>

      <div className="grid gap-5 md:grid-cols-2">
        <div className="space-y-3 rounded-xl border p-4">
          <h3 className="flex items-center gap-2 text-sm font-semibold"><FileText className="h-4 w-4" /> Details</h3>
          <div className="grid grid-cols-2 gap-3">
            <label className="text-xs text-muted-foreground">Number
              <Input value={data.number} onChange={(e) => set("number", e.target.value)} className="mt-1" />
            </label>
            <label className="text-xs text-muted-foreground">Currency
              <Input value={data.currency} onChange={(e) => set("currency", e.target.value)} className="mt-1" />
            </label>
            <label className="text-xs text-muted-foreground">Date
              <Input type="date" value={data.date} onChange={(e) => set("date", e.target.value)} className="mt-1" />
            </label>
            <label className="text-xs text-muted-foreground">Due date
              <Input type="date" value={data.dueDate} onChange={(e) => set("dueDate", e.target.value)} className="mt-1" />
            </label>
          </div>
          <label className="block text-xs text-muted-foreground">From
            <Textarea rows={4} value={data.from} onChange={(e) => set("from", e.target.value)} className="mt-1" />
          </label>
          <label className="block text-xs text-muted-foreground">Bill to
            <Textarea rows={4} value={data.to} onChange={(e) => set("to", e.target.value)} className="mt-1" />
          </label>
          <label className="block text-xs text-muted-foreground">Tax (%) — use 0 for tax-exempt
            <Input type="number" step="any" value={data.taxPct} onChange={(e) => set("taxPct", Number(e.target.value))} className="mt-1 w-32" />
          </label>
          <label className="block text-xs text-muted-foreground">Notes
            <Textarea rows={3} value={data.notes} onChange={(e) => set("notes", e.target.value)} className="mt-1" />
          </label>
        </div>

        <div className="space-y-3 rounded-xl border p-4">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-semibold">Line items</h3>
            <Button size="sm" variant="outline" onClick={() => set("items", [...data.items, { description: "", qty: 1, unitPrice: 0 }])}>
              <Plus className="mr-1 h-4 w-4" /> Add line
            </Button>
          </div>
          <div className="space-y-2">
            {data.items.map((item, i) => (
              <div key={i} className="rounded-lg border p-2">
                <div className="flex gap-2">
                  <Input
                    placeholder="Description"
                    value={item.description}
                    onChange={(e) => setItem(i, "description", e.target.value)}
                    className="flex-1"
                  />
                  <Button size="sm" variant="ghost" onClick={() => set("items", data.items.filter((_, x) => x !== i))} disabled={data.items.length === 1}>
                    <Trash2 className="h-4 w-4" />
                  </Button>
                </div>
                <div className="mt-2 grid grid-cols-2 gap-2">
                  <label className="text-[10px] text-muted-foreground">Qty
                    <Input type="number" step="any" value={item.qty} onChange={(e) => setItem(i, "qty", Number(e.target.value))} className="mt-1" />
                  </label>
                  <label className="text-[10px] text-muted-foreground">Unit price
                    <Input type="number" step="any" value={item.unitPrice} onChange={(e) => setItem(i, "unitPrice", Number(e.target.value))} className="mt-1" />
                  </label>
                </div>
              </div>
            ))}
          </div>
          <div className="space-y-1 border-t pt-3 text-sm">
            <div className="flex justify-between"><span className="text-muted-foreground">Subtotal</span><span>{data.currency} {totals.subtotal.toFixed(2)}</span></div>
            {data.taxPct > 0 && <div className="flex justify-between"><span className="text-muted-foreground">Tax ({data.taxPct}%)</span><span>{data.currency} {totals.tax.toFixed(2)}</span></div>}
            <div className="flex justify-between border-t pt-2 text-base font-semibold"><span>Total</span><span>{data.currency} {totals.total.toFixed(2)}</span></div>
          </div>
          <Badge variant="outline">A4 · {DOC_TYPES.find((t) => t.id === data.type)?.heading}</Badge>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-3">
        <Button onClick={() => void generate()} disabled={busy}>
          {busy ? <Loader2 className="mr-1 h-4 w-4 animate-spin" /> : <Download className="mr-1 h-4 w-4" />}
          {busy ? "Generating…" : "Download PDF"}
        </Button>
        <span className="text-xs text-muted-foreground">
          This is a billing document template, not accounting software. Check tax rules for your jurisdiction.
        </span>
      </div>
    </div>
  );
}
