"use client";

/** Drop an .ipa: bundle id, version, minimum iOS, frameworks, embedded profile and what would block the install. */

import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { FileDropShell } from "@/components/tools/shells/FileDropShell";
import { fmtBytes } from "@/lib/tools-kit/format";
import { readIpa, type IpaInfo } from "@/lib/tools-kit/ipa";
import { describeShape } from "@/lib/tools-kit/provisioning";
import { MAX_BYTES } from "@/lib/tools-kit/types";

export default function IpaMetadataViewerTool() {
  return (
    <FileDropShell
      accept=".ipa,application/octet-stream"
      maxBytes={MAX_BYTES.audio}
      maxFiles={1}
      instructions="Drop an .ipa. Info.plist is read in place (binary plist included), then the embedded provisioning profile is checked against the bundle id and its expiry — the three things that usually explain an install failure."
      renderResult={(files, { clear }) => <Inspector file={files[0]} clear={clear} />}
    />
  );
}

function Inspector({ file, clear }: { file: File; clear: () => void }) {
  const [info, setInfo] = useState<IpaInfo | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(true);

  useEffect(() => {
    let alive = true;
    setBusy(true);
    setError(null);
    setInfo(null);

    (async () => {
      try {
        const parsed = await readIpa(new Uint8Array(await file.arrayBuffer()));
        if (!alive) return;
        if (parsed.ok) setInfo(parsed.info);
        else setError(parsed.issues[0]);
      } catch (cause) {
        if (alive) setError((cause as Error).message);
      } finally {
        if (alive) setBusy(false);
      }
    })();

    return () => {
      alive = false;
    };
  }, [file]);

  if (busy) return <p className="text-sm text-muted-foreground">正在读 {file.name}…</p>;
  if (error) {
    return (
      <div className="space-y-3">
        <p role="alert" className="text-sm text-destructive">{error}</p>
        <Button variant="ghost" onClick={clear}>换一个文件</Button>
      </div>
    );
  }
  if (!info) return null;

  const rows: { label: string; value: string }[] = [
    { label: "Bundle ID", value: info.bundleId || "—" },
    { label: "名称", value: info.displayName || "—" },
    { label: "版本", value: `${info.version || "—"} (${info.build || "—"})` },
    { label: "最低系统", value: info.minimumOs || "—" },
    { label: "设备", value: info.deviceFamilies.join(" / ") || "—" },
    { label: "平台", value: info.platforms.join(" / ") || "—" },
    { label: "可执行文件", value: info.executable || "—" },
    { label: "文件", value: `${fmtBytes(file.size)} · ${info.entryCount} 个条目 · Info.plist 为${info.plistFormat === "binary" ? "二进制" : "XML"}` },
  ];

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-sm font-medium">{file.name}</p>
        <Button variant="ghost" onClick={clear}>换一个文件</Button>
      </div>

      {info.notes.length ? (
        <ul className="space-y-1 rounded-md border border-amber-500/40 bg-amber-500/5 p-3 text-xs text-amber-700">
          {info.notes.map((note) => <li key={note}>· {note}</li>)}
        </ul>
      ) : (
        <p className="rounded-md border border-emerald-500/30 bg-emerald-500/5 p-3 text-xs text-emerald-700">
          没有发现签名或描述文件层面的阻塞问题。
        </p>
      )}

      <dl className="grid gap-x-6 gap-y-2 text-sm sm:grid-cols-2">
        {rows.map((row) => (
          <div key={row.label} className="flex gap-3">
            <dt className="w-24 shrink-0 text-muted-foreground">{row.label}</dt>
            <dd className="break-all">{row.value}</dd>
          </div>
        ))}
      </dl>

      {info.provisioning ? (
        <section className="space-y-2">
          <h3 className="text-sm font-medium">内嵌描述文件</h3>
          <dl className="grid gap-x-6 gap-y-2 text-sm sm:grid-cols-2">
            <div className="flex gap-3">
              <dt className="w-24 shrink-0 text-muted-foreground">名称</dt>
              <dd className="break-all">{info.provisioning.name || "—"}</dd>
            </div>
            <div className="flex gap-3">
              <dt className="w-24 shrink-0 text-muted-foreground">App ID</dt>
              <dd className="break-all">{info.provisioning.applicationIdentifier || "—"}</dd>
            </div>
            <div className="flex gap-3">
              <dt className="w-24 shrink-0 text-muted-foreground">类型</dt>
              <dd>{describeShape(info.provisioning.shape)}</dd>
            </div>
            <div className="flex gap-3">
              <dt className="w-24 shrink-0 text-muted-foreground">过期</dt>
              <dd>{info.provisioning.expires || "—"}</dd>
            </div>
          </dl>
        </section>
      ) : null}

      {info.frameworks.length ? (
        <section className="space-y-2">
          <h3 className="text-sm font-medium">Frameworks（{info.frameworks.length}）</h3>
          <ul className="flex flex-wrap gap-1.5">
            {info.frameworks.map((name) => (
              <li key={name} className="rounded-full border border-border px-2 py-0.5 font-mono text-[11px]">{name.replace(/\.framework$/, "")}</li>
            ))}
          </ul>
        </section>
      ) : null}

      {info.dylibs.length ? (
        <section className="space-y-2">
          <h3 className="text-sm font-medium">内嵌 dylib（{info.dylibs.length}）</h3>
          <ul className="space-y-0.5 font-mono text-[11px] text-muted-foreground">
            {info.dylibs.slice(0, 30).map((name) => <li key={name}>{name}</li>)}
          </ul>
        </section>
      ) : null}
    </div>
  );
}
