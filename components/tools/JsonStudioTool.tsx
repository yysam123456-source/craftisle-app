"use client";

import { useCallback, useMemo, useState } from "react";
import { useIncomingFile } from "@/lib/file-store/use-incoming-file";
import { Copy, Trash2, Check, X, GitCompare, Braces, Search, Code2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  inferSchema,
  toTypeScript,
  queryJsonPath,
  diffJson,
  type JsonSchemaNode,
} from "@/lib/json-studio";

type Tab = "format" | "tree" | "schema" | "query" | "diff";

/** JSON 树视图（可折叠）。 */
function JsonTree({ value, name = "root", depth = 0 }: { value: unknown; name?: string; depth?: number }) {
  const [open, setOpen] = useState(depth < 2);
  if (value === null) return <div className="font-mono text-sm" style={{ paddingLeft: depth * 16 }}><span className="text-purple-500">{name}:</span> <span className="text-muted-foreground">null</span></div>;
  if (Array.isArray(value)) {
    return (
      <div className="font-mono text-sm" style={{ paddingLeft: depth * 16 }}>
        <button onClick={() => setOpen(!open)} className="text-blue-600 hover:underline">
          {open ? "▾" : "▸"} {name} [{value.length}]
        </button>
        {open && value.slice(0, 200).map((v, i) => <JsonTree key={i} value={v} name={`[${i}]`} depth={depth + 1} />)}
      </div>
    );
  }
  if (typeof value === "object") {
    return (
      <div className="font-mono text-sm" style={{ paddingLeft: depth * 16 }}>
        <button onClick={() => setOpen(!open)} className="text-blue-600 hover:underline">
          {open ? "▾" : "▸"} {name} &#123;{Object.keys(value).length}&#125;
        </button>
        {open && Object.entries(value as Record<string, unknown>).map(([k, v]) => (
          <JsonTree key={k} value={v} name={k} depth={depth + 1} />
        ))}
      </div>
    );
  }
  const color = typeof value === "string" ? "text-green-600" : typeof value === "number" ? "text-orange-600" : "text-purple-600";
  return (
    <div className="font-mono text-sm" style={{ paddingLeft: depth * 16 }}>
      <span className="text-blue-600">{name}:</span>{" "}
      <span className={color}>{typeof value === "string" ? `"${value}"` : String(value)}</span>
    </div>
  );
}

function SchemaView({ node, name = "root", depth = 0 }: { node: JsonSchemaNode; name?: string; depth?: number }) {
  const [open, setOpen] = useState(depth < 2);
  const hasChildren = Boolean(node.children || node.items);
  return (
    <div className="font-mono text-sm" style={{ paddingLeft: depth * 16 }}>
      <button onClick={() => setOpen(!open)} className={hasChildren ? "hover:underline" : "cursor-default"}>
        {hasChildren ? (open ? "▾" : "▸") : "·"} <span className="text-blue-600">{name}</span>{" "}
        <span className="text-muted-foreground">{node.type}</span>
        {node.children && <span className="text-xs text-muted-foreground"> ({Object.keys(node.children).length} fields)</span>}
      </button>
      {open && node.children && Object.entries(node.children).map(([k, v]) => (
        <SchemaView key={k} node={v} name={k} depth={depth + 1} />
      ))}
      {open && node.items && <SchemaView node={node.items} name="[]" depth={depth + 1} />}
    </div>
  );
}

/**
 * JSON Studio —— P0-2 工作台。
 * Format / Tree / Schema+TS / JSONPath / Diff。全部本地。
 */
