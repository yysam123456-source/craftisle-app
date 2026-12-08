"use client";

/** Design Studio — CSS generators, palettes, size presets, mockups, SVG. */

import { useMemo, useState } from "react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import {
  makePalettes, contrastRatio, linearGradient, radialGradient, boxShadow,
  borderRadius, clipPath, CLIP_SHAPE_NAMES, SOCIAL_SIZES, MOCKUP_FRAMES,
  mockupHtml, generateSvg,
} from "@/lib/design-studio";

type Tab = "css" | "palette" | "sizes" | "mockup" | "svg";
const TABS: Tab[] = ["css", "palette", "sizes", "mockup", "svg"];

export default function DesignStudioTool() {
  const [tab, setTab] = useState<Tab>("css");
  const [colorA, setColorA] = useState("#3b82f6");
  const [colorB, setColorB] = useState("#8b5cf6");
  const [angle, setAngle] = useState(135);
  const [shadow, setShadow] = useState({ x: 0, y: 12, blur: 28, spread: -8, color: "#00000033" });
  const [radius, setRadius] = useState<[number, number, number, number]>([12, 12, 12, 12]);
  const [shape, setShape] = useState(CLIP_SHAPE_NAMES[0]);
  const [hue, setHue] = useState(220);
  const [frame, setFrame] = useState("browser");
  const [imageSrc, setImageSrc] = useState("");
  const [svgKind, setSvgKind] = useState("rounded-square");
  const [svgSize, setSvgSize] = useState(512);
  const [svgColor, setSvgColor] = useState("#3b82f6");
  const [svgLabel, setSvgLabel] = useState("CS");

  const palettes = useMemo(() => makePalettes(hue), [hue]);
  const ratio = useMemo(() => contrastRatio(colorA, "#ffffff"), [colorA]);
  const cssOutput = [
    linearGradient(colorA, colorB, angle),
    boxShadow(shadow.x, shadow.y, shadow.blur, shadow.spread, shadow.color),
    borderRadius(radius),
    clipPath(shape),
  ].join("\n");
  const svg = useMemo(() => generateSvg(svgKind, svgSize, svgColor, svgLabel), [svgKind, svgSize, svgColor, svgLabel]);

  const copy = async (v: string) => {
    try { await navigator.clipboard.writeText(v); } catch { /* clipboard blocked */ }
  };
  const download = (content: string, name: string, type: string) => {
    const url = URL.createObjectURL(new Blob([content], { type }));
    const a = document.createElement("a");
    a.href = url;
    a.download = name;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap gap-2">
        {TABS.map((t) => (
          <Button key={t} size="sm" variant={tab === t ? "default" : "outline"} onClick={() => setTab(t)}>{t}</Button>
        ))}
      </div>

      {tab === "css" && (
        <div className="grid gap-5 md:grid-cols-2">
          <div className="space-y-4 rounded-xl border p-4">
            <h3 className="text-sm font-semibold">Gradient</h3>
            <div className="flex flex-wrap items-center gap-3">
              <label className="text-xs text-muted-foreground">From
                <input type="color" value={colorA} onChange={(e) => setColorA(e.target.value)} className="ml-2 align-middle" />
              </label>
              <label className="text-xs text-muted-foreground">To
                <input type="color" value={colorB} onChange={(e) => setColorB(e.target.value)} className="ml-2 align-middle" />
              </label>
              <label className="text-xs text-muted-foreground">Angle
                <Input type="number" min={0} max={360} value={angle} onChange={(e) => setAngle(Number(e.target.value))} className="ml-2 w-20" />
              </label>
            </div>
            <div className="h-24 rounded-lg" style={{ background: linearGradient(colorA, colorB, angle) }} />
            <pre className="rounded bg-muted/30 p-2 text-xs">{linearGradient(colorA, colorB, angle)}</pre>
            <pre className="rounded bg-muted/30 p-2 text-xs">{radialGradient(colorA, colorB)}</pre>

            <h3 className="pt-2 text-sm font-semibold">Box shadow</h3>
            <div className="flex flex-wrap gap-2">
              {(["x", "y", "blur", "spread"] as const).map((k) => (
                <label key={k} className="text-xs text-muted-foreground">{k}
                  <Input type="number" value={shadow[k]} onChange={(e) => setShadow((s) => ({ ...s, [k]: Number(e.target.value) }))} className="mt-1 w-16" />
                </label>
              ))}
              <label className="text-xs text-muted-foreground">color
                <input type="color" value={shadow.color.slice(0, 7)} onChange={(e) => setShadow((s) => ({ ...s, color: e.target.value + "33" }))} className="ml-2 align-middle" />
              </label>
            </div>
            <div className="h-20 w-2/3 rounded-lg bg-white" style={{ boxShadow: boxShadow(shadow.x, shadow.y, shadow.blur, shadow.spread, shadow.color).replace("box-shadow: ", "") }} />

            <h3 className="pt-2 text-sm font-semibold">Border radius</h3>
            <div className="flex flex-wrap gap-2">
              {radius.map((r, i) => (
                <Input key={i} type="number" value={r} onChange={(e) => setRadius((prev) => prev.map((x, j) => j === i ? Number(e.target.value) : x) as [number, number, number, number])} className="w-16" />
              ))}
            </div>

            <h3 className="pt-2 text-sm font-semibold">Clip path</h3>
            <div className="flex flex-wrap gap-2">
              {CLIP_SHAPE_NAMES.map((s) => (
                <Button key={s} size="sm" variant={shape === s ? "default" : "outline"} onClick={() => setShape(s)}>{s}</Button>
              ))}
            </div>
            <div className="h-24 w-24 bg-gradient-to-br from-blue-500 to-purple-500" style={{ clipPath: clipPath(shape).replace("clip-path: ", "") }} />
          </div>

          <div className="space-y-3">
            <div className="rounded-xl border p-4">
              <div className="mb-2 flex items-center justify-between">
                <span className="text-sm font-semibold">Combined CSS</span>
                <Button size="sm" variant="outline" onClick={() => void copy(cssOutput)}>Copy all</Button>
              </div>
              <pre className="overflow-auto rounded bg-muted/30 p-3 text-xs">{cssOutput}</pre>
            </div>
            <div className="rounded-xl border p-4">
              <p className="text-sm font-medium">Contrast check</p>
              <p className="mt-1 text-xs text-muted-foreground">White text on {colorA}</p>
              <Badge variant={ratio >= 4.5 ? "secondary" : "destructive"} className="mt-2">
                {ratio.toFixed(2)}:1 — {ratio >= 4.5 ? "WCAG AA pass" : "below AA"}
              </Badge>
            </div>
          </div>
        </div>
      )}

      {tab === "palette" && (
        <div className="space-y-4 rounded-xl border p-4">
          <label className="flex items-center gap-3 text-xs text-muted-foreground">Base hue
            <input type="range" min={0} max={360} value={hue} onChange={(e) => setHue(Number(e.target.value))} className="flex-1" />
            <Badge variant="outline">{hue}°</Badge>
          </label>
          {palettes.map((p) => (
            <div key={p.name}>
              <div className="mb-2 flex items-center gap-2">
                <span className="text-sm font-medium">{p.name}</span>
                <Button size="sm" variant="ghost" onClick={() => void copy(p.colors.join(", "))}>Copy</Button>
              </div>
              <div className="flex gap-2">
                {p.colors.map((c, i) => (
                  <div key={i} className="flex-1 rounded-lg border p-2 text-center">
                    <div className="mx-auto h-16 rounded" style={{ background: c }} />
                    <code className="mt-1 block text-[10px]">{c}</code>
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      )}

      {tab === "sizes" && (
        <div className="grid gap-3 rounded-xl border p-4 sm:grid-cols-2 lg:grid-cols-3">
          {Object.entries(SOCIAL_SIZES).map(([name, s]) => (
            <div key={name} className="rounded-lg border p-3">
              <div className="text-sm font-medium">{name}</div>
              <div className="mt-1 text-lg font-semibold">{s.w} × {s.h}</div>
              <div className="text-xs text-muted-foreground">{s.note}</div>
              <div className="mt-2 rounded bg-muted/30 p-2 text-[10px]">
                {s.w}×{s.h}px · {(s.w / s.h).toFixed(3)} ratio
              </div>
              <Button size="sm" variant="outline" className="mt-2" onClick={() => void copy(`${s.w}x${s.h}`)}>Copy size</Button>
            </div>
          ))}
        </div>
      )}

      {tab === "mockup" && (
        <div className="space-y-3 rounded-xl border p-4">
          <div className="flex flex-wrap gap-2">
            {Object.entries(MOCKUP_FRAMES).map(([id, f]) => (
              <Button key={id} size="sm" variant={frame === id ? "default" : "outline"} onClick={() => setFrame(id)}>{f.label}</Button>
            ))}
          </div>
          <label className="block text-xs text-muted-foreground">Image URL (optional)
            <Input value={imageSrc} onChange={(e) => setImageSrc(e.target.value)} placeholder="https://… or your-image.png" className="mt-1" />
          </label>
          <div className="max-w-md">
            <div className="rounded bg-muted/40 p-4" dangerouslySetInnerHTML={{ __html: mockupHtml(frame, imageSrc) }} />
          </div>
          <div className="flex flex-wrap gap-2">
            <Button size="sm" variant="outline" onClick={() => void copy(MOCKUP_FRAMES[frame].css)}>Copy CSS</Button>
            <Button size="sm" variant="outline" onClick={() => void copy(mockupHtml(frame, imageSrc))}>Copy HTML</Button>
          </div>
          <pre className="overflow-auto rounded bg-muted/30 p-3 text-xs">{MOCKUP_FRAMES[frame].css}</pre>
        </div>
      )}

      {tab === "svg" && (
        <div className="grid gap-5 md:grid-cols-2">
          <div className="space-y-3 rounded-xl border p-4">
            <div className="flex flex-wrap gap-2">
              {["rounded-square", "circle", "gradient"].map((k) => (
                <Button key={k} size="sm" variant={svgKind === k ? "default" : "outline"} onClick={() => setSvgKind(k)}>{k}</Button>
              ))}
            </div>
            <div className="flex flex-wrap items-end gap-3">
              <label className="text-xs text-muted-foreground">Size
                <Input type="number" min={16} max={2048} value={svgSize} onChange={(e) => setSvgSize(Number(e.target.value))} className="mt-1 w-28" />
              </label>
              <label className="text-xs text-muted-foreground">Color
                <input type="color" value={svgColor} onChange={(e) => setSvgColor(e.target.value)} className="ml-2 align-middle" />
              </label>
              <label className="text-xs text-muted-foreground">Label
                <Input value={svgLabel} maxLength={4} onChange={(e) => setSvgLabel(e.target.value)} className="mt-1 w-24" />
              </label>
            </div>
            <div className="flex flex-wrap gap-2">
              <Button size="sm" variant="outline" onClick={() => void copy(svg)}>Copy SVG</Button>
              <Button size="sm" onClick={() => download(svg, `icon-${svgSize}.svg`, "image/svg+xml")}>Download SVG</Button>
            </div>
          </div>
          <div className="rounded-xl border p-4">
            <p className="mb-2 text-sm font-medium">Preview</p>
            <div className="flex h-48 items-center justify-center rounded bg-muted/30" dangerouslySetInnerHTML={{ __html: svg.replace(`width="${svgSize}" height="${svgSize}"`, 'width="160" height="160"') }} />
            <pre className="mt-3 max-h-40 overflow-auto rounded bg-muted/30 p-3 text-[10px]">{svg}</pre>
          </div>
        </div>
      )}
    </div>
  );
}
