"use client";

/**
 * Dev Playground — IP/CIDR calculator, sandboxed HTML/CSS/JS preview,
 * mock data generator and image format converter. Covers P2-2/4/6/8.
 * The code preview runs in a sandboxed iframe (allow-scripts only, no same-origin).
 */

import { useMemo, useState } from "react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Textarea } from "@/components/ui/textarea";
import { Input } from "@/components/ui/input";
import { Download, Play, RefreshCw, Wifi, Code2, Database, Image as ImageIcon } from "lucide-react";
import { toast } from "sonner";

type Tab = "ip" | "playground" | "mock" | "imgconvert";
const TABS: Tab[] = ["ip", "playground", "mock", "imgconvert"];

function parseIp(ip: string): number[] | null {
  const parts = ip.trim().split(".").map(Number);
  if (parts.length !== 4 || parts.some((p) => !Number.isInteger(p) || p < 0 || p > 255)) return null;
  return parts;
}
const ipToNum = (p: number[]) => ((p[0] << 24) | (p[1] << 16) | (p[2] << 8) | p[3]) >>> 0;
const numToIp = (n: number) => [(n >>> 24) & 255, (n >>> 16) & 255, (n >>> 8) & 255, n & 255].join(".");

function cidrInfo(ip: string, prefix: number) {
  const parts = parseIp(ip);
  if (!parts || prefix < 0 || prefix > 32) return null;
  const ipNum = ipToNum(parts);
  const mask = prefix === 0 ? 0 : (0xffffffff << (32 - prefix)) >>> 0;
  const network = (ipNum & mask) >>> 0;
  const hosts = prefix >= 31 ? (prefix === 31 ? 2 : 1) : Math.pow(2, 32 - prefix) - 2;
  const first = prefix >= 31 ? network : (network + 1) >>> 0;
  const last = prefix >= 31 ? (network + 1) >>> 0 : ((network | (~mask >>> 0)) - 1) >>> 0;
  return {
    network: numToIp(network),
    mask: numToIp(mask),
    first: numToIp(first),
    last: numToIp(last),
    hosts,
    broadcast: numToIp((network | (~mask >>> 0)) >>> 0),
  };
}

const MOCK_FIELDS = ["name", "email", "company", "city", "date", "number", "paragraph", "boolean", "uuid", "url"] as const;
type MockField = typeof MOCK_FIELDS[number];

function mockValue(field: MockField, i: number): string | number | boolean {
  const names = ["Alice", "Bob", "Carol", "Dave", "Erin", "Frank", "Grace", "Heidi"];
  const cities = ["London", "Berlin", "Toronto", "Sydney", "Osaka", "Lisbon", "Austin", "Rotterdam"];
  const words = ["lorem", "ipsum", "dolor", "sit", "amet", "consectetur", "adipiscing", "elit"];
  switch (field) {
    case "name": return names[i % names.length];
    case "email": return `${names[i % names.length].toLowerCase()}@example.com`;
    case "company": return `${names[i % names.length]} Labs`;
    case "city": return cities[i % cities.length];
    case "date": return new Date(Date.now() + i * 86400000).toISOString().slice(0, 10);
    case "number": return Math.floor(Math.random() * 1000);
    case "paragraph": return Array.from({ length: 8 }, (_, j) => words[(i + j) % words.length]).join(" ");
    case "boolean": return i % 2 === 0;
    case "uuid": return "xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx".replace(/[xy]/g, (c) => {
      const r = Math.random() * 16 | 0;
      return (c === "x" ? r : (r & 0x3) | 0x8).toString(16);
    });
    case "url": return `https://example.com/${names[i % names.length].toLowerCase()}`;
  }
}

const DEFAULT_HTML = `<!DOCTYPE html>
<html>
<head>
<style>
  body { font-family: system-ui; padding: 24px; color: #18181b; }
  h1 { color: #3b82f6; }
</style>
</head>
<body>
  <h1>Hello from the sandbox</h1>
  <p>Edit this code and press Run.</p>
  <button onclick="document.querySelector('p').textContent = 'Clicked!'">Click me</button>
</body>
</html>`;

