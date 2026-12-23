"use client";

/** Compare two APKs: which permissions and components were added or dropped between builds. */

import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { FileDropShell } from "@/components/tools/shells/FileDropShell";
import { diffPermissions, readApk, type ApkInfo, type PermissionDiff } from "@/lib/tools-kit/apk";
import { MAX_BYTES } from "@/lib/tools-kit/types";

export default function ApkPermissionComparisonTool() {
  return (
    <FileDropShell
      accept=".apk,application/vnd.android.package-archive"
      multiple
      maxFiles={2}
      maxBytes={MAX_BYTES.audio}
      instructions="Drop two .apk files — typically the previous release and the new one. Only the manifests are read, so the answer is which permissions and components actually changed."
      renderResult={(files, { clear }) => <Comparer files={files} clear={clear} />}
    />
  );
}

type Compared = { left: ApkInfo; right: ApkInfo; diff: PermissionDiff };

function Comparer({ files, clear }: { files: File[]; clear: () => void }) {
  const [result, setResult] = useState<Compared | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (files.length < 2) {
      setResult(null);
      return;
    }
    let alive = true;
    setBusy(true);
    setError(null);
    setResult(null);

    (async () => {
      try {
        const [first, second] = files;
        const left = await readApk(new Uint8Array(await first.arrayBuffer()));
        const right = await readApk(new Uint8Array(await second.arrayBuffer()));
        if (!alive) return;
        if (!left.ok) {
          setError(`${first.name}：${left.issues[0]}`);
          return;
        }
        if (!right.ok) {
          setError(`${second.name}：${right.issues[0]}`);
          return;
        }
        setResult({ left: left.info, right: right.info, diff: diffPermissions(left.info.manifest, right.info.manifest) });
      } catch (cause) {
        if (alive) setError((cause as Error).message);
      } finally {
        if (alive) setBusy(false);
      }
    })();

    return () => {
      alive = false;
    };
  }, [files]);

  if (files.length < 2) {
    return (
      <div className="space-y-3">
        <p className="text-sm text-muted-foreground">再放一个 APK 才能对比（先放旧包，再放新包）。</p>
        <Button variant="ghost" onClick={clear}>重新选择</Button>
      </div>
    );
  }

  if (busy) return <p className="text-sm text-muted-foreground">正在读取两个包的清单…</p>;

  if (error) {
    return (
      <div className="space-y-3">
        <p role="alert" className="text-sm text-destructive">{error}</p>
        <Button variant="ghost" onClick={clear}>重新选择</Button>
      </div>
    );
  }

  if (!result) return null;

  const { left, right, diff } = result;
  const union = [...left.manifest.permissions, ...right.manifest.permissions.filter((name) => !left.manifest.permissions.includes(name))];

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-sm">
          <span className="font-mono">{files[0].name}</span> → <span className="font-mono">{files[1].name}</span>
        </p>
        <Button variant="ghost" onClick={clear}>重新选择</Button>
      </div>

      <dl className="grid gap-x-6 gap-y-2 text-sm sm:grid-cols-2">
        <div className="flex gap-3">
          <dt className="w-20 shrink-0 text-muted-foreground">包名</dt>
          <dd className="break-all">
            {left.manifest.packageName} → {right.manifest.packageName}
            {left.manifest.packageName !== right.manifest.packageName ? "（换了包名，等于新应用）" : ""}
          </dd>
        </div>
        <div className="flex gap-3">
          <dt className="w-20 shrink-0 text-muted-foreground">版本</dt>
          <dd>
            {left.manifest.versionName || "—"} ({left.manifest.versionCode || "—"}) → {right.manifest.versionName || "—"} (
            {right.manifest.versionCode || "—"})
          </dd>
        </div>
        <div className="flex gap-3">
          <dt className="w-20 shrink-0 text-muted-foreground">SDK</dt>
          <dd>{diff.sdkNote}</dd>
        </div>
        <div className="flex gap-3">
          <dt className="w-20 shrink-0 text-muted-foreground">组件数</dt>
          <dd>{diff.componentNote}</dd>
        </div>
      </dl>

      <section className="space-y-2">
        <h3 className="text-sm font-medium">
          权限变化：新增 {diff.onlySecond.length} · 移除 {diff.onlyFirst.length} · 共用 {diff.shared.length}
        </h3>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="text-muted-foreground">
              <tr>
                <th className="py-1 pr-4 font-normal">权限</th>
                <th className="py-1 pr-4 font-normal">旧包</th>
                <th className="py-1 pr-4 font-normal">新包</th>
                <th className="py-1 font-normal">变化</th>
              </tr>
            </thead>
            <tbody>
              {union.map((permission) => {
                const inLeft = left.manifest.permissions.includes(permission);
                const inRight = right.manifest.permissions.includes(permission);
                const label = inLeft === inRight ? "" : inRight ? "新增" : "移除";
                return (
                  <tr key={permission} className="border-t border-border/60">
                    <td className="py-1 pr-4 font-mono">{permission.replace(/^android\.permission\./, "")}</td>
                    <td className="py-1 pr-4">{inLeft ? "有" : "—"}</td>
                    <td className="py-1 pr-4">{inRight ? "有" : "—"}</td>
                    <td className={`py-1 ${label === "新增" ? "text-amber-600" : label === "移除" ? "text-emerald-600" : "text-muted-foreground"}`}>
                      {label || "不变"}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
        {!union.length ? <p className="text-xs text-muted-foreground">两个包都没有声明权限。</p> : null}
      </section>

      {diff.onlySecond.length ? (
        <p className="rounded-md border border-amber-500/40 bg-amber-500/5 p-3 text-xs text-amber-700">
          新包多要了权限：{diff.onlySecond.map((name) => name.replace(/^android\.permission\./, "")).join("、")}。上架前确认真的需要，敏感权限会被商店额外审核。
        </p>
      ) : null}
    </div>
  );
}
