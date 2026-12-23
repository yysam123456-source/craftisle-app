"use client";

/** Tuck-end box dieline — a real carton net from three dimensions. */

import { useMemo, useState } from "react";
import { SvgSheetShell } from "@/components/tools/shells/SvgSheetShell";
import { tuckEndDieline } from "@/lib/tools-kit/dieline";

export default function TuckEndBoxDielineGeneratorTool() {
  const [length, setLength] = useState(200);
  const [width, setWidth] = useState(150);
  const [height, setHeight] = useState(80);
  const [glue, setGlue] = useState(12);

  // A zero dimension would leave nothing to draw, so the sheet falls back to the
  // last sensible size and the message says why.
  const result = useMemo(() => {
    try {
      return { ok: true as const, value: tuckEndDieline({ length, width, height, glue }) };
    } catch (error) {
      const fallback = tuckEndDieline({ length: 200, width: 150, height: 80, glue: 12 });
      return { ok: false as const, message: (error as Error).message, svg: fallback.svg };
    }
  }, [length, width, height, glue]);

  return (
    <SvgSheetShell
      svg={result.ok ? result.value.svg : result.svg}
      alt="Tuck-end box dieline"
      exportName="box-dieline"
      message={result.ok ? result.value.summary : result.message}
      controls={
        <div className="flex flex-wrap items-end gap-4">
          {[
            { label: "长 (mm)", value: length, set: setLength, min: 20 },
            { label: "宽 (mm)", value: width, set: setWidth, min: 10 },
            { label: "高 (mm)", value: height, set: setHeight, min: 10 },
            { label: "涂胶口 (mm)", value: glue, set: setGlue, min: 6 },
          ].map((field) => (
            <label key={field.label} className="flex flex-col gap-1 text-sm">
              {field.label}
              <input
                type="number"
                min={field.min}
                value={field.value}
                onChange={(event) => field.set(Number(event.target.value) || field.min)}
                className="w-24 rounded-md border border-input bg-background px-2 py-1 text-sm"
              />
            </label>
          ))}
        </div>
      }
      footnote={
        result.ok ? (
          <div className="space-y-1 text-xs text-muted-foreground">
            <p>实线为裁切线，蓝色虚线为折线。盒盖在正面、盒底在背面，插舌深度按盒宽自动取 25%（限制在 8–20 mm）。</p>
            <p>展开尺寸约 {Math.round(result.value.sheet.width)} × {Math.round(result.value.sheet.height)} mm，需留印刷出血（通常每边 3 mm）。</p>
          </div>
        ) : null
      }
    />
  );
}