export default function DevPlaygroundTool() {
  const [tab, setTab] = useState<Tab>("ip");
  const [ip, setIp] = useState("192.168.1.10");
  const [prefix, setPrefix] = useState(24);
  const [code, setCode] = useState(DEFAULT_HTML);
  const [runCode, setRunCode] = useState(DEFAULT_HTML);
  const [mockFields, setMockFields] = useState<MockField[]>(["name", "email", "city"]);
  const [mockRows, setMockRows] = useState(10);
  const [mockFormat, setMockFormat] = useState<"json" | "csv" | "sql">("json");
  const [imgFormat, setImgFormat] = useState<"image/png" | "image/jpeg" | "image/webp">("image/png");
  const [imgFile, setImgFile] = useState<File | null>(null);
  const info = useMemo(() => cidrInfo(ip, prefix), [ip, prefix]);

  const mockData = useMemo(() => {
    const rows = Array.from({ length: Math.min(100, Math.max(1, mockRows)) }, (_, i) =>
      Object.fromEntries(mockFields.map((f) => [f, mockValue(f, i)])));
    if (mockFormat === "json") return JSON.stringify(rows, null, 2);
    if (mockFormat === "csv") {
      const head = mockFields.join(",");
      return [head, ...rows.map((r) => mockFields.map((f) => `"${String(r[f]).replace(/"/g, '""')}"`).join(","))].join("\n");
    }
    const cols = mockFields.map((f) => `"${f}"`).join(", ");
    const vals = rows.map((r) => `  (${mockFields.map((f) => `'${String(r[f]).replace(/'/g, "''")}'`).join(", ")})`).join(",\n");
    return `INSERT INTO "mock_data" (${cols}) VALUES\n${vals};`;
  }, [mockFields, mockRows, mockFormat]);

  const copy = async (v: string) => { try { await navigator.clipboard.writeText(v); } catch { /* blocked */ } };
  const download = (content: string | BlobPart, name: string, type: string) => {
    const url = URL.createObjectURL(new Blob([content as BlobPart], { type }));
    const a = document.createElement("a");
    a.href = url; a.download = name; a.click();
    URL.revokeObjectURL(url);
  };

  const convertImage = async () => {
    if (!imgFile) return;
    try {
      const img = new Image();
      img.src = URL.createObjectURL(imgFile);
      await img.decode();
      const canvas = document.createElement("canvas");
      canvas.width = img.naturalWidth;
      canvas.height = img.naturalHeight;
      const ctx = canvas.getContext("2d");
      if (!ctx) throw new Error("Canvas unavailable");
      ctx.drawImage(img, 0, 0);
      const blob = await new Promise<Blob>((resolve, reject) =>
        canvas.toBlob((b) => b ? resolve(b) : reject(new Error("Encode failed")), imgFormat, 0.85));
      download(new Uint8Array(await blob.arrayBuffer()),
        imgFile.name.replace(/\.[^.]+$/, "") + (imgFormat === "image/png" ? ".png" : imgFormat === "image/jpeg" ? ".jpg" : ".webp"),
        imgFormat);
      toast.success("Image converted");
    } catch (e) {
      toast.error((e as Error)?.message || "Conversion failed");
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap gap-2">
        {TABS.map((t) => (
          <Button key={t} size="sm" variant={tab === t ? "default" : "outline"} onClick={() => setTab(t)}>{t}</Button>
        ))}
      </div>

      {tab === "ip" && (
        <div className="space-y-4 rounded-xl border p-4">
          <div className="flex flex-wrap items-end gap-3">
            <label className="text-xs text-muted-foreground">IP address
              <Input value={ip} onChange={(e) => setIp(e.target.value)} placeholder="192.168.1.10" className="mt-1 w-40 font-mono" />
            </label>
            <label className="text-xs text-muted-foreground">CIDR prefix
              <Input type="number" min={0} max={32} value={prefix} onChange={(e) => setPrefix(Number(e.target.value))} className="mt-1 w-24" />
            </label>
            <Badge variant="outline">/{prefix}</Badge>
          </div>
          {info ? (
            <div className="grid gap-2 sm:grid-cols-2">
              {[
                ["Network", info.network], ["Subnet mask", info.mask],
                ["First usable", info.first], ["Last usable", info.last],
                ["Broadcast", info.broadcast], ["Usable hosts", String(info.hosts)],
              ].map(([label, value]) => (
                <div key={label} className="rounded-lg bg-muted/40 p-3">
                  <div className="text-xs text-muted-foreground">{label}</div>
                  <div className="mt-1 font-mono text-sm font-semibold">{value}</div>
                </div>
              ))}
            </div>
          ) : (
            <p className="text-sm text-red-600">Enter a valid IPv4 address and prefix (0–32).</p>
          )}
          <div className="flex flex-wrap gap-2">
            {[8, 16, 24, 28, 30].map((p) => <Button key={p} size="sm" variant="outline" onClick={() => setPrefix(p)}>/{p}</Button>)}
          </div>
        </div>
      )}

      {tab === "playground" && (
        <div className="space-y-3 rounded-xl border p-4">
          <div className="flex flex-wrap items-center gap-2">
            <Button size="sm" onClick={() => setRunCode(code)}><Play className="mr-1 h-4 w-4" /> Run</Button>
            <Button size="sm" variant="outline" onClick={() => setCode(DEFAULT_HTML)}><RefreshCw className="mr-1 h-4 w-4" /> Reset</Button>
            <Badge variant="outline">sandboxed iframe · no same-origin access</Badge>
          </div>
          <div className="grid gap-3 lg:grid-cols-2">
            <Textarea value={code} onChange={(e) => setCode(e.target.value)} rows={20} className="font-mono text-xs" />
            <iframe
              srcDoc={runCode}
              sandbox="allow-scripts"
              title="Code preview"
              className="h-[420px] w-full rounded-lg border bg-white"
            />
          </div>
          <p className="text-xs text-muted-foreground">
            The preview runs with <code>sandbox="allow-scripts"</code> — scripts work, but the page has no access to
            this site, cookies or parent frame. It still runs untrusted code in your browser: only paste code you trust.
          </p>
        </div>
      )}

      {tab === "mock" && (
        <div className="space-y-3 rounded-xl border p-4">
          <div className="flex flex-wrap items-end gap-3">
            <label className="text-xs text-muted-foreground">Rows
              <Input type="number" min={1} max={100} value={mockRows} onChange={(e) => setMockRows(Number(e.target.value))} className="mt-1 w-24" />
            </label>
            <label className="text-xs text-muted-foreground">Format
              <select value={mockFormat} onChange={(e) => setMockFormat(e.target.value as "json" | "csv" | "sql")} className="mt-1 block rounded border bg-background px-2 py-2 text-sm">
                <option value="json">JSON</option><option value="csv">CSV</option><option value="sql">SQL INSERT</option>
              </select>
            </label>
            <div className="flex flex-wrap gap-2">
              {MOCK_FIELDS.map((f) => (
                <label key={f} className="flex items-center gap-1 text-xs">
                  <input type="checkbox" checked={mockFields.includes(f)}
                    onChange={(e) => setMockFields((v) => e.target.checked ? [...v, f] : v.filter((x) => x !== f))} />
                  {f}
                </label>
              ))}
            </div>
          </div>
          <div className="flex flex-wrap gap-2">
            <Button size="sm" variant="outline" onClick={() => void copy(mockData)}>Copy</Button>
            <Button size="sm" onClick={() => download(mockData, `mock.${mockFormat}`, "text/plain")}><Download className="mr-1 h-4 w-4" /> Download</Button>
          </div>
          <pre className="max-h-72 overflow-auto rounded bg-muted/30 p-3 text-xs">{mockData}</pre>
        </div>
      )}

      {tab === "imgconvert" && (
        <div className="space-y-3 rounded-xl border p-4">
          <p className="text-sm text-muted-foreground">Convert a single image between PNG / JPEG / WebP locally.</p>
          <input type="file" accept="image/*" onChange={(e) => setImgFile(e.target.files?.[0] || null)} className="block w-full text-sm" />
          {imgFile && <Badge variant="secondary">{imgFile.name} · {(imgFile.size / 1024).toFixed(0)} KB</Badge>}
          <div className="flex flex-wrap items-end gap-3">
            <label className="text-xs text-muted-foreground">Output format
              <select value={imgFormat} onChange={(e) => setImgFormat(e.target.value as typeof imgFormat)} className="mt-1 block rounded border bg-background px-2 py-2 text-sm">
                <option value="image/png">PNG</option><option value="image/jpeg">JPEG</option><option value="image/webp">WebP</option>
              </select>
            </label>
            <Button size="sm" disabled={!imgFile} onClick={() => void convertImage()}><ImageIcon className="mr-1 h-4 w-4" /> Convert & download</Button>
          </div>
          <p className="text-xs text-muted-foreground">JPEG drops transparency. WebP support depends on your browser.</p>
        </div>
      )}
    </div>
  );
}
