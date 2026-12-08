"use client";

/** Content Studio — text/regex/markdown/dates/SQL/social/HTTP/encoding workbench. */

import { useMemo, useState } from "react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Textarea } from "@/components/ui/textarea";
import { Input } from "@/components/ui/input";
import {
  extractMatches, maskText, findRepeatedWords, runRegex, regexReplace,
  escapeRegex, REGEX_LIBRARY, markdownToc, markdownLinks, wordCount,
  isoFormat, relativeTime, addBusinessDays, businessDaysBetween, worldClock,
  rowsToInsert, jsonToInsert, SOCIAL_LIMITS, splitPosts, dedupeHashtags,
  HTTP_STATUS, gitignoreFor, toBase32, type ExtractKind,
} from "@/lib/content-studio";

type Tab = "extract" | "regex" | "markdown" | "dates" | "sql" | "social" | "http" | "encode";
const TABS: Tab[] = ["extract", "regex", "markdown", "dates", "sql", "social", "http", "encode"];
const EXTRACT_KINDS: ExtractKind[] = ["email", "phone", "url", "hashtag", "mention", "number", "ip", "creditcard"];

export default function ContentStudioTool() {
  const [tab, setTab] = useState<Tab>("extract");
  const [text, setText] = useState("");
  const [extractKind, setExtractKind] = useState<ExtractKind>("email");
  const [maskKinds, setMaskKinds] = useState<ExtractKind[]>(["email", "phone", "creditcard"]);
  const [pattern, setPattern] = useState("[A-Z0-9._%+-]+@[A-Z0-9.-]+\\.[A-Z]{2,}");
  const [flags, setFlags] = useState("gi");
  const [replacement, setReplacement] = useState("[email]");
  const [tocMin, setTocMin] = useState(2);
  const [dateInput, setDateInput] = useState(new Date().toISOString().slice(0, 10));
  const [businessDays, setBusinessDays] = useState(5);
  const [tableName, setTableName] = useState("my_table");
  const [socialPlatform, setSocialPlatform] = useState("X / Twitter");
  const [httpCode, setHttpCode] = useState(404);
  const [gitStack, setGitStack] = useState("node");

  const regexResult = useMemo(() => runRegex(text, pattern, flags), [text, pattern, flags]);
  const matches = useMemo(() => extractMatches(text, extractKind), [text, extractKind]);
  const masked = useMemo(() => maskText(text, maskKinds), [text, maskKinds]);
  const repeated = useMemo(() => findRepeatedWords(text), [text]);
  const toc = useMemo(() => markdownToc(text, tocMin, Math.min(4, tocMin + 1)), [text, tocMin]);
  const links = useMemo(() => markdownLinks(text), [text]);
  const counts = useMemo(() => wordCount(text), [text]);
  const parsedDate = useMemo(() => new Date(dateInput), [dateInput]);
  const clock = useMemo(() => worldClock(new Date(), ["UTC", "America/New_York", "Europe/London", "Asia/Shanghai", "Asia/Tokyo"]), []);
  const insertSql = useMemo(() => {
    try {
      const json = JSON.parse(text);
      return jsonToInsert(tableName, json);
    } catch {
      const lines = text.split(/\r?\n/).filter(Boolean);
      const headers = lines[0]?.split(/,|\t/) || [];
      const rows = lines.slice(1).map((l) => l.split(/,|\t/));
      return rowsToInsert(tableName, headers, rows);
    }
  }, [text, tableName]);
  const socialLimit = SOCIAL_LIMITS[socialPlatform] || 280;
  const posts = useMemo(() => splitPosts(text, socialLimit), [text, socialLimit]);

  const copy = async (value: string) => {
    try {
      await navigator.clipboard.writeText(value);
    } catch {
      // clipboard may be blocked on insecure contexts
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap gap-2">
        {TABS.map((t) => (
          <Button key={t} size="sm" variant={tab === t ? "default" : "outline"} onClick={() => setTab(t)}>
            {t}
          </Button>
        ))}
      </div>

      <Textarea
        value={text}
        onChange={(e) => setText(e.target.value)}
        placeholder="Paste text here — everything is processed locally in your browser."
        rows={8}
        className="font-mono text-sm"
      />

      {tab === "extract" && (
        <div className="space-y-3 rounded-xl border p-4">
          <div className="flex flex-wrap items-center gap-2">
            {EXTRACT_KINDS.map((k) => (
              <Button key={k} size="sm" variant={extractKind === k ? "default" : "outline"} onClick={() => setExtractKind(k)}>{k}</Button>
            ))}
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Badge variant="secondary">{matches.length} found</Badge>
            <Button size="sm" variant="outline" onClick={() => void copy(matches.join("\n"))} disabled={!matches.length}>Copy results</Button>
          </div>
          {matches.length > 0 && (
            <ul className="max-h-48 list-disc overflow-y-auto pl-5 text-sm">
              {matches.slice(0, 100).map((m, i) => <li key={i} className="break-all">{m}</li>)}
            </ul>
          )}
          <div className="border-t pt-3">
            <p className="mb-2 text-sm font-medium">Mask / redact</p>
            <div className="flex flex-wrap gap-2">
              {EXTRACT_KINDS.map((k) => (
                <label key={k} className="flex items-center gap-1 text-xs">
                  <input type="checkbox" checked={maskKinds.includes(k)}
                    onChange={(e) => setMaskKinds((v) => e.target.checked ? [...v, k] : v.filter((x) => x !== k))} />
                  {k}
                </label>
              ))}
            </div>
            <div className="mt-2 flex items-center gap-2">
              <Badge variant="outline">{masked.count} replaced</Badge>
              <Button size="sm" variant="outline" onClick={() => void copy(masked.text)}>Copy masked text</Button>
            </div>
          </div>
          {repeated.length > 0 && (
            <p className="text-xs text-muted-foreground">Repeated words: {repeated.slice(0, 15).join(", ")}</p>
          )}
        </div>
      )}

      {tab === "regex" && (
        <div className="space-y-3 rounded-xl border p-4">
          <div className="flex flex-wrap gap-2">
            {REGEX_LIBRARY.map((r) => (
              <Button key={r.name} size="sm" variant="outline" title={r.hint}
                onClick={() => { setPattern(r.pattern); setFlags(r.flags); }}>{r.name}</Button>
            ))}
          </div>
          <div className="flex flex-wrap items-end gap-3">
            <label className="min-w-[240px] flex-1 text-xs text-muted-foreground">Pattern
              <Input value={pattern} onChange={(e) => setPattern(e.target.value)} className="mt-1 font-mono" />
            </label>
            <label className="text-xs text-muted-foreground">Flags
              <Input value={flags} onChange={(e) => setFlags(e.target.value)} className="mt-1 w-24 font-mono" />
            </label>
          </div>
          {regexResult.error ? (
            <p className="text-sm text-red-600">{regexResult.error}</p>
          ) : (
            <div className="flex flex-wrap items-center gap-2">
              <Badge variant="secondary">{regexResult.matches.length} matches</Badge>
              <Button size="sm" variant="outline" onClick={() => void copy(regexResult.matches.map((m) => m.value).join("\n"))}>Copy</Button>
            </div>
          )}
          {regexResult.matches.length > 0 && (
            <ul className="max-h-40 list-disc overflow-y-auto pl-5 text-sm">
              {regexResult.matches.slice(0, 60).map((m, i) => <li key={i}>@{m.index} — <code className="break-all">{m.value}</code></li>)}
            </ul>
          )}
          <div className="flex flex-wrap items-end gap-3 border-t pt-3">
            <label className="min-w-[200px] flex-1 text-xs text-muted-foreground">Replace with
              <Input value={replacement} onChange={(e) => setReplacement(e.target.value)} className="mt-1" />
            </label>
            <Button size="sm" variant="outline" onClick={() => void copy(regexReplace(text, pattern, flags, replacement))}>Copy replaced text</Button>
            <Button size="sm" variant="outline" onClick={() => void copy(escapeRegex(text))}>Escape input as literal</Button>
          </div>
        </div>
      )}

      {tab === "markdown" && (
        <div className="space-y-3 rounded-xl border p-4">
          <div className="flex flex-wrap items-center gap-2">
            <Badge variant="outline">{counts.words} words</Badge>
            <Badge variant="outline">{counts.chars} chars</Badge>
            <Badge variant="outline">{counts.lines} lines</Badge>
            <Badge variant="outline">~{counts.readingMinutes} min read</Badge>
          </div>
          <div>
            <div className="mb-2 flex items-center gap-2">
              <span className="text-sm font-medium">Table of contents</span>
              <label className="text-xs text-muted-foreground">min level
                <Input type="number" min={1} max={5} value={tocMin} onChange={(e) => setTocMin(Number(e.target.value))} className="ml-2 w-16" />
              </label>
              <Button size="sm" variant="outline" onClick={() => void copy(toc.join("\n"))} disabled={!toc.length}>Copy TOC</Button>
            </div>
            <pre className="max-h-40 overflow-auto rounded bg-muted/30 p-3 text-xs">{toc.join("\n") || "No headings found."}</pre>
          </div>
          <div>
            <p className="mb-2 text-sm font-medium">Links ({links.length})</p>
            <ul className="max-h-40 list-disc overflow-y-auto pl-5 text-sm">
              {links.slice(0, 60).map((l, i) => <li key={i}>{l.text} → <span className="break-all text-muted-foreground">{l.url}</span></li>)}
            </ul>
          </div>
        </div>
      )}

      {tab === "dates" && (
        <div className="space-y-3 rounded-xl border p-4">
          <div className="flex flex-wrap items-end gap-3">
            <label className="text-xs text-muted-foreground">Date
              <Input type="date" value={dateInput} onChange={(e) => setDateInput(e.target.value)} className="mt-1" />
            </label>
            <Button size="sm" variant="outline" onClick={() => void copy(isoFormat(parsedDate, "iso"))}>Copy ISO</Button>
            <Button size="sm" variant="outline" onClick={() => void copy(isoFormat(parsedDate, "utc"))}>Copy UTC</Button>
          </div>
          <div className="flex flex-wrap gap-2 text-sm">
            <Badge variant="outline">ISO: {isoFormat(parsedDate, "iso")}</Badge>
            <Badge variant="outline">UTC: {isoFormat(parsedDate, "utc")}</Badge>
            <Badge variant="outline">{relativeTime(parsedDate, new Date())}</Badge>
          </div>
          <div className="flex flex-wrap items-end gap-3 border-t pt-3">
            <label className="text-xs text-muted-foreground">Add business days
              <Input type="number" value={businessDays} onChange={(e) => setBusinessDays(Number(e.target.value))} className="mt-1 w-24" />
            </label>
            <Badge variant="secondary">{addBusinessDays(parsedDate, businessDays).toISOString().slice(0, 10)}</Badge>
            <Badge variant="outline">{businessDaysBetween(parsedDate, new Date())} business days since</Badge>
          </div>
          <div className="border-t pt-3">
            <p className="mb-2 text-sm font-medium">World clock</p>
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
              {clock.map((c) => <div key={c.zone} className="rounded border p-2 text-xs"><b>{c.zone}</b><br /><span className="text-muted-foreground">{c.time}</span></div>)}
            </div>
          </div>
        </div>
      )}

      {tab === "sql" && (
        <div className="space-y-3 rounded-xl border p-4">
          <p className="text-sm text-muted-foreground">Paste CSV (first row = headers) or a JSON array, then generate INSERT statements. Strings are escaped.</p>
          <div className="flex flex-wrap items-end gap-3">
            <label className="text-xs text-muted-foreground">Table name
              <Input value={tableName} onChange={(e) => setTableName(e.target.value)} className="mt-1 w-48" />
            </label>
            <Button size="sm" variant="outline" onClick={() => void copy(insertSql)} disabled={!insertSql}>Copy SQL</Button>
          </div>
          <pre className="max-h-64 overflow-auto rounded bg-muted/30 p-3 text-xs">{insertSql || "No data to convert."}</pre>
        </div>
      )}

      {tab === "social" && (
        <div className="space-y-3 rounded-xl border p-4">
          <div className="flex flex-wrap items-end gap-3">
            <label className="text-xs text-muted-foreground">Platform
              <select value={socialPlatform} onChange={(e) => setSocialPlatform(e.target.value)} className="mt-1 block rounded border bg-background px-2 py-2 text-sm">
                {Object.keys(SOCIAL_LIMITS).map((p) => <option key={p}>{p}</option>)}
              </select>
            </label>
            <Badge variant={text.length > socialLimit ? "destructive" : "secondary"}>{text.length} / {socialLimit}</Badge>
            <Button size="sm" variant="outline" onClick={() => setText(dedupeHashtags(text))}>Dedupe hashtags</Button>
          </div>
          <div>
            <div className="mb-2 flex items-center gap-2">
              <span className="text-sm font-medium">Thread split</span>
              <Button size="sm" variant="outline" onClick={() => void copy(posts.join("\n\n---\n\n"))} disabled={!posts.length}>Copy thread</Button>
            </div>
            <div className="space-y-2">
              {posts.map((p, i) => <div key={i} className="rounded border p-2 text-sm">{p}<span className="ml-2 text-xs text-muted-foreground">{p.length}/{socialLimit}</span></div>)}
            </div>
          </div>
        </div>
      )}

      {tab === "http" && (
        <div className="space-y-3 rounded-xl border p-4">
          <p className="text-sm text-muted-foreground">HTTP status reference and a quick status-code lookup.</p>
          <div className="flex flex-wrap items-end gap-3">
            <label className="text-xs text-muted-foreground">Status code
              <Input type="number" value={httpCode} onChange={(e) => setHttpCode(Number(e.target.value))} className="mt-1 w-28" />
            </label>
            <Badge variant="secondary">{httpCode} — {HTTP_STATUS[httpCode] || "Unknown code"}</Badge>
          </div>
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
            {Object.entries(HTTP_STATUS).map(([code, name]) => (
              <button key={code} onClick={() => setHttpCode(Number(code))} className="rounded border p-2 text-left text-xs hover:border-primary">
                <b>{code}</b> {name}
              </button>
            ))}
          </div>
        </div>
      )}

      {tab === "encode" && (
        <div className="space-y-3 rounded-xl border p-4">
          <div className="flex flex-wrap items-end gap-3">
            <label className="text-xs text-muted-foreground">Git ignore template
              <select value={gitStack} onChange={(e) => setGitStack(e.target.value)} className="mt-1 block rounded border bg-background px-2 py-2 text-sm">
                {["node", "python", "java", "rust", "go"].map((s) => <option key={s}>{s}</option>)}
              </select>
            </label>
            <Button size="sm" variant="outline" onClick={() => void copy(gitignoreFor(gitStack))}>Copy .gitignore</Button>
          </div>
          <pre className="rounded bg-muted/30 p-3 text-xs">{gitignoreFor(gitStack)}</pre>
          <div className="border-t pt-3">
            <div className="mb-2 flex items-center gap-2">
              <span className="text-sm font-medium">Base32 of input text</span>
              <Button size="sm" variant="outline" onClick={() => void copy(toBase32(new TextEncoder().encode(text)))}>Copy</Button>
            </div>
            <code className="block break-all rounded bg-muted/30 p-3 text-xs">{toBase32(new TextEncoder().encode(text))}</code>
          </div>
        </div>
      )}
    </div>
  );
}