export default function JsonStudioTool() {
  const [input, setInput] = useState("");
  const [diffText, setDiffText] = useState("");
  const [path, setPath] = useState("$");
  const [tab, setTab] = useState<Tab>("format");

  // JSON Studio 是文本粘贴工具 —— 拖入 .json 文件时读取文本填入输入框
  const loadIncomingText = useCallback(async (file: File) => {
    try {
      const text = await file.text();
      setInput(text);
    } catch {
      // 二进制文件忽略
    }
  }, []);
  useIncomingFile(loadIncomingText);

  const parsed = useMemo(() => {
    if (!input.trim()) return { ok: false as const, value: undefined, error: "" };
    try {
      return { ok: true as const, value: JSON.parse(input), error: "" };
    } catch (e) {
      return { ok: false as const, value: undefined, error: (e as Error).message };
    }
  }, [input]);

  const formatted = useMemo(() => (parsed.ok ? JSON.stringify(parsed.value, null, 2) : ""), [parsed]);
  const schema = useMemo(() => (parsed.ok ? inferSchema(parsed.value) : null), [parsed]);
  const ts = useMemo(() => (parsed.ok ? toTypeScript(parsed.value) : ""), [parsed]);
  const queryResult = useMemo(() => {
    if (!parsed.ok) return [];
    try {
      return queryJsonPath(parsed.value, path);
    } catch {
      return [];
    }
  }, [parsed, path]);

  const diffResult = useMemo(() => {
    if (!parsed.ok || !diffText.trim()) return [];
    try {
      return diffJson(parsed.value, JSON.parse(diffText));
    } catch {
      return [];
    }
  }, [parsed, diffText]);

  const copy = async (text: string, label: string) => {
    try {
      await navigator.clipboard.writeText(text);
      toast.success(`${label} copied`);
    } catch {
      toast.error("Copy failed");
    }
  };

  const format = useCallback(() => {
    if (!parsed.ok) {
      toast.error(`Invalid JSON: ${parsed.error}`);
      return;
    }
    setInput(formatted);
    toast.success("Formatted");
  }, [parsed, formatted]);

  const minify = useCallback(() => {
    if (!parsed.ok) {
      toast.error(`Invalid JSON: ${parsed.error}`);
      return;
    }
    setInput(JSON.stringify(parsed.value));
    toast.success("Minified");
  }, [parsed]);

  return (
    <div className="space-y-4">
      <div className="rounded-xl border border-dashed bg-muted/20 p-4">
        <div className="flex flex-wrap items-center gap-2">
          <Button onClick={format} size="sm"><Braces className="mr-1 h-4 w-4" /> Format</Button>
          <Button onClick={minify} variant="outline" size="sm">Minify</Button>
          <Button onClick={() => setInput("")} variant="ghost" size="sm"><Trash2 className="mr-1 h-4 w-4" /> Clear</Button>
          {parsed.ok ? (
            <Badge className="ml-auto"><Check className="mr-1 h-3 w-3" /> Valid JSON</Badge>
          ) : input.trim() ? (
            <Badge variant="destructive" className="ml-auto"><X className="mr-1 h-3 w-3" /> Invalid</Badge>
          ) : null}
        </div>
        <Textarea
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder='Paste JSON here, e.g. {"name":"Alice","age":30}'
          className="mt-3 min-h-48 font-mono text-sm"
        />
        {!parsed.ok && input.trim() && (
          <p className="mt-2 text-sm text-red-600">{parsed.error}</p>
        )}
      </div>

      <Tabs value={tab} onValueChange={(v) => setTab(v as Tab)}>
        <TabsList className="flex flex-wrap h-auto gap-1">
          <TabsTrigger value="format">Format</TabsTrigger>
          <TabsTrigger value="tree">Tree</TabsTrigger>
          <TabsTrigger value="schema">Schema &amp; TS</TabsTrigger>
          <TabsTrigger value="query">JSONPath</TabsTrigger>
          <TabsTrigger value="diff">Diff</TabsTrigger>
        </TabsList>

        <TabsContent value="format" className="mt-4">
          <div className="relative">
            <Textarea readOnly value={formatted} className="min-h-64 font-mono text-sm" />
            {formatted && (
              <Button size="sm" variant="outline" className="absolute right-2 top-2" onClick={() => void copy(formatted, "JSON")}>
                <Copy className="h-3.5 w-3.5" />
              </Button>
            )}
          </div>
        </TabsContent>

        <TabsContent value="tree" className="mt-4">
          {parsed.ok ? (
            <div className="max-h-96 overflow-auto rounded-lg border bg-card p-4">
              <JsonTree value={parsed.value} />
            </div>
          ) : (
            <p className="text-sm text-muted-foreground">Enter valid JSON to see the tree.</p>
          )}
        </TabsContent>

        <TabsContent value="schema" className="mt-4">
          {schema && (
            <div className="grid gap-4 lg:grid-cols-2">
              <div className="rounded-lg border bg-card p-4">
                <h3 className="mb-3 font-semibold">Inferred schema</h3>
                <SchemaView node={schema} />
              </div>
              <div className="relative">
                <pre className="max-h-96 overflow-auto rounded-lg border bg-muted/30 p-4 font-mono text-sm">{ts}</pre>
                <Button size="sm" variant="outline" className="absolute right-2 top-2" onClick={() => void copy(ts, "TypeScript")}>
                  <Copy className="h-3.5 w-3.5" />
                </Button>
              </div>
            </div>
          )}
        </TabsContent>

        <TabsContent value="query" className="mt-4">
          <div className="space-y-3">
            <div className="flex gap-2">
              <Search className="mt-3 h-4 w-4 text-muted-foreground" />
              <Input value={path} onChange={(e) => setPath(e.target.value)} placeholder="$.users[0].name" className="font-mono" />
            </div>
            <div className="rounded-lg border bg-muted/30 p-4">
              <p className="mb-2 text-xs font-semibold text-muted-foreground">{queryResult.length} result(s)</p>
              <pre className="max-h-72 overflow-auto font-mono text-sm">
                {JSON.stringify(queryResult, null, 2)}
              </pre>
            </div>
            <p className="text-xs text-muted-foreground">
              Supports <code>$.a.b</code>, <code>$[0]</code>, <code>$[*]</code> and <code>$.items[*].name</code>.
            </p>
          </div>
        </TabsContent>

        <TabsContent value="diff" className="mt-4">
          <div className="space-y-3">
            <Textarea
              value={diffText}
              onChange={(e) => setDiffText(e.target.value)}
              placeholder="Paste a second JSON to compare against the first..."
              className="min-h-32 font-mono text-sm"
            />
            {diffResult.length > 0 ? (
              <div className="space-y-1 rounded-lg border bg-card p-4 font-mono text-sm">
                {diffResult.map((d, i) => (
                  <div key={i} className="flex items-start gap-2">
                    <Badge variant={d.type === "added" ? "default" : d.type === "removed" ? "destructive" : "secondary"}>
                      {d.type}
                    </Badge>
                    <span className="text-blue-600">{d.path || "(root)"}</span>
                    {d.a !== undefined && <span className="text-red-600">- {JSON.stringify(d.a)}</span>}
                    {d.b !== undefined && <span className="text-green-600">+ {JSON.stringify(d.b)}</span>}
                  </div>
                ))}
              </div>
            ) : diffText.trim() ? (
              <p className="flex items-center gap-2 text-sm text-muted-foreground"><GitCompare className="h-4 w-4" /> No differences found.</p>
            ) : null}
          </div>
        </TabsContent>
      </Tabs>
    </div>
  );
}
