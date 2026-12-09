"use client";

/**
 * File Toolbox — P0-6.
 * Inspect / ZIP pack & browse / duplicate finder / batch rename / hex viewer /
 * AES-GCM encrypt-decrypt. Everything is local; no file is ever uploaded.
 *
 * Browsers cannot rename files in place, so "batch rename" produces renamed
 * copies (or a ZIP with the new names). This is stated in the UI.
 */

import { useCallback, useMemo, useRef, useState } from "react";
import { useIncomingFile } from "@/lib/file-store/use-incoming-file";
import {
  Upload, Download, FolderOpen, Trash2, FileArchive, Copy, Fingerprint,
  Type, Binary, Lock, Unlock, Loader2, AlertTriangle, Info, Package,
} from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import {
  createZip, readZip, detectFileType, sha256File, groupDuplicates,
  batchRename, hexDump, encryptFile, decryptFile, downloadBlob, toHex,
  type ZipEntry, type DetectedType, type DuplicateGroup,
} from "@/lib/file-toolbox";

type Tab = "inspect" | "zip" | "duplicates" | "rename" | "hex" | "crypt";

const TABS: { id: Tab; label: string; icon: typeof Type }[] = [
  { id: "inspect", label: "Inspect", icon: Type },
  { id: "zip", label: "ZIP", icon: FileArchive },
  { id: "duplicates", label: "Duplicates", icon: Copy },
  { id: "rename", label: "Rename", icon: Fingerprint },
  { id: "hex", label: "Hex view", icon: Binary },
  { id: "crypt", label: "Encrypt", icon: Lock },
];

interface Entry {
  file: File;
  type?: DetectedType;
}

function fmtBytes(n: number): string {
  if (n < 1024) return `${n} B`;
  if (n < 1048576) return `${(n / 1024).toFixed(1)} KB`;
  if (n < 1073741824) return `${(n / 1048576).toFixed(1)} MB`;
  return `${(n / 1073741824).toFixed(2)} GB`;
}

