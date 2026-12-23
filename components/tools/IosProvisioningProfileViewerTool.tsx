"use client";

/** Read a .mobileprovision: App ID, team, expiry and entitlements, before a build fails to install. */

import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { FileDropShell } from "@/components/tools/shells/FileDropShell";
import { fmtBytes } from "@/lib/tools-kit/format";
import { describeShape, readProvisioning, type ProvisioningInfo } from "@/lib/tools-kit/provisioning";
import { MAX_BYTES } from "@/lib/tools-kit/types";

export default function IosProvisioningProfileViewerTool() {
  return (
    <FileDropShell
      accept=".mobileprovision,.provisionprofile"
      maxBytes={MAX_BYTES.text}
      maxFiles={1}
      instructions="Drop a .mobileprovision. The file is a CMS envelope with an XML plist inside; the page pulls out the App ID, team, expiry, device count and entitlements without touching your keychain."
      renderResult={(files, { clear }) => <Inspector file={files[0]} clear={clear} />}
    />
  );
}

function Inspector({ file, clear }: { file: File; clear: () => void }) {
  const [info, setInfo] = useState<ProvisioningInfo | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let alive = true;
    setInfo(null);
    setError(null);

    (async () => {
      const parsed = readProvisioning(new Uint8Array(await file.arrayBuffer()));
      if (!alive) return;
      if (parsed.ok) setInfo(parsed.info);
      else setError(parsed.issues[0]);
    })();

    return () => {
      alive = false;
    };
  }, [file]);

  if (error) {
    return (
      <div className="space-y-3">
        <p role="alert" className="text-sm text-destructive">{error}</p>
        <Button variant="ghost" onClick={clear}>换一个文件</Button>
      </div>
    );
  }
  if (!info) return <p className="text-sm text-muted-foreground">正在读取 {file.name}…</p>;

  const rows: { label: string; value: string }[] = [
    { label: "名称", value: info.name || "—" },
    { label: "App ID 名称", value: info.appIdName || "—" },
    { label: "App ID", value: info.applicationIdentifier || "—" },
    { label: "Team", value: info.teamIdentifiers.join(", ") || "—" },
    { label: "类型", value: describeShape(info.shape) },
    { label: "创建", value: info.created || "—" },
    { label: "过期", value: info.expires || "—" },
    { label: "绑定设备", value: info.devices === null ? "不限定（App Store / 企业）" : `${info.devices} 台` },
    { label: "证书", value: `${info.certificates} 张` },
    { label: "Platform", value: info.platforms.join(", ") || "—" },
    { label: "文件", value: fmtBytes(file.size) },
  ];

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-sm font-medium">{file.name}</p>
        <Button variant="ghost" onClick={clear}>换一个文件</Button>
      </div>

      {info.expired ? (
        <p className="rounded-md border border-destructive/40 bg-destructive/5 p-3 text-sm text-destructive">
          描述文件已于 {info.expires} 过期（{Math.abs(info.daysLeft ?? 0)} 天前）。用它签的包装不上，需要重新生成。
        </p>
      ) : info.daysLeft !== null && info.daysLeft <= 30 ? (
        <p className="rounded-md border border-amber-500/40 bg-amber-500/5 p-3 text-sm text-amber-700">
          还有 {info.daysLeft} 天过期，建议在到期前换新 profile。
        </p>
      ) : (
        <p className="rounded-md border border-emerald-500/30 bg-emerald-500/5 p-3 text-sm text-emerald-700">
          {info.daysLeft === null ? "没有读到过期时间。" : `还有 ${info.daysLeft} 天有效期。`}
        </p>
      )}

      {info.getTaskAllow ? (
        <p className="rounded-md border border-amber-500/40 bg-amber-500/5 p-3 text-xs text-amber-700">
          带 get-task-allow：这是开发签名，能挂调试器，不能用于上架。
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
        <h3 className="text-sm font-medium">Entitlements（{info.entitlements.length}）</h3>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <tbody>
              {info.entitlements.map((entry) => (
                <tr key={entry.key} className="border-t border-border/60">
                  <td className="py-1 pr-4 font-mono text-muted-foreground">{entry.key}</td>
                  <td className="py-1 font-mono break-all">{entry.value}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
