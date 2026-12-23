"use client";

/** Read an APK's binary AndroidManifest.xml in the browser: package, SDK levels, permissions, components. */

import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { FileDropShell } from "@/components/tools/shells/FileDropShell";
import { fmtBytes } from "@/lib/tools-kit/format";
import { readApk, type ApkInfo } from "@/lib/tools-kit/apk";
import { MAX_BYTES } from "@/lib/tools-kit/types";

export default function ApkManifestViewerTool() {
  return (
    <FileDropShell
      accept=".apk,application/vnd.android.package-archive"
      maxBytes={MAX_BYTES.audio}
      maxFiles={1}
      instructions="Drop an .apk to read its manifest — package name, version, minSdk / targetSdk, permissions and declared components. The binary XML is decoded on this page, the file is never uploaded."
      renderResult={(files, { clear }) => <Inspector file={files[0]} clear={clear} />}
    />
  );
}

function Inspector({ file, clear }: { file: File; clear: () => void }) {
  const [info, setInfo] = useState<ApkInfo | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(true);

  useEffect(() => {
    let alive = true;
    setBusy(true);
    setError(null);
    setInfo(null);

    (async () => {
      try {
        const result = await readApk(new Uint8Array(await file.arrayBuffer()));
        if (!alive) return;
        if (!result.ok) {
          setError(result.issues[0]);
          return;
        }
        setInfo(result.info);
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

  if (busy) return <p className="text-sm text-muted-foreground">正在解包 {file.name}…</p>;
  if (error) {
    return (
      <div className="space-y-3">
        <p role="alert" className="text-sm text-destructive">{error}</p>
        <Button variant="ghost" onClick={clear}>换一个文件</Button>
      </div>
    );
  }
  if (!info) return null;

  const manifest = info.manifest;
  const rows: { label: string; value: string }[] = [
    { label: "包名", value: manifest.packageName || "—（manifest 里没写 package）" },
    { label: "版本", value: `${manifest.versionName || "—"} (${manifest.versionCode || "—"})` },
    { label: "minSdk", value: manifest.minSdk || "—" },
    { label: "targetSdk", value: manifest.targetSdk || "—" },
    { label: "应用名", value: manifest.label || "—（可能是资源引用）" },
    { label: "allowBackup", value: manifest.allowBackup || "未声明（默认 true）" },
    { label: "dex", value: info.dexCount ? info.classes.join(", ") : "没有 classes.dex" },
    { label: "文件", value: `${fmtBytes(file.size)} · ${info.entryCount} 个条目` },
  ];

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-sm font-medium">{file.name}</p>
        <Button variant="ghost" onClick={clear}>换一个文件</Button>
      </div>

      {manifest.debuggable ? (
        <p className="rounded-md border border-destructive/40 bg-destructive/5 p-3 text-sm text-destructive">
          android:debuggable="true" — 这是可调试包，别拿去上架，正式包要关掉。
        </p>
      ) : null}

      <dl className="grid gap-x-6 gap-y-2 text-sm sm:grid-cols-2">
        {rows.map((row) => (
          <div key={row.label} className="flex gap-3">
            <dt className="w-24 shrink-0 text-muted-foreground">{row.label}</dt>
            <dd className="break-all">{row.value}</dd>
          </div>
        ))}
      </dl>

      <section className="space-y-2">
        <h3 className="text-sm font-medium">权限（{manifest.permissions.length}）</h3>
        {manifest.permissions.length ? (
          <ul className="flex flex-wrap gap-1.5">
            {manifest.permissions.map((permission) => (
              <li key={permission} className="rounded-full border border-border px-2 py-0.5 font-mono text-[11px]">
                {permission.replace(/^android\.permission\./, "")}
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-xs text-muted-foreground">没有声明任何权限。</p>
        )}
      </section>

      {manifest.features.length ? (
        <section className="space-y-2">
          <h3 className="text-sm font-medium">uses-feature</h3>
          <ul className="space-y-1 font-mono text-xs text-muted-foreground">
            {manifest.features.map((feature) => (
              <li key={feature}>{feature.replace(/^android\.feature\./, "")}</li>
            ))}
          </ul>
        </section>
      ) : null}

      <section className="space-y-2">
        <h3 className="text-sm font-medium">组件（{manifest.components.length}）</h3>
        {manifest.components.length ? (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="text-muted-foreground">
                <tr>
                  <th className="py-1 pr-4 font-normal">类型</th>
                  <th className="py-1 pr-4 font-normal">名称</th>
                  <th className="py-1 font-normal">exported</th>
                </tr>
              </thead>
              <tbody>
                {manifest.components.map((component) => (
                  <tr key={`${component.kind}-${component.name}`} className="border-t border-border/60">
                    <td className="py-1 pr-4">{component.kind}</td>
                    <td className="py-1 pr-4 font-mono">{component.name}</td>
                    <td className={`py-1 ${component.exported ? "text-amber-600" : "text-muted-foreground"}`}>
                      {component.exported || "false"}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <p className="text-xs text-muted-foreground">没有声明 activity / service / receiver / provider。</p>
        )}
      </section>

      {info.soFiles.length ? (
        <section className="space-y-2">
          <h3 className="text-sm font-medium">原生库（{info.soFiles.length}）</h3>
          <ul className="space-y-0.5 font-mono text-[11px] text-muted-foreground">
            {info.soFiles.map((name) => (
              <li key={name}>{name}</li>
            ))}
          </ul>
        </section>
      ) : null}
    </div>
  );
}
