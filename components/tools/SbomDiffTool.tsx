"use client";

/** Compare two SBOMs: what appeared, what left, which versions and licences moved. */

import { useEffect, useMemo, useState } from "react";
import { Button } from "@/components/ui/button";
import { downloadText } from "@/lib/tools-kit/download";
import { diffReport, diffSbom, parseSbom, type Sbom, type SbomDiff } from "@/lib/tools-kit/sbom";
import { FileDropShell } from "@/components/tools/shells/FileDropShell";
import { MAX_BYTES } from "@/lib/tools-kit/types";

export default function SbomDiffTool() {
  return (
    <FileDropShell
      accept=".json,application/json"
      maxBytes={MAX_BYTES.csv}
      maxFiles={2}
      instructions="Drop two SBOMs — the older one first, the newer one second. CycloneDX and SPDX can be mixed; components are matched by purl, or by name when a document has none."
      renderResult={(files, { clear }) => <Comparer files={files} clear={clear} />}
    />
  );
}

function Comparer({ files, clear }: { files: File[]; clear: () => void }) {
  const [docs, setDocs] = useState<{ before: Sbom; after: Sbom } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const diff: SbomDiff | null = useMemo(() => (docs ? diffSbom(docs.before, docs.after) : null), [docs]);

  useEffect(() => {
    let alive = true;
    setDocs(null);
    setError(null);

    (async () => {
      const parsed = await Promise.all(files.slice(0, 2).map(async (file) => parseSbom(await file.text())));
      if (!alive) return;
      if (parsed.length < 2) {
        setError("需要两个文件：先旧后新。");
        return;
      }
      if (!parsed[0].ok) {
        setError(`${files[0].name}：${parsed[0].issues[0].message}`);
        return;
      }
      if (!parsed[1].ok) {
        setError(`${files[1].name}：${parsed[1].issues[0].message}`);
        return;
      }
      setDocs({ before: parsed[0].value, after: parsed[1].value });
    })();

    return () => {
      alive = false;
    };
  }, [files]);

  if (error) {
    return (
      <div className="space-y-3">
        <p role="alert" className="text-sm text-destructive">{error}</p>
        <Button variant="ghost" onClick={clear}>重新选择</Button>
      </div>
    );
  }
  if (!diff || !docs) return <p className="text-sm text-muted-foreground">正在比对两个文档…</p>;

  const report = diffReport(diff);
  const counters = [
    { label: "新增", value: diff.added.length, tone: "text-emerald-600" },
    { label: "移除", value: diff.removed.length, tone: "text-rose-600" },
    { label: "版本变化", value: diff.versionChanged.length, tone: "text-amber-600" },
    { label: "许可证变化", value: diff.licenseChanged.length, tone: "text-amber-600" },
    { label: "未变", value: diff.unchanged, tone: "text-muted-foreground" },
  ];

  return (
    <div className="space-y-5">
      <p className="text-xs text-muted-foreground">
        {docs.before.name || "旧文档"}（{docs.before.components.length}）→ {docs.after.name || "新文档"}（{docs.after.components.length}）
      </p>

      <div className="grid grid-cols-2 gap-2 sm:grid-cols-5">
        {counters.map((counter) => (
          <div key={counter.label} className="rounded-md border border-border p-3">
            <p className="text-xs text-muted-foreground">{counter.label}</p>
            <p className={`text-xl font-semibold ${counter.tone}`}>{counter.value}</p>
          </div>
        ))}
      </div>

      {diff.added.length ? (
        <Section title={`新增（${diff.added.length}）`}>
          {diff.added.map((component) => (
            <li key={`${component.name}@${component.version}`}>
              <span className="font-mono">{component.name}@{component.version || "?"}</span>
              {component.licenses.length ? <span className="text-muted-foreground"> — {component.licenses.join(", ")}</span> : null}
            </li>
          ))}
        </Section>
      ) : null}

      {diff.removed.length ? (
        <Section title={`移除（${diff.removed.length}）`}>
          {diff.removed.map((component) => (
            <li key={`${component.name}@${component.version}`} className="font-mono">{component.name}@{component.version || "?"}</li>
          ))}
        </Section>
      ) : null}

      {diff.versionChanged.length ? (
        <Section title={`版本变化（${diff.versionChanged.length}）`}>
          {diff.versionChanged.map((change) => (
            <li key={change.name}>
              <span className="font-mono">{change.name}</span>：{change.from || "?"} → {change.to || "?"}
            </li>
          ))}
        </Section>
      ) : null}

      {diff.licenseChanged.length ? (
        <Section title={`许可证变化（${diff.licenseChanged.length}）`}>
          {diff.licenseChanged.map((change) => (
            <li key={change.name}>
              <span className="font-mono">{change.name}</span>：{change.from || "(无)"} → {change.to || "(无)"}
            </li>
          ))}
        </Section>
      ) : null}

      {!diff.added.length && !diff.removed.length && !diff.versionChanged.length && !diff.licenseChanged.length ? (
        <p className="rounded-md border border-emerald-500/30 bg-emerald-500/5 p-3 text-sm text-emerald-700">
          两个文档的组件、版本和许可证完全一致。
        </p>
      ) : null}

      <div className="flex flex-wrap gap-2">
        <Button size="sm" onClick={() => downloadText(report, "sbom-diff.md", "text/markdown;charset=utf-8")}>下载差异报告</Button>
        <Button variant="ghost" size="sm" onClick={clear}>重新选择</Button>
      </div>
    </div>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="space-y-1">
      <h3 className="text-sm font-medium">{title}</h3>
      <ul className="space-y-0.5 text-xs">{children}</ul>
    </section>
  );
}
