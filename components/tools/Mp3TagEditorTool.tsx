"use client";

/**
 * MP3 tag editor. Reads and rewrites only the ID3 block — the audio frames are
 * never re-encoded, so the edit is instant and the sound is untouched.
 */

import { useEffect, useMemo, useState } from "react";
import { Download, Tag } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { FileDropShell } from "@/components/tools/shells/FileDropShell";
import { downloadBlob } from "@/lib/tools-kit/download";
import { fmtBytes } from "@/lib/tools-kit/format";
import { readId3, stripId3, writeId3, type Id3Fields, type Id3Tag } from "@/lib/tools-kit/id3";
import { MAX_BYTES } from "@/lib/tools-kit/types";

const FIELDS: { key: keyof Id3Fields & string; label: string; hint?: string }[] = [
  { key: "title", label: "标题" },
  { key: "artist", label: "艺术家" },
  { key: "album", label: "专辑" },
  { key: "albumArtist", label: "专辑艺术家", hint: "合辑里统一填“Various Artists”" },
  { key: "year", label: "年份" },
  { key: "track", label: "音轨", hint: "可写 3 或 3/10" },
  { key: "disc", label: "碟号" },
  { key: "genre", label: "流派" },
  { key: "composer", label: "作曲" },
];

export default function Mp3TagEditorTool() {
  return (
    <FileDropShell
      accept=".mp3,audio/mpeg,audio/mp3"
      maxBytes={MAX_BYTES.audio}
      maxFiles={1}
      instructions="读取并改写 MP3 的 ID3 标签，音频数据一个字节都不动，所以不会掉音质。写回为 ID3v2.4 + UTF-8，中文不会变乱码。"
      renderResult={(files, { clear }) => <Editor file={files[0]} clear={clear} />}
    />
  );
}

function Editor({ file, clear }: { file: File; clear: () => void }) {
  const [bytes, setBytes] = useState<Uint8Array | null>(null);
  const [tag, setTag] = useState<Id3Tag | null>(null);
  const [fields, setFields] = useState<Id3Fields>({});
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let alive = true;
    setBytes(null);
    setTag(null);
    setError(null);
    file
      .arrayBuffer()
      .then((buffer) => {
        if (!alive) return;
        const data = new Uint8Array(buffer);
        const parsed = readId3(data);
        setBytes(data);
        setTag(parsed);
        setFields({ ...parsed.fields });
      })
      .catch(() => {
        if (alive) setError("读取文件失败。");
      });
    return () => {
      alive = false;
    };
  }, [file]);

  const saved = useMemo(() => {
    if (!bytes) return null;
    try {
      return writeId3(bytes, fields);
    } catch {
      return null;
    }
  }, [bytes, fields]);

  const audioBytes = useMemo(() => (bytes ? stripId3(bytes).length : 0), [bytes]);
  const changed = useMemo(() => {
    if (!tag) return false;
    return FIELDS.some((field) => (tag.fields[field.key] ?? "") !== (fields[field.key] ?? "")) || Boolean(tag.fields.comment) !== Boolean(fields.comment);
  }, [tag, fields]);

  function save() {
    if (!saved) return;
    const name = (fields.artist ? `${fields.artist} - ` : "") + (fields.title || file.name.replace(/\.mp3$/i, "")) + ".mp3";
    downloadBlob(new Blob([saved], { type: "audio/mpeg" }), name.replace(/[\\/:*?"<>|]/g, "_"));
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-3 text-sm text-muted-foreground">
        <span>
          {file.name} · {fmtBytes(file.size)}
        </span>
        {tag ? (
          <span className="inline-flex items-center gap-1">
            <Tag className="h-3.5 w-3.5" />
            {tag.present ? `已有 ID3 ${tag.version}` : "无 ID3 标签"}
            {tag.pictures.length > 0 ? ` · 内嵌 ${tag.pictures.length} 张图` : ""}
            {tag.hasV1 ? " · 含 ID3v1" : ""}
          </span>
        ) : null}
      </div>

      {error ? <p className="text-sm text-destructive">{error}</p> : null}
      {tag?.unsynchronised ? (
        <p className="text-sm text-amber-600">
          这个文件的 ID3 头声明了“非同步化”。读取正常，但整块重写后该标记会被清掉；如果原文件在旧设备上显示异常，请保留原文件。
        </p>
      ) : null}

      <div className="grid gap-4 sm:grid-cols-2">
        {FIELDS.map((field) => (
          <div key={field.key} className="space-y-2">
            <Label htmlFor={`tag-${field.key}`}>{field.label}</Label>
            <Input
              id={`tag-${field.key}`}
              value={fields[field.key] ?? ""}
              onChange={(event) => setFields((current) => ({ ...current, [field.key]: event.target.value }))}
            />
            {field.hint ? <p className="text-xs text-muted-foreground">{field.hint}</p> : null}
          </div>
        ))}
      </div>

      <div className="space-y-2">
        <Label htmlFor="tag-comment">备注</Label>
        <Textarea
          id="tag-comment"
          rows={2}
          value={fields.comment ?? ""}
          onChange={(event) => setFields((current) => ({ ...current, comment: event.target.value }))}
        />
      </div>

      {saved ? (
        <div className="space-y-3 rounded-lg border bg-muted/30 p-4 text-sm">
          <p className="tabular-nums">
            标签后文件 {fmtBytes(saved.length)} · 音频本体 {fmtBytes(audioBytes)}（未改动）
            {tag?.hasV1 ? " · 尾部 ID3v1 会被去掉，避免新旧标签冲突" : ""}
          </p>
          <div className="flex flex-wrap gap-2">
            <Button type="button" onClick={save} disabled={!changed}>
              <Download className="mr-2 h-4 w-4" />
              {changed ? "保存并下载" : "内容未修改"}
            </Button>
            <Button type="button" variant="outline" onClick={clear}>
              换一个文件
            </Button>
          </div>
        </div>
      ) : null}
    </div>
  );
}
