"use client";

/** Download time calculator — size ÷ speed, with overhead and a plain-English reading. */

import { FieldCalcShell } from "@/components/tools/shells/FieldCalcShell";
import { ok, type ResultRow, type ToolOutcome } from "@/lib/tools-kit/types";

const SIZE_FACTORS: Record<string, number> = { KB: 1e3, MB: 1e6, GB: 1e9, TB: 1e12 };
const RATE_FACTORS: Record<string, number> = { "Kbps": 1e3, "Mbps": 1e6, "Gbps": 1e9, "KB/s": 8e3, "MB/s": 8e6 };

function humanDuration(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds < 0) return "—";
  if (seconds < 1) return `${Math.round(seconds * 1000)} ms`;
  const total = Math.round(seconds);
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = total % 60;
  const parts: string[] = [];
  if (h) parts.push(`${h} h`);
  if (m) parts.push(`${m} min`);
  if (s || parts.length === 0) parts.push(`${s} s`);
  return parts.join(" ");
}

export default function DownloadTimeCalculatorTool() {
  const compute = (values: Record<string, string>): ToolOutcome<ResultRow[]> => {
    const size = Number(values.size);
    const rate = Number(values.rate);
    if (!values.size || Number.isNaN(size) || size <= 0) {
      return { ok: false, issues: [{ message: "Enter the file size as a positive number.", path: "size" }] };
    }
    if (!values.rate || Number.isNaN(rate) || rate <= 0) {
      return { ok: false, issues: [{ message: "Enter the connection speed as a positive number.", path: "rate" }] };
    }
    const sizeBits = size * SIZE_FACTORS[values.sizeUnit] * 8;
    const bitsPerSecond = rate * RATE_FACTORS[values.rateUnit];
    const ideal = sizeBits / bitsPerSecond;
    // 15% is a deliberately conservative overhead: TCP handshake, TLS, retransmits.
    const realistic = ideal * 1.15;

    const rows: ResultRow[] = [
      { label: "Ideal transfer time", value: humanDuration(ideal), hint: "Size ÷ speed with no overhead" },
      { label: "With 15% overhead", value: humanDuration(realistic), hint: "Closer to a real-world download" },
      { label: "Effective throughput", value: `${(bitsPerSecond / SIZE_FACTORS[values.sizeUnit] / 8).toFixed(2)} ${values.sizeUnit}/s` },
      { label: "Data moved", value: `${size} ${values.sizeUnit} (${sizeBits.toFixed(0)} bits)` },
      { label: "At 1 MB/s", value: humanDuration((size * SIZE_FACTORS[values.sizeUnit]) / 1e6), hint: "Fixed reference point" },
    ];
    return ok(rows);
  };

  return (
    <FieldCalcShell
      fields={[
        { kind: "number", key: "size", label: "File size", placeholder: "750", min: 0, step: 0.01 },
        {
          kind: "select",
          key: "sizeUnit",
          label: "Size unit",
          options: [
            { value: "KB", label: "kilobytes (KB)" },
            { value: "MB", label: "megabytes (MB)" },
            { value: "GB", label: "gigabytes (GB)" },
            { value: "TB", label: "terabytes (TB)" },
          ],
        },
        { kind: "number", key: "rate", label: "Connection speed", placeholder: "100", min: 0, step: 0.01 },
        {
          kind: "select",
          key: "rateUnit",
          label: "Speed unit",
          options: [
            { value: "Mbps", label: "megabits per second (Mbps)" },
            { value: "Gbps", label: "gigabits per second (Gbps)" },
            { value: "Kbps", label: "kilobits per second (Kbps)" },
            { value: "MB/s", label: "megabytes per second (MB/s)" },
            { value: "KB/s", label: "kilobytes per second (KB/s)" },
          ],
        },
      ]}
      initialValues={{ size: "750", sizeUnit: "MB", rate: "100", rateUnit: "Mbps" }}
      compute={compute}
      resultLabel="Download estimate"
      footnote={
        <p>
          Bits and bytes are the usual source of confusion: an 800 Mbps line moves about 100 MB per second,
          because one byte is eight bits. This calculator keeps the two apart — pick Mbps when your
          provider quoted megabits, MB/s when a download manager showed megabytes. The 15% overhead line is
          a house estimate for TLS setup, retransmissions and protocol chatter, not a measurement of your
          line. Real speeds also drop with distance, congestion and the server at the other end.
        </p>
      }
    />
  );
}
