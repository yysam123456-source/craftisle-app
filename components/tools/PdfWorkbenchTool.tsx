"use client";

/**
 * PDF Workbench — P0-3 M1.
 * Page grid (rotate/delete/reorder/extract) + merge + Bates + signature stamp +
 * TRUE redaction with post-verification. All processing is local.
 *
 * Replaces the old `pdf-tools` shell that only showed an alert.
 */

import { useCallback, useEffect, useRef, useState } from "react";
import { useIncomingFile } from "@/lib/file-store/use-incoming-file";
import {
  Upload, Trash2, RotateCw, ArrowUp, ArrowDown, Download, Check, AlertTriangle,
  FilePlus2, Hash, PenLine, ShieldCheck, Loader2, X, CheckSquare,
} from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import {
  loadPdf,
  pageInfo,
  applyPageOp,
  mergePdfs,
  addBates,
  stampImage,
  buildRedactedPdf,
  verifyRedaction,
  readFormFields,
  fillForm,
  loadPdfjs,
  downloadPdf,
  toBlob,
  type PageInfo,
  type BatesPosition,
  type RasterPage,
  type RedactionCheck,
  type FormField,
} from "@/lib/pdf-workbench";
import { RedactCanvas, type RedactBox } from "@/components/tools/PdfRedactCanvas";

type Tab = "pages" | "merge" | "bates" | "sign" | "form" | "redact";

const TABS: { id: Tab; label: string; icon: typeof RotateCw }[] = [
  { id: "pages", label: "Pages", icon: RotateCw },
  { id: "merge", label: "Merge", icon: FilePlus2 },
  { id: "bates", label: "Bates number", icon: Hash },
  { id: "sign", label: "Sign / stamp", icon: PenLine },
  { id: "form", label: "Form fill", icon: CheckSquare },
  { id: "redact", label: "Redact", icon: ShieldCheck },
];

/** Render one page of a Uint8Array PDF to a data URL (low-res thumbnail). */
async function renderThumb(bytes: Uint8Array, pageIndex: number, scale = 0.6): Promise<string> {
  const pdfjs = await loadPdfjs();
  const doc = await pdfjs.getDocument({ data: bytes.slice().buffer as ArrayBuffer }).promise;
  const page = await doc.getPage(pageIndex + 1);
  const viewport = page.getViewport({ scale });
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.floor(viewport.width));
  canvas.height = Math.max(1, Math.floor(viewport.height));
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Canvas unavailable");
  await page.render({ canvasContext: ctx, viewport }).promise;
  const url = canvas.toDataURL("image/jpeg", 0.7);
  await doc.destroy?.();
  return url;
}

