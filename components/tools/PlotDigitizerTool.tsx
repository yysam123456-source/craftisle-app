"use client";

/** Plot digitizer: drop a chart image, calibrate the axes, click the curve, export numbers. */

import { useEffect, useRef, useState, type MouseEvent } from "react";
import { FileDropShell } from "@/components/tools/shells/FileDropShell";
import { Button } from "@/components/ui/button";
import { downloadBlob } from "@/lib/tools-kit/download";
import { calibrateAxis, digitize, linearRegression, pointsToCsv, sortByX, type DataPoint, type PixelPoint, type Scale } from "@/lib/tools-kit/digitize";
import { MAX_BYTES } from "@/lib/tools-kit/types";

const STEPS = ["Left edge of the x axis", "Right edge of the x axis", "Bottom of the y axis", "Top of the y axis"] as const;

export default function PlotDigitizerTool() {
  return (
    <FileDropShell
      accept="image/*"
      maxBytes={MAX_BYTES.image}
      instructions="Drop a scanned plot or a screenshot of a chart, click the four axis reference points, then click along the curve. You get the numbers as CSV, plus an optional best-fit line — no tracing by eye."
      renderResult={(files) => <Digitizer file={files[0]} />}
    />
  );
}

function Digitizer({ file }: { file: File }) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const imageRef = useRef<ImageData | null>(null);
  const [loaded, setLoaded] = useState(false);
  const [step, setStep] = useState(0);
  const [refs, setRefs] = useState<(PixelPoint | null)[]>([null, null, null, null]);
  const [points, setPoints] = useState<PixelPoint[]>([]);
  const [values, setValues] = useState({ x1: 0, x2: 10, y1: 0, y2: 10 });
  const [xName, setXName] = useState("x");
  const [yName, setYName] = useState("y");
  const [status, setStatus] = useState("Reading the image…");

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const bitmap = await createImageBitmap(file);
        const scratch = document.createElement("canvas");
        scratch.width = bitmap.width;
        scratch.height = bitmap.height;
        const context = scratch.getContext("2d");
        if (!context) throw new Error("No 2D context available.");
        context.drawImage(bitmap, 0, 0);
        if (cancelled) return;
        imageRef.current = context.getImageData(0, 0, bitmap.width, bitmap.height);
        setLoaded(true);
        setStatus("");
        bitmap.close?.();
      } catch (cause) {
        if (!cancelled) setStatus((cause as Error).message);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [file]);

  // Redraw whenever anything that affects the overlay changes.
  useEffect(() => {
    const canvas = canvasRef.current;
    const image = imageRef.current;
    if (!canvas || !image || !loaded) return;
    canvas.width = image.width;
    canvas.height = image.height;
    const context = canvas.getContext("2d");
    if (!context) return;
    context.putImageData(image, 0, 0);

    const dot = Math.max(3, Math.round(canvas.width / 160));
    refs.forEach((ref, index) => {
      if (!ref) return;
      context.fillStyle = "#dc2626";
      context.strokeStyle = "#ffffff";
      context.lineWidth = Math.max(1, dot / 2);
      context.beginPath();
      context.arc(ref.x, ref.y, dot * 1.6, 0, Math.PI * 2);
      context.fill();
      context.stroke();
      context.fillStyle = "#ffffff";
      context.font = `${dot * 3}px ui-sans-serif, system-ui, sans-serif`;
      context.fillText(String(index + 1), ref.x + dot * 2.4, ref.y - dot * 1.6);
    });

    const scales = buildScales();
    if (scales) {
      const fit = linearRegression(points.map((point) => digitize(point, scales.x, scales.y)));
      points.forEach((point) => {
        context.fillStyle = "#2563eb";
        context.strokeStyle = "#ffffff";
        context.lineWidth = Math.max(1, dot / 2);
        context.beginPath();
        context.arc(point.x, point.y, dot * 1.3, 0, Math.PI * 2);
        context.fill();
        context.stroke();
      });
      if (fit && points.length > 1) {
        const xs = points.map((p) => p.x);
        const x0 = Math.min(...xs);
        const x1 = Math.max(...xs);
        context.strokeStyle = "rgba(22,163,74,0.9)";
        context.lineWidth = Math.max(1, dot / 1.6);
        context.beginPath();
        context.moveTo(x0, scales.y.toPixel(fit.slope * scales.x.toValue(x0) + fit.intercept));
        context.lineTo(x1, scales.y.toPixel(fit.slope * scales.x.toValue(x1) + fit.intercept));
        context.stroke();
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [refs, points, values, loaded]);

  function buildScales(): { x: Scale; y: Scale } | null {
    const [a, b, c, d] = refs;
    if (!a || !b || !c || !d) return null;
    const x = calibrateAxis(a, b, values.x1, values.x2, "x");
    const y = calibrateAxis(c, d, values.y1, values.y2, "y");
    if (!x || !y) return null;
    return { x, y };
  }

  function handleClick(event: MouseEvent<HTMLCanvasElement>) {
    const canvas = canvasRef.current;
    const image = imageRef.current;
    if (!canvas || !image) return;
    const rect = canvas.getBoundingClientRect();
    const point: PixelPoint = {
      x: ((event.clientX - rect.left) / rect.width) * canvas.width,
      y: ((event.clientY - rect.top) / rect.height) * canvas.height,
    };
    if (step < 4) {
      setRefs((prev) => prev.map((entry, index) => (index === step ? point : entry)));
      setStep(step + 1);
      return;
    }
    setPoints((prev) => [...prev, point]);
  }

  const scales = buildScales();
  const data: DataPoint[] = scales ? sortByX(points.map((point) => digitize(point, scales.x, scales.y))) : [];
  const fit = linearRegression(data);

  function exportCsv() {
    if (data.length === 0) return;
    const rows = pointsToCsv(sortByX(data), [xName, yName]);
    const footer = fit ? `\n,slope ${fit.slope.toPrecision(5)}; intercept ${fit.intercept.toPrecision(5)}; r2 ${fit.r2.toFixed(5)}` : "";
    downloadBlob(new Blob([rows + footer], { type: "text/csv" }), "digitized.csv");
  }

  return (
    <div className="space-y-4">
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {(
          [
            ["x min", "x1"],
            ["x max", "x2"],
            ["y min", "y1"],
            ["y max", "y2"],
          ] as const
        ).map(([label, key]) => (
          <label key={key} className="flex flex-col gap-1 text-sm">
            <span className="text-xs text-muted-foreground">{label}</span>
            <input
              type="number"
              className="h-9 rounded-md border bg-background px-2 tabular-nums"
              value={values[key]}
              onChange={(event) => setValues((prev) => ({ ...prev, [key]: Number(event.target.value) || 0 }))}
            />
          </label>
        ))}
        <label className="flex flex-col gap-1 text-sm">
          <span className="text-xs text-muted-foreground">x column name</span>
          <input value={xName} onChange={(event) => setXName(event.target.value)} className="h-9 rounded-md border bg-background px-2" />
        </label>
        <label className="flex flex-col gap-1 text-sm">
          <span className="text-xs text-muted-foreground">y column name</span>
          <input value={yName} onChange={(event) => setYName(event.target.value)} className="h-9 rounded-md border bg-background px-2" />
        </label>
        <div className="flex items-end gap-2">
          <Button size="sm" variant="outline" onClick={() => { setPoints((prev) => prev.slice(0, -1)); }}>
            Undo point
          </Button>
          <Button size="sm" variant="outline" onClick={() => { setRefs([null, null, null, null]); setPoints([]); setStep(0); }}>
            Reset
          </Button>
        </div>
        <div className="flex items-end gap-2">
          <Button size="sm" onClick={exportCsv} disabled={data.length === 0}>
            Download CSV
          </Button>
        </div>
      </div>

      <p className="rounded-md border border-dashed px-3 py-2 text-sm">
        {step < 4 ? (
          <>
            <span className="font-medium">Step {step + 1} of 4:</span> {STEPS[step]} — click it on the image.
          </>
        ) : (
          <>
            <span className="font-medium">Click along the curve.</span> {points.length} point{points.length === 1 ? "" : "s"} so far; use
            Undo for a misclick.
          </>
        )}
      </p>

      {status ? <p className="text-sm text-muted-foreground">{status}</p> : null}

      <div className="overflow-auto rounded-lg border bg-white p-2">
        <canvas
          ref={canvasRef}
          onClick={handleClick}
          className="mx-auto block max-w-full cursor-crosshair"
          aria-label="Plot image with calibration and data points"
        />
      </div>

      {data.length > 0 ? (
        <>
          <div className="grid gap-2 sm:grid-cols-3">
            {[
              ["Points", `${data.length}`],
              ["Fit", fit ? `y = ${fit.slope.toPrecision(4)}x + ${fit.intercept.toPrecision(4)}` : "needs two points"],
              ["R²", fit ? fit.r2.toFixed(5) : "—"],
            ].map(([label, value]) => (
              <div key={label} className="rounded-md border p-3">
                <p className="text-xs text-muted-foreground">{label}</p>
                <p className="mt-0.5 text-sm font-medium tabular-nums">{value}</p>
              </div>
            ))}
          </div>
          <div className="max-h-72 overflow-auto rounded-md border">
            <table className="w-full text-sm">
              <thead className="sticky top-0 bg-background">
                <tr className="text-left text-xs text-muted-foreground">
                  <th className="py-1 pl-2">{xName}</th>
                  <th className="py-1 pr-2 text-right">{yName}</th>
                </tr>
              </thead>
              <tbody>
                {data.map((point, index) => (
                  <tr key={`${point.x}-${index}`} className="border-t">
                    <td className="py-0.5 pl-2 tabular-nums">{point.x.toPrecision(5)}</td>
                    <td className="py-0.5 pr-2 text-right tabular-nums">{point.y.toPrecision(5)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      ) : null}

      <p className="text-xs text-muted-foreground">
        Calibrate on the axis lines, not the outermost tick labels: the four clicks define the value range, so a click on the wrong
        pixel skews every reading. Worth digitising a known point afterwards to check the scale.
      </p>
    </div>
  );
}