export default function FileToolboxTool() {
  const [files, setFiles] = useState<Entry[]>([]);
  const [tab, setTab] = useState<Tab>("inspect");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [dupes, setDupes] = useState<DuplicateGroup[] | null>(null);
  const [zipEntries, setZipEntries] = useState<ZipEntry[] | null>(null);
  const [pattern, setPattern] = useState("{name}-{n}");
  const [start, setStart] = useState(1);
  const [pad, setPad] = useState(2);
  const [lower, setLower] = useState(false);
  const [hexTarget, setHexTarget] = useState<number>(0);
  const [hexRows, setHexRows] = useState<ReturnType<typeof hexDump>>([]);
  const [hexOffset, setHexOffset] = useState(0);
  const [hexTotal, setHexTotal] = useState(0);
  const [password, setPassword] = useState("");
  const fileRef = useRef<HTMLInputElement>(null);
  const dirRef = useRef<HTMLInputElement>(null);
  const zipRef = useRef<HTMLInputElement>(null);
  const cryptRef = useRef<HTMLInputElement>(null);

  const addFiles = useCallback(async (list: FileList | null) => {
    if (!list || !list.length) return;
    setBusy(true);
    setError(null);
    try {
      const added: Entry[] = [];
      for (const file of Array.from(list)) {
        added.push({ file, type: await detectFileType(file) });
      }
      setFiles((prev) => [...prev, ...added]);
      toast.success(`Added ${added.length} file(s)`);
    } finally {
      setBusy(false);
    }
  }, []);

  // addFiles 接受 FileList，包装成 DataTransfer 以复用同一路径
  const incomingLoader = useCallback((file: File) => {
    const dt = new DataTransfer();
    dt.items.add(file);
    return addFiles(dt.files);
  }, [addFiles]);
  // 接住拖放/上一工具交出的文件
  useIncomingFile(incomingLoader);

  const totalSize = useMemo(() => files.reduce((n, f) => n + f.file.size, 0), [files]);

  const packZip = async () => {
    if (!files.length) return;
    setBusy(true);
    setError(null);
    try {
      const entries = await Promise.all(
        files.map(async (f) => ({
          path: (f.file as File & { webkitRelativePath?: string }).webkitRelativePath || f.file.name,
          data: new Uint8Array(await f.file.arrayBuffer()),
        })),
      );
      const zip = await createZip(entries);
      downloadBlob(new Blob([zip as BlobPart], { type: "application/zip" }), "craftisle-files.zip");
      toast.success(`Created ZIP · ${fmtBytes(zip.length)}`);
    } catch (e) {
      setError((e as Error)?.message || "Could not create ZIP");
    } finally {
      setBusy(false);
    }
  };

  const openZip = async (file?: File) => {
    if (!file) return;
    setBusy(true);
    setError(null);
    setZipEntries(null);
    try {
      const entries = await readZip(new Uint8Array(await file.arrayBuffer()));
      setZipEntries(entries);
      toast.success(`Read ${entries.length} entries`);
    } catch (e) {
      setError((e as Error)?.message || "Could not read ZIP");
    } finally {
      setBusy(false);
    }
  };

  const findDuplicates = async () => {
    if (!files.length) return;
    setBusy(true);
    setError(null);
    setDupes(null);
    try {
      const hashed = await Promise.all(files.map(async (f) => ({ file: f.file, hash: await sha256File(f.file) })));
      setDupes(groupDuplicates(hashed));
      toast.success("Hashed every file locally");
    } catch (e) {
      setError((e as Error)?.message || "Hashing failed");
    } finally {
      setBusy(false);
    }
  };

  const loadHex = async (index: number, from = 0) => {
    const target = files[index];
    if (!target) return;
    setBusy(true);
    setError(null);
    try {
      const bytes = new Uint8Array(await target.file.slice(0, Math.min(target.file.size, 1024 * 1024)).arrayBuffer());
      setHexTotal(bytes.length);
      setHexOffset(from);
      setHexRows(hexDump(bytes, from, 32));
      setHexTarget(index);
    } catch (e) {
      setError((e as Error)?.message || "Could not read file");
    } finally {
      setBusy(false);
    }
  };

  const doEncrypt = async (file?: File, mode: "enc" | "dec" = "enc") => {
    if (!file || !password) {
      if (!password) setError("Enter a password first.");
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const bytes = new Uint8Array(await file.arrayBuffer());
      const out = mode === "enc" ? await encryptFile(bytes, password) : await decryptFile(bytes, password);
      const suffix = mode === "enc" ? ".ctf" : "";
      const name = mode === "enc"
        ? `${file.name}${suffix}`
        : file.name.replace(/\.ctf$/i, "") || "decrypted.bin";
      downloadBlob(new Blob([out as BlobPart], { type: "application/octet-stream" }), name);
      toast.success(mode === "enc" ? `Encrypted · ${fmtBytes(out.length)}` : `Decrypted · ${fmtBytes(out.length)}`);
    } catch (e) {
      setError((e as Error)?.message || "Operation failed");
    } finally {
      setBusy(false);
    }
  };

  const renamed = useMemo(
    () => (files.length ? batchRename(files.map((f) => f.file.name), { pattern, start, pad, lower }) : []),
    [files, pattern, start, pad, lower],
  );

  return (
    <div className="space-y-5">
      {/* Load */}
      <div className="rounded-xl border border-dashed bg-muted/20 p-4">
        <div className="flex flex-wrap items-center gap-2">
          <input ref={fileRef} type="file" multiple className="hidden" onChange={(e) => void addFiles(e.target.files)} />
          <input
            ref={dirRef}
            type="file"
            multiple
            className="hidden"
            // eslint-disable-next-line @typescript-eslint/no-explicit-any
            {...({ webkitdirectory: "", directory: "" } as any)}
            onChange={(e) => void addFiles(e.target.files)}
          />
          <Button variant="outline" size="sm" disabled={busy} onClick={() => fileRef.current?.click()}>
            <Upload className="mr-1 h-4 w-4" /> Choose files
          </Button>
          <Button variant="outline" size="sm" disabled={busy} onClick={() => dirRef.current?.click()}>
            <FolderOpen className="mr-1 h-4 w-4" /> Choose folder
          </Button>
          {files.length > 0 && (
            <>
              <Badge variant="secondary">{files.length} file(s) · {fmtBytes(totalSize)}</Badge>
              <Button variant="ghost" size="sm" onClick={() => { setFiles([]); setDupes(null); setZipEntries(null); setHexRows([]); }}>
                <Trash2 className="mr-1 h-4 w-4" /> Clear
              </Button>
            </>
          )}
        </div>
        <div
          onDragOver={(e) => e.preventDefault()}
          onDrop={(e) => { e.preventDefault(); void addFiles(e.dataTransfer.files); }}
          className="mt-2 text-xs text-muted-foreground"
        >
          Drag files or a folder here · type is sniffed from magic bytes · nothing is uploaded
        </div>
      </div>

      {error && (
        <div className="flex gap-2 rounded-lg border border-red-300 bg-red-50 p-3 text-sm text-red-800 dark:bg-red-950/30 dark:text-red-200">
          <AlertTriangle className="h-4 w-4 shrink-0" /><span>{error}</span>
        </div>
      )}

      <div className="flex flex-wrap gap-2">
        {TABS.map(({ id, label, icon: Icon }) => (
          <Button key={id} size="sm" variant={tab === id ? "default" : "outline"} onClick={() => setTab(id)}>
            <Icon className="mr-1 h-4 w-4" /> {label}
          </Button>
        ))}
      </div>

      {/* Inspect */}
      {tab === "inspect" && (
        <div className="space-y-3">
          {!files.length ? (
            <p className="rounded-xl border p-8 text-center text-sm text-muted-foreground">
              Add files to see their real type, size and container. Detection uses magic bytes first,
              so a renamed .jpg that is really a PDF is reported as PDF.
            </p>
          ) : (
            <div className="overflow-x-auto rounded-lg border">
              <table className="w-full text-sm">
                <thead className="bg-muted/40 text-left text-xs uppercase text-muted-foreground">
                  <tr>
                    <th className="p-2">Name</th><th className="p-2">Detected type</th>
                    <th className="p-2">Size</th><th className="p-2">Confidence</th>
                  </tr>
                </thead>
                <tbody>
                  {files.map((f, i) => (
                    <tr key={i} className="border-t">
                      <td className="max-w-[280px] truncate p-2" title={f.file.name}>{f.file.name}</td>
                      <td className="p-2">{f.type?.label || "—"}</td>
                      <td className="p-2 whitespace-nowrap">{fmtBytes(f.file.size)}</td>
                      <td className="p-2">
                        <Badge variant={f.type?.confident ? "secondary" : "outline"}>
                          {f.type?.confident ? "magic bytes" : "extension/MIME"}
                        </Badge>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
          {files.length > 0 && (
            <Button size="sm" disabled={busy} onClick={() => void packZip()}>
              <Package className="mr-1 h-4 w-4" /> Pack all into ZIP
            </Button>
          )}
        </div>
      )}

      {/* ZIP */}
      {tab === "zip" && (
        <div className="space-y-3 rounded-xl border p-4">
          <div className="flex flex-wrap items-center gap-2">
            <Button size="sm" disabled={busy || !files.length} onClick={() => void packZip()}>
              <Package className="mr-1 h-4 w-4" /> Create ZIP from {files.length} file(s)
            </Button>
            <input ref={zipRef} type="file" accept=".zip,application/zip" className="hidden" onChange={(e) => void openZip(e.target.files?.[0])} />
            <Button size="sm" variant="outline" disabled={busy} onClick={() => zipRef.current?.click()}>
              <FileArchive className="mr-1 h-4 w-4" /> Open a ZIP
            </Button>
          </div>
          <p className="text-xs text-muted-foreground">
            Uses native deflate compression. No ZIP64 (4 GB / 65535 entries) and no ZIP password decryption.
          </p>
          {zipEntries && (
            <div className="overflow-x-auto rounded-lg border">
              <table className="w-full text-sm">
                <thead className="bg-muted/40 text-left text-xs uppercase text-muted-foreground">
                  <tr><th className="p-2">Path</th><th className="p-2">Size</th><th className="p-2">Compressed</th><th className="p-2"></th></tr>
                </thead>
                <tbody>
                  {zipEntries.map((e, i) => (
                    <tr key={i} className="border-t">
                      <td className="max-w-[340px] truncate p-2" title={e.path}>{e.path}</td>
                      <td className="p-2 whitespace-nowrap">{fmtBytes(e.size)}</td>
                      <td className="p-2 whitespace-nowrap">{fmtBytes(e.compressedSize)}</td>
                      <td className="p-2">
                        {e.problem ? (
                          <span className="text-xs text-amber-600">{e.problem}</span>
                        ) : e.data && !e.path.endsWith("/") ? (
                          <Button size="sm" variant="ghost"
                            onClick={() => downloadBlob(new Blob([e.data as BlobPart]), e.path.split("/").pop() || "file")}>
                            <Download className="h-4 w-4" />
                          </Button>
                        ) : (
                          <Badge variant="outline">folder</Badge>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* Duplicates */}
      {tab === "duplicates" && (
        <div className="space-y-3 rounded-xl border p-4">
          <div className="flex flex-wrap items-center gap-2">
            <Button size="sm" disabled={busy || files.length < 2} onClick={() => void findDuplicates()}>
              {busy ? <Loader2 className="mr-1 h-4 w-4 animate-spin" /> : <Copy className="mr-1 h-4 w-4" />}
              Find duplicates by content
            </Button>
            <span className="text-xs text-muted-foreground">SHA-256 of every file, computed locally.</span>
          </div>
          {dupes && (dupes.length === 0 ? (
            <p className="text-sm text-green-700 dark:text-green-300">No duplicate content found.</p>
          ) : (
            <div className="space-y-3">
              {dupes.map((g, i) => (
                <div key={i} className="rounded-lg border p-3">
                  <div className="flex flex-wrap items-center gap-2 text-xs">
                    <Badge variant="secondary">{g.files.length} identical</Badge>
                    <span className="text-muted-foreground">each {fmtBytes(g.size)}</span>
                    <span className="font-medium text-amber-600">could reclaim {fmtBytes(g.wasted)}</span>
                  </div>
                  <ul className="mt-2 list-disc pl-5 text-sm">
                    {g.files.map((f, j) => <li key={j}>{f.name}</li>)}
                  </ul>
                  <p className="mt-1 truncate text-[10px] text-muted-foreground">sha256: {g.hash}</p>
                </div>
              ))}
            </div>
          ))}
        </div>
      )}

      {/* Rename */}
      {tab === "rename" && (
        <div className="space-y-3 rounded-xl border p-4">
          <p className="text-sm text-muted-foreground">
            Browsers cannot rename files on disk. This generates renamed copies — download them
            individually or pack them into a ZIP with the new names.
          </p>
          <div className="flex flex-wrap items-end gap-3">
            <label className="text-xs text-muted-foreground">Pattern
              <Input value={pattern} onChange={(e) => setPattern(e.target.value)} placeholder="{name}-{n}" className="mt-1 w-48" />
            </label>
            <label className="text-xs text-muted-foreground">Start
              <Input type="number" value={start} onChange={(e) => setStart(Number(e.target.value))} className="mt-1 w-20" />
            </label>
            <label className="text-xs text-muted-foreground">Pad
              <Input type="number" min={1} max={6} value={pad} onChange={(e) => setPad(Number(e.target.value))} className="mt-1 w-20" />
            </label>
            <label className="flex items-center gap-2 text-xs text-muted-foreground">
              <input type="checkbox" checked={lower} onChange={(e) => setLower(e.target.checked)} /> lowercase
            </label>
          </div>
          <p className="text-xs text-muted-foreground">Tokens: {"{name} {n} {ext} {date}"}</p>
          {renamed.length > 0 && (
            <>
              <div className="overflow-x-auto rounded-lg border">
                <table className="w-full text-sm">
                  <thead className="bg-muted/40 text-left text-xs uppercase text-muted-foreground">
                    <tr><th className="p-2">Original</th><th className="p-2">New name</th></tr>
                  </thead>
                  <tbody>
                    {files.map((f, i) => (
                      <tr key={i} className="border-t">
                        <td className="max-w-[260px] truncate p-2">{f.file.name}</td>
                        <td className="max-w-[260px] truncate p-2 font-medium">{renamed[i]}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <Button size="sm" variant="outline" disabled={busy} onClick={() => void (async () => {
                setBusy(true);
                try {
                  const entries = await Promise.all(files.map(async (f, i) => ({
                    path: renamed[i],
                    data: new Uint8Array(await f.file.arrayBuffer()),
                  })));
                  downloadBlob(new Blob([await createZip(entries) as BlobPart], { type: "application/zip" }), "renamed.zip");
                  toast.success("ZIP with renamed copies created");
                } catch (e) {
                  setError((e as Error)?.message || "Failed");
                } finally { setBusy(false); }
              })()}>
                <Download className="mr-1 h-4 w-4" /> Download renamed copies (ZIP)
              </Button>
            </>
          )}
        </div>
      )}

      {/* Hex */}
      {tab === "hex" && (
        <div className="space-y-3 rounded-xl border p-4">
          {!files.length ? (
            <p className="text-sm text-muted-foreground">Add a file to inspect its bytes.</p>
          ) : (
            <>
              <div className="flex flex-wrap items-center gap-2">
                {files.map((f, i) => (
                  <Button key={i} size="sm" variant={hexTarget === i && hexRows.length ? "default" : "outline"}
                    onClick={() => void loadHex(i, 0)} className="max-w-[200px] truncate">
                    {f.file.name}
                  </Button>
                ))}
              </div>
              {hexRows.length > 0 && (
                <>
                  <div className="overflow-x-auto rounded-lg border bg-muted/20 p-3 font-mono text-xs leading-5">
                    {hexRows.map((r) => (
                      <div key={r.offset} className="whitespace-pre">
                        <span className="text-muted-foreground">{r.offset}</span>  {r.hex}  <span className="text-primary">{r.ascii}</span>
                      </div>
                    ))}
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <Button size="sm" variant="outline" disabled={busy || hexOffset === 0}
                      onClick={() => void loadHex(hexTarget, Math.max(0, hexOffset - 512))}>← Prev</Button>
                    <Button size="sm" variant="outline" disabled={busy || hexOffset + 512 >= hexTotal}
                      onClick={() => void loadHex(hexTarget, hexOffset + 512)}>Next →</Button>
                    <span className="text-xs text-muted-foreground">
                      bytes {hexOffset}–{Math.min(hexOffset + 512, hexTotal)} of {hexTotal}
                      {files[hexTarget]?.file.size > 1048576 ? " (first 1 MB)" : ""}
                    </span>
                  </div>
                </>
              )}
            </>
          )}
        </div>
      )}

      {/* Encrypt */}
      {tab === "crypt" && (
        <div className="space-y-3 rounded-xl border p-4">
          <p className="text-sm text-muted-foreground">
            AES-256-GCM with PBKDF2-SHA256 (210,000 iterations). The output uses this toolbox&apos;s own
            <code className="mx-1 rounded bg-muted px-1">.ctf</code> container — it is not a password-protected ZIP.
          </p>
          <div className="flex flex-wrap items-end gap-3">
            <label className="text-xs text-muted-foreground">Password
              <Input type="password" value={password} onChange={(e) => setPassword(e.target.value)} className="mt-1 w-56" />
            </label>
            <input ref={cryptRef} type="file" className="hidden" onChange={(e) => void doEncrypt(e.target.files?.[0], "enc")} />
            <Button size="sm" disabled={busy} onClick={() => cryptRef.current?.click()}>
              <Lock className="mr-1 h-4 w-4" /> Encrypt a file
            </Button>
            <input id="crypt-dec" type="file" accept=".ctf" className="hidden"
              onChange={(e) => void doEncrypt(e.target.files?.[0], "dec")} />
            <Button size="sm" variant="outline" disabled={busy} onClick={() => document.getElementById("crypt-dec")?.click()}>
              <Unlock className="mr-1 h-4 w-4" /> Decrypt a .ctf
            </Button>
          </div>
          <p className="text-xs text-amber-600">There is no password recovery. If you lose the password, the file is gone.</p>
        </div>
      )}

      <div className="flex gap-2 rounded-lg border border-blue-200 bg-blue-50 p-3 text-xs text-blue-900 dark:bg-blue-950/30 dark:text-blue-200">
        <Info className="h-4 w-4 shrink-0" />
        <span>
          <b>Honest limits:</b> files are read into browser memory, so very large folders can hit memory limits.
          Batch rename creates copies, not in-place renames. ZIP has no ZIP64 and no password decryption.
          Nothing is uploaded; there is no server.
        </span>
      </div>
    </div>
  );
}