export default function PdfWorkbenchTool() {
  const [bytes, setBytes] = useState<Uint8Array | null>(null);
  const [pages, setPages] = useState<PageInfo[]>([]);
  const [thumbs, setThumbs] = useState<string[]>([]);
  const [fileName, setFileName] = useState("document.pdf");
  const [selected, setSelected] = useState<Set<number>>(new Set());
  const [tab, setTab] = useState<Tab>("pages");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [check, setCheck] = useState<RedactionCheck | null>(null);
  const [mergeFiles, setMergeFiles] = useState<File[]>([]);
  const [batesPrefix, setBatesPrefix] = useState("");
  const [batesStart, setBatesStart] = useState(1);
  const [batesPos, setBatesPos] = useState<BatesPosition>("bottom-right");
  const [stampFile, setStampFile] = useState<File | null>(null);
  const [stampPage, setStampPage] = useState(0);
  const [redactPage, setRedactPage] = useState(0);
  const [redactBoxes, setRedactBoxes] = useState<RedactBox[]>([]);
  const [fields, setFields] = useState<FormField[] | null>(null);
  const [formValues, setFormValues] = useState<Record<string, string>>({});
  const [flattenForm, setFlattenForm] = useState(true);
  const fileRef = useRef<HTMLInputElement>(null);

  const loadDocument = useCallback(async (file?: File) => {
    if (!file) return;
    setBusy(true);
    setError(null);
    setCheck(null);
    try {
      const raw = new Uint8Array(await file.arrayBuffer());
      const doc = await loadPdf(raw);
      const info = pageInfo(doc);
      setBytes(raw);
      setPages(info);
      setFileName(file.name);
      setSelected(new Set());
      setStampPage(0);
      setRedactPage(0);
      setRedactBoxes([]);
      // Thumbnails are best-effort; failure must not block page operations.
      const limit = Math.min(info.length, 60);
      const urls: string[] = [];
      for (let i = 0; i < limit; i += 1) {
        try {
          urls.push(await renderThumb(raw, i));
        } catch {
          urls.push("");
        }
      }
      setThumbs(urls);
      toast.success(`Loaded ${file.name} · ${info.length} page(s)`);
    } catch (e) {
      const msg = e instanceof Error ? e.message : "Could not load PDF";
      setError(msg);
      toast.error(msg);
    } finally {
      setBusy(false);
    }
  }, []);

  // 接住 UniversalDrop / 上一工具交出的 PDF —— 用户不需要重新选择
  useIncomingFile(loadDocument);

  /** Run a state-changing PDF op, then reload the result as the working doc. */
  const commit = useCallback(async (fn: () => Promise<Uint8Array>, name: string) => {
    if (!bytes) return;
    setBusy(true);
    setError(null);
    try {
      const out = await fn();
      const doc = await loadPdf(out);
      const info = pageInfo(doc);
      setBytes(out);
      setPages(info);
      setSelected(new Set());
      setRedactBoxes([]);
      setCheck(null);
      const urls: string[] = [];
      const limit = Math.min(info.length, 60);
      for (let i = 0; i < limit; i += 1) {
        try {
          urls.push(await renderThumb(out, i));
        } catch {
          urls.push("");
        }
      }
      setThumbs(urls);
      setFileName(name);
      toast.success(`Applied · ${info.length} page(s)`);
    } catch (e) {
      const msg = e instanceof Error ? e.message : "Operation failed";
      setError(msg);
      toast.error(msg);
    } finally {
      setBusy(false);
    }
  }, [bytes]);

  const toggleSelect = (i: number) => {
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(i)) next.delete(i);
      else next.add(i);
      return next;
    });
  };

  const movePage = async (i: number, dir: -1 | 1) => {
    if (!bytes) return;
    const order = pages.map((p) => p.index);
    const j = i + dir;
    if (j < 0 || j >= order.length) return;
    [order[i], order[j]] = [order[j], order[i]];
    await commit(() => applyPageOp(bytes, { type: "reorder", order }), fileName);
  };

  const applyRedaction = async () => {
    if (!bytes || !redactBoxes.length) return;
    setBusy(true);
    setError(null);
    setCheck(null);
    try {
      const pdfjs = await loadPdfjs();
      const doc = await pdfjs.getDocument({ data: bytes.slice().buffer as ArrayBuffer }).promise;
      const page = await doc.getPage(redactPage + 1);
      const scale = 2;
      const viewport = page.getViewport({ scale });
      const canvas = document.createElement("canvas");
      canvas.width = Math.max(1, Math.floor(viewport.width));
      canvas.height = Math.max(1, Math.floor(viewport.height));
      const ctx = canvas.getContext("2d");
      if (!ctx) throw new Error("Canvas unavailable");
      await page.render({ canvasContext: ctx, viewport }).promise;
      ctx.fillStyle = "#000000";
      for (const b of redactBoxes) {
        ctx.fillRect(b.x * canvas.width, b.y * canvas.height, b.w * canvas.width, b.h * canvas.height);
      }
      await doc.destroy?.();
      const jpeg = await new Promise<Uint8Array>((resolve, reject) => {
        canvas.toBlob(
          (blob) => (blob ? blob.arrayBuffer().then((ab) => resolve(new Uint8Array(ab))) : reject(new Error("JPEG export failed"))),
          "image/jpeg",
          0.92,
        );
      });
      const raster: RasterPage = {
        index: redactPage,
        jpegBytes: jpeg,
        width: viewport.width / scale,
        height: viewport.height / scale,
      };
      const redacted = await buildRedactedPdf(bytes, [raster]);
      const result = await verifyRedaction(redacted, [redactPage]);
      setCheck(result);
      if (!result.ok) {
        setError(`Redaction verification failed on page ${result.survivors.map((i) => i + 1).join(", ")}. Text was still extractable — do NOT use this file.`);
        toast.error("Redaction failed verification");
        return;
      }
      const doc2 = await loadPdf(redacted);
      setBytes(redacted);
      setPages(pageInfo(doc2));
      setThumbs(await Promise.all(pageInfo(doc2).map((p, i) => renderThumb(redacted, i))));
      setRedactBoxes([]);
      setFileName(fileName.replace(/\.pdf$/i, "") + "-redacted.pdf");
      toast.success("Redaction applied and verified — no text remains");
    } catch (e) {
      const msg = e instanceof Error ? e.message : "Redaction failed";
      setError(msg);
      toast.error(msg);
    } finally {
      setBusy(false);
    }
  };

  const loadForm = useCallback(async () => {
    if (!bytes) return;
    setBusy(true);
    setError(null);
    try {
      const list = await readFormFields(bytes);
      setFields(list);
      setFormValues(Object.fromEntries(list.map((f) => [f.name, f.value])));
      if (!list.length) toast.info("This PDF has no fillable form fields");
      else toast.success(`Found ${list.length} form field(s)`);
    } catch (e) {
      setError((e as Error)?.message || "Could not read form fields");
    } finally {
      setBusy(false);
    }
  }, [bytes]);

  const applyForm = async () => {
    if (!bytes || !fields?.length) return;
    setBusy(true);
    setError(null);
    try {
      const { bytes: out, skipped } = await fillForm(bytes, formValues, { flatten: flattenForm });
      const doc = await loadPdf(out);
      setBytes(out);
      setPages(pageInfo(doc));
      setFileName(fileName.replace(/\.pdf$/i, "") + "-filled.pdf");
      if (skipped.length) {
        toast.warning(`Applied with ${skipped.length} skipped field(s)`);
      } else {
        toast.success(flattenForm ? "Filled and flattened" : "Form values saved");
      }
      setFields(null);
      setFormValues({});
    } catch (e) {
      setError((e as Error)?.message || "Could not fill form");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-5">
      {/* Load zone */}
      <div className="rounded-xl border border-dashed bg-muted/20 p-4">
        <div className="flex flex-wrap items-center gap-3">
          <input
            ref={fileRef}
            type="file"
            accept="application/pdf,.pdf"
            className="hidden"
            onChange={(e) => void loadDocument(e.target.files?.[0])}
          />
          <Button onClick={() => fileRef.current?.click()} variant="outline" size="sm" disabled={busy}>
            {busy ? <Loader2 className="mr-1 h-4 w-4 animate-spin" /> : <Upload className="mr-1 h-4 w-4" />}
            {bytes ? "Replace PDF" : "Choose PDF"}
          </Button>
          <span className="text-sm text-muted-foreground">
            drop or choose · decoded locally · nothing uploaded
          </span>
          {bytes && (
            <Badge variant="secondary">{pages.length} page(s) · {fileName}</Badge>
          )}
        </div>
        <div
          onDragOver={(e) => e.preventDefault()}
          onDrop={(e) => {
            e.preventDefault();
            void loadDocument(e.dataTransfer.files?.[0]);
          }}
          className="mt-2 text-xs text-muted-foreground"
        >
          Drag a PDF onto this area to load it.
        </div>
      </div>

      {error && (
        <div className="flex gap-2 rounded-lg border border-red-300 bg-red-50 p-3 text-sm text-red-800 dark:bg-red-950/30 dark:text-red-200">
          <AlertTriangle className="h-4 w-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {!bytes ? (
        <div className="rounded-xl border p-8 text-center text-sm text-muted-foreground">
          Load a PDF to rearrange pages, merge files, add Bates numbers, stamp a signature or
          permanently redact text. Everything runs in your browser.
        </div>
      ) : (
        <>
          {/* Tool tabs */}
          <div className="flex flex-wrap gap-2">
            {TABS.map(({ id, label, icon: Icon }) => (
              <Button key={id} size="sm" variant={tab === id ? "default" : "outline"} onClick={() => setTab(id)}>
                <Icon className="mr-1 h-4 w-4" /> {label}
              </Button>
            ))}
          </div>

          {/* Page grid + page ops */}
          {tab === "pages" && (
            <div className="space-y-3">
              <div className="flex flex-wrap items-center gap-2">
                <Button size="sm" variant="outline" onClick={() => setSelected(new Set(pages.map((p) => p.index)))}>
                  Select all
                </Button>
                <Button size="sm" variant="outline" onClick={() => setSelected(new Set())}>
                  Clear
                </Button>
                <Button size="sm" variant="outline" disabled={!selected.size || busy}
                  onClick={() => void commit(() => applyPageOp(bytes, { type: "delete", indices: [...selected] }), fileName)}>
                  <Trash2 className="mr-1 h-4 w-4" /> Delete selected ({selected.size})
                </Button>
                <Button size="sm" variant="outline" disabled={!selected.size || busy}
                  onClick={() => void commit(() => applyPageOp(bytes, { type: "rotate", indices: [...selected], by: 90 }), fileName)}>
                  <RotateCw className="mr-1 h-4 w-4" /> Rotate 90°
                </Button>
                <Button size="sm" variant="outline" disabled={!selected.size || busy}
                  onClick={() => void commit(() => applyPageOp(bytes, { type: "extract", indices: [...selected].sort((a, b) => a - b) }), "extracted.pdf")}>
                  <Download className="mr-1 h-4 w-4" /> Extract selected
                </Button>
              </div>
              <div className="grid grid-cols-3 gap-3 sm:grid-cols-5 lg:grid-cols-8">
                {pages.map((p, i) => (
                  <div
                    key={`${p.index}-${i}`}
                    onClick={() => toggleSelect(i)}
                    className={`cursor-pointer rounded-lg border p-1.5 text-center transition ${
                      selected.has(i) ? "border-primary ring-2 ring-primary/30" : "border-muted hover:border-primary/50"
                    }`}
                  >
                    <div className="flex h-24 items-center justify-center overflow-hidden rounded bg-muted/40">
                      {thumbs[i] ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img src={thumbs[i]} alt={`Page ${i + 1}`} className="h-full w-auto object-contain" />
                      ) : (
                        <span className="text-xs text-muted-foreground">Page</span>
                      )}
                    </div>
                    <div className="mt-1 text-xs font-medium">{i + 1}</div>
                    <div className="mt-1 flex justify-center gap-1">
                      <button aria-label="Move up" className="rounded border px-1 text-xs" onClick={(e) => { e.stopPropagation(); void movePage(i, -1); }}><ArrowUp className="h-3 w-3" /></button>
                      <button aria-label="Move down" className="rounded border px-1 text-xs" onClick={(e) => { e.stopPropagation(); void movePage(i, 1); }}><ArrowDown className="h-3 w-3" /></button>
                    </div>
                  </div>
                ))}
              </div>
              <Button size="sm" disabled={busy} onClick={() => downloadPdf(bytes, fileName)}>
                <Download className="mr-1 h-4 w-4" /> Download current PDF
              </Button>
            </div>
          )}

          {/* Merge */}
          {tab === "merge" && (
            <div className="space-y-3 rounded-xl border p-4">
              <p className="text-sm text-muted-foreground">Add one or more PDFs. They will be appended after the currently loaded document, in the order listed.</p>
              <input
                type="file" accept="application/pdf,.pdf" multiple
                onChange={(e) => setMergeFiles(Array.from(e.target.files || []))}
                className="block w-full text-sm"
              />
              {mergeFiles.length > 0 && (
                <ul className="list-disc pl-5 text-sm">
                  {mergeFiles.map((f, i) => <li key={i}>{f.name} ({(f.size / 1024).toFixed(0)} KB)</li>)}
                </ul>
              )}
              <Button size="sm" disabled={!mergeFiles.length || busy}
                onClick={() => void commit(
                  async () => mergePdfs([
                    { bytes, name: fileName },
                    ...await Promise.all(mergeFiles.map(async (f) => ({ bytes: new Uint8Array(await f.arrayBuffer()), name: f.name }))),
                  ]),
                  "merged.pdf",
                )}>
                <FilePlus2 className="mr-1 h-4 w-4" /> Merge {mergeFiles.length} file(s)
              </Button>
            </div>
          )}

          {/* Bates */}
          {tab === "bates" && (
            <div className="space-y-3 rounded-xl border p-4">
              <p className="text-sm text-muted-foreground">Stamp a sequential reference number on every page — useful for legal document production.</p>
              <div className="flex flex-wrap items-end gap-3">
                <label className="text-xs text-muted-foreground">Prefix
                  <Input value={batesPrefix} onChange={(e) => setBatesPrefix(e.target.value)} placeholder="CASE-" className="mt-1 w-32" />
                </label>
                <label className="text-xs text-muted-foreground">Start
                  <Input type="number" value={batesStart} onChange={(e) => setBatesStart(Number(e.target.value))} className="mt-1 w-24" />
                </label>
                <label className="text-xs text-muted-foreground">Position
                  <select value={batesPos} onChange={(e) => setBatesPos(e.target.value as BatesPosition)} className="mt-1 block rounded border bg-background px-2 py-2 text-sm">
                    <option value="bottom-right">Bottom right</option>
                    <option value="bottom-left">Bottom left</option>
                    <option value="top-right">Top right</option>
                    <option value="top-left">Top left</option>
                  </select>
                </label>
                <Button size="sm" disabled={busy}
                  onClick={() => void commit(
                    () => addBates(bytes, { prefix: batesPrefix, start: batesStart, digits: 5, position: batesPos, fontSize: 10, margin: 28 }),
                    fileName.replace(/\.pdf$/i, "") + "-bates.pdf",
                  )}>
                  <Hash className="mr-1 h-4 w-4" /> Apply Bates numbering
                </Button>
              </div>
            </div>
          )}

          {/* Sign / stamp */}
          {tab === "sign" && (
            <div className="space-y-3 rounded-xl border p-4">
              <p className="text-sm text-muted-foreground">Place a PNG/JPG image (e.g. a drawn signature) on a page. This is a visual stamp, not a legally certified digital signature.</p>
              <input type="file" accept="image/png,image/jpeg" onChange={(e) => setStampFile(e.target.files?.[0] || null)} className="block w-full text-sm" />
              <label className="block text-xs text-muted-foreground">Page
                <select value={stampPage} onChange={(e) => setStampPage(Number(e.target.value))} className="mt-1 block rounded border bg-background px-2 py-2 text-sm">
                  {pages.map((p, i) => <option key={i} value={i}>Page {i + 1}</option>)}
                </select>
              </label>
              <Button size="sm" disabled={!stampFile || busy}
                onClick={() => void commit(async () => {
                  const p = pages[stampPage];
                  const img = await stampFile!.arrayBuffer();
                  return stampImage(bytes, {
                    pageIndex: stampPage,
                    imageBytes: img,
                    isPng: stampFile!.type === "image/png",
                    x: p.width - 180, y: 40, width: 150, height: 55,
                  });
                }, fileName.replace(/\.pdf$/i, "") + "-signed.pdf")}>
                <PenLine className="mr-1 h-4 w-4" /> Place stamp
              </Button>
            </div>
          )}

          {/* Form fill */}
          {tab === "form" && (
            <div className="space-y-3 rounded-xl border p-4">
              <p className="text-sm text-muted-foreground">
                Fill an interactive PDF form (AcroForm). Values are written into the document locally.
                Flattening turns the fields into permanent page content so they cannot be edited afterwards.
              </p>
              <div className="flex flex-wrap items-center gap-2">
                <Button size="sm" variant="outline" disabled={busy} onClick={() => void loadForm()}>
                  {busy ? <Loader2 className="mr-1 h-4 w-4 animate-spin" /> : <CheckSquare className="mr-1 h-4 w-4" />}
                  Detect form fields
                </Button>
                {fields && <Badge variant="secondary">{fields.length} field(s)</Badge>}
              </div>

              {fields && fields.length === 0 && (
                <p className="text-sm text-amber-700 dark:text-amber-300">
                  No AcroForm fields found. This PDF may be a flat scan or have fields baked into the page content —
                  there is nothing to fill programmatically.
                </p>
              )}

              {fields && fields.length > 0 && (
                <>
                  <div className="max-h-[420px] space-y-2 overflow-y-auto pr-1">
                    {fields.map((f) => (
                      <div key={f.name} className="rounded-lg border p-2">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="text-xs font-medium">{f.name}</span>
                          <Badge variant="outline">{f.kind}</Badge>
                          {f.readOnly && <Badge variant="outline">read-only</Badge>}
                        </div>
                        <div className="mt-1">
                          {f.kind === "text" || f.kind === "unknown" ? (
                            f.multiline ? (
                              <textarea
                                value={formValues[f.name] ?? ""}
                                onChange={(e) => setFormValues((v) => ({ ...v, [f.name]: e.target.value }))}
                                rows={2}
                                className="w-full rounded border bg-background px-2 py-1 text-sm"
                              />
                            ) : (
                              <Input
                                value={formValues[f.name] ?? ""}
                                onChange={(e) => setFormValues((v) => ({ ...v, [f.name]: e.target.value }))}
                                className="w-full"
                              />
                            )
                          ) : f.kind === "checkbox" ? (
                            <label className="flex items-center gap-2 text-sm">
                              <input
                                type="checkbox"
                                checked={formValues[f.name] === "true"}
                                onChange={(e) => setFormValues((v) => ({ ...v, [f.name]: e.target.checked ? "true" : "false" }))}
                              />
                              Checked
                            </label>
                          ) : (
                            <select
                              value={formValues[f.name] ?? ""}
                              onChange={(e) => setFormValues((v) => ({ ...v, [f.name]: e.target.value }))}
                              className="w-full rounded border bg-background px-2 py-1 text-sm"
                            >
                              <option value="">— none —</option>
                              {(f.options || []).map((o) => <option key={o} value={o}>{o}</option>)}
                            </select>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                  <label className="flex items-center gap-2 text-sm">
                    <input type="checkbox" checked={flattenForm} onChange={(e) => setFlattenForm(e.target.checked)} />
                    Flatten after filling (values become permanent, fields no longer editable)
                  </label>
                  <Button size="sm" disabled={busy} onClick={() => void applyForm()}>
                    <CheckSquare className="mr-1 h-4 w-4" /> Apply to PDF
                  </Button>
                </>
              )}
            </div>
          )}

          {/* Redact */}
          {tab === "redact" && (
            <div className="space-y-3 rounded-xl border p-4">
              <div className="flex gap-2 rounded-lg border border-amber-300 bg-amber-50 p-3 text-xs text-amber-900 dark:bg-amber-950/30 dark:text-amber-200">
                <AlertTriangle className="h-4 w-4 shrink-0" />
                <span>
                  Drag on the page to mark areas to redact. Unlike drawing a black box, this
                  <b> removes the text objects</b> by flattening the page to an image, then re-extracts
                  the text to verify nothing survived. Redacted pages lose selectable text and get larger.
                </span>
              </div>
              <label className="block text-xs text-muted-foreground">Page to redact
                <select value={redactPage} onChange={(e) => { setRedactPage(Number(e.target.value)); setRedactBoxes([]); }} className="mt-1 block rounded border bg-background px-2 py-2 text-sm">
                  {pages.map((p, i) => <option key={i} value={i}>Page {i + 1}</option>)}
                </select>
              </label>
              <RedactCanvas
                source={thumbs[redactPage]}
                bytes={bytes}
                pageIndex={redactPage}
                boxes={redactBoxes}
                onChange={setRedactBoxes}
              />
              <div className="flex flex-wrap items-center gap-2">
                <Button size="sm" variant="outline" onClick={() => setRedactBoxes([])} disabled={!redactBoxes.length}>
                  <X className="mr-1 h-4 w-4" /> Clear boxes ({redactBoxes.length})
                </Button>
                <Button size="sm" disabled={!redactBoxes.length || busy} onClick={() => void applyRedaction()}>
                  <ShieldCheck className="mr-1 h-4 w-4" /> Redact &amp; verify
                </Button>
              </div>
              {check && (
                <div className={`flex gap-2 rounded-lg border p-3 text-sm ${check.ok ? "border-green-300 bg-green-50 text-green-800 dark:bg-green-950/30 dark:text-green-200" : "border-red-300 bg-red-50 text-red-800"}`}>
                  {check.ok ? <Check className="h-4 w-4 shrink-0" /> : <AlertTriangle className="h-4 w-4 shrink-0" />}
                  <span>
                    {check.ok
                      ? "Verification passed: no extractable text remains on the redacted page."
                      : `Verification FAILED on page(s) ${check.survivors.map((i) => i + 1).join(", ")} — do not share this file.`}
                  </span>
                </div>
              )}
            </div>
          )}

          <div className="rounded-lg border border-blue-200 bg-blue-50 p-3 text-xs text-blue-900 dark:bg-blue-950/30 dark:text-blue-200">
            <b>Honest limits:</b> password-protected PDFs are rejected with a clear message; scanned pages have no text layer to redact;
            this is a visual signature, not a certified digital signature; browser memory limits very large files.
            All work happens in this tab — no upload, no account.
          </div>
        </>
      )}
    </div>
  );
}
