"use client";

/** Roll an SBOM up into a licence report and surface the copyleft risk. */

import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { FileDropShell } from "@/components/tools/shells/FileDropShell";
import { downloadText } from "@/lib/tools-kit/download";
import { licenseBuckets, licenseReport, parseSbom, type LicenseRisk, type Sbom } from "@/lib/tools-kit/sbom";
import { MAX_BYTES } from "@/lib/tools-kit/types";

const RISK_LABEL: Record<LicenseRisk, string> = {
  "strong-copyleft": "强著佐权",
  "weak-copyleft": "弱著佐权",
  permissive: "宽松",
  unknown: "未识别",
};

const RISK_CLASS: Record<LicenseRisk, string> = {
  "strong-copyleft": "border-rose-500/40 bg-rose-500/5 text-rose-700",
  "weak-copyleft": "border-amber-500/40 bg-amber-500/5 text-amber-700",
  permissive: "border-emerald-500/30 bg-emerald-500/5 text-emerald-700",
  unknown: "border-border bg-muted/30 text-muted-foreground",
};

export default function SbomLicenseReportTool() {
  return (
    <FileDropShell
      accept=".json,application/json"
      maxBytes={MAX_BYTES.csv}
      maxFiles={1}
      instructions="Drop a CycloneDX or SPDX JSON file. Licences are grouped per identifier and ranked by risk; anything that would force you to publish source is listed by component."
      renderResult={(files, { clear }) => <Reporter file={files[0]} clear={clear} />}
    />
  );
}

function Reporter({ file, clear }: { file: File; clear: () => void }) {
  const [sbom, setSbom] = useState<Sbom | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let alive = true;
    setSbom(null);
    setError(null);

    (async () => {
      const parsed = parseSbom(await file.text());
      if (!alive) return;
      if (parsed.ok) setSbom(parsed.value);
      else setError(parsed.issues[0].message);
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
  if (!sbom) return <p className="text-sm text-muted-foreground">正在读 {file.name}…</p>;

  const buckets = licenseBuckets(sbom.components);
  const undeclared = sbom.components.filter((component) => component.licenses.length === 0).length;
  const report = licenseReport(sbom);
  const risky = buckets.filter((bucket) => bucket.risk === "strong-copyleft" || bucket.risk === "weak-copyleft");

  return (
    <div className="space-y-5">
      <p className="text-sm">
        {sbom.name || file.name} · {sbom.format === "cyclonedx" ? "CycloneDX" : "SPDX"} {sbom.specVersion} · {sbom.components.length} 个组件 · {buckets.length} 种许可证
      </p>

      {risky.length ? (
        <ul className="space-y-1 rounded-md border border-amber-500/40 bg-amber-500/5 p-3 text-xs text-amber-700">
          <li>· {risky.length} 种著佐权许可证，涉及 {risky.reduce((sum, bucket) => sum + bucket.count, 0)} 个组件</li>
          {undeclared ? <li>· {undeclared} 个组件未声明许可证</li> : null}
        </ul>
      ) : (
        <p className="rounded-md border border-emerald-500/30 bg-emerald-500/5 p-3 text-sm text-emerald-700">
          没有著佐权许可证{undeclared ? `；${undeclared} 个组件未声明` : ""}。
        </p>
      )}

      <div className="overflow-x-auto">
        <table className="w-full text-left text-xs">
          <thead className="text-muted-foreground">
            <tr>
              <th className="py-1 pr-3 font-normal">许可证</th>
              <th className="py-1 pr-3 font-normal">类型</th>
              <th className="py-1 pr-3 font-normal">组件数</th>
              <th className="py-1 font-normal">组件</th>
            </tr>
          </thead>
          <tbody>
            {buckets.map((bucket) => (
              <tr key={bucket.license} className="border-t border-border/60 align-top">
                <td className="py-1 pr-3 font-mono">{bucket.license}</td>
                <td className="py-1 pr-3">
                  <span className={`rounded border px-1.5 py-0.5 text-[11px] ${RISK_CLASS[bucket.risk]}`}>{RISK_LABEL[bucket.risk]}</span>
                </td>
                <td className="py-1 pr-3">{bucket.count}</td>
                <td className="py-1 text-muted-foreground">
                  {bucket.components.slice(0, 8).join("、")}
                  {bucket.components.length > 8 ? ` 等 ${bucket.components.length} 个` : ""}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="flex flex-wrap gap-2">
        <Button size="sm" onClick={() => downloadText(report, "license-report.md", "text/markdown;charset=utf-8")}>下载报告</Button>
        <Button variant="ghost" size="sm" onClick={clear}>换一个文件</Button>
      </div>
    </div>
  );
}
