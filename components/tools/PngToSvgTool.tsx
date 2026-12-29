import { useCallback, useEffect, useRef, useState, type ChangeEvent } from "react";
import { useIncomingFile, fileAsChangeEvent } from "@/lib/file-store/use-incoming-file";
import {
  DEFAULT_PNG_TO_SVG_OPTIONS,
  traceImageDataToSvg,
  type PngToSvgOptions,
  type RasterImageData,
} from "@/lib/tools-kit/png-to-svg";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { toast } from "sonner";
import { ExternalLink, Copy, Download, Trash2, Upload, FileImage, ShieldCheck } from "lucide-react";

const ACCEPTED = ["image/png", "image/jpeg", "image/webp", "image/gif"];
const MAX_TRACING_SIDE = 1024;
const AI_DEMO_URL = "https://huggingface.co/spaces/akhaliq/Unlimited-SVG-ZeroGPU";

function readAsImageData(file: File): Promise<{ imageData: RasterImageData; downscaled: boolean }> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error("Could not read this file"));
    reader.onload = () => {
      const image = new Image();
      image.onerror = () => reject(new Error("Could not decode this image"));
      image.onload = () => {
        const scale = Math.min(1, MAX_TRACING_SIDE / Math.max(image.width, image.height));
        const width = Math.max(1, Math.round(image.width * scale));
        const height = Math.max(1, Math.round(image.height * scale));
        const canvas = document.createElement("canvas");
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext("2d", { willReadFrequently: true });
        if (!ctx) return reject(new Error("Canvas 2D is unavailable"));
        ctx.drawImage(image, 0, 0, width, height);
        resolve({ imageData: ctx.getImageData(0, 0, width, height), downscaled: scale < 1 });
      };
      image.src = String(reader.result || "");
    };
    reader.readAsDataURL(file);
  });
}

export default function PngToSvgTool() {
  const [options, setOptions] = useState<PngToSvgOptions>(DEFAULT_PNG_TO_SVG_OPTIONS);
  const [sourceName, setSourceName] = useState("");
  const [svgMarkup, setSvgMarkup] = useState("");
  const [status, setStatus] = useState("");
  const [downscaled, setDownscaled] = useState(false);
  const sourceRef = useRef<RasterImageData | null>(null);

  const runTrace = useCallback((opts: PngToSvgOptions) => {
    const imageData = sourceRef.current;
    if (!imageData) return;
    setStatus("Tracing vector paths in your browser…");
    // Yield one frame so the status text is visible before synchronous tracing.
    setTimeout(() => {
      try {
        const svg = traceImageDataToSvg(imageData, opts);
        setSvgMarkup(svg);
        setStatus(`${svg.match(/<path\b/gi)?.length ?? 0} vector paths generated locally`);
      } catch (err) {
        setSvgMarkup("");
        setStatus("");
        toast.error(err instanceof Error ? err.message : "Tracing failed");
      }
    }, 0);
  }, []);

  const handleFileChange = useCallback(async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;
    if (!ACCEPTED.includes(file.type) && !/\.(png|jpe?g|webp|gif)$/i.test(file.name)) {
      toast.error("Please upload a PNG, JPG, WebP or GIF image");
      event.target.value = "";
      return;
    }
    try {
      const { imageData, downscaled: wasDownscaled } = await readAsImageData(file);
      sourceRef.current = imageData;
      setSourceName(file.name);
      setDownscaled(wasDownscaled);
      runTrace(options);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not read this image");
    }
    event.target.value = "";
  }, [options, runTrace]);

  useEffect(() => {
    if (sourceRef.current) runTrace(options);
  }, [options, runTrace]);

  useIncomingFile((file) => {
    void handleFileChange(fileAsChangeEvent(file));
  });

  const copySvg = async () => {
    if (!svgMarkup) return;
    try {
      await navigator.clipboard.writeText(svgMarkup);
      toast.success("SVG copied");
    } catch {
      toast.error("Copy failed");
    }
  };

  const downloadSvg = () => {
    if (!svgMarkup) return;
    const blob = new Blob([svgMarkup], { type: "image/svg+xml;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${sourceName.replace(/\.[^.]+$/, "") || "image"}.svg`;
    a.click();
    URL.revokeObjectURL(url);
    toast.success("SVG downloaded");
  };

  const clearAll = () => {
    sourceRef.current = null;
    setSourceName("");
    setSvgMarkup("");
    setStatus("");
    setDownscaled(false);
  };

  const setOption = (key: keyof PngToSvgOptions, value: number) =>
    setOptions((prev) => ({ ...prev, [key]: value }));

  return (
    <div className="space-y-6 animate-in fade-in slide-in-from-bottom-4 duration-500">
      <Alert>
        <ShieldCheck className="h-4 w-4" />
        <AlertTitle>Runs locally — no upload</AlertTitle>
        <AlertDescription>
          Tracing runs in your browser with Canvas and JavaScript and outputs editable SVG paths
          (no embedded bitmap). Images over {MAX_TRACING_SIDE}px are downscaled before tracing.
        </AlertDescription>
      </Alert>

      <div className="grid gap-6 lg:grid-cols-2">
        <div className="space-y-6">
          <Card>
            <CardHeader><CardTitle className="text-base">Upload image</CardTitle></CardHeader>
            <CardContent>
              <label className="flex min-h-40 cursor-pointer flex-col items-center justify-center rounded-xl border-2 border-dashed bg-muted/30 p-8 transition-colors hover:bg-muted/50">
                <Upload className="mb-4 h-10 w-10 text-muted-foreground" />
                <p className="text-sm text-muted-foreground">Click or drop PNG / JPG / WebP / GIF</p>
                <p className="mt-1 text-xs text-muted-foreground/60">Traced into real vector paths on your device</p>
                <input type="file" accept={ACCEPTED.join(",")} onChange={handleFileChange} className="sr-only" />
              </label>
            </CardContent>
          </Card>

          <Card>
            <CardHeader><CardTitle className="text-base">Tracing settings</CardTitle></CardHeader>
            <CardContent className="space-y-4">
              <label className="block text-sm">
                <span className="flex justify-between">Colors <b>{options.numberOfColors}</b></span>
                <input type="range" min={2} max={64} step={2} value={options.numberOfColors}
                  onChange={(e) => setOption("numberOfColors", Number(e.target.value))} className="w-full" />
              </label>
              <label className="block text-sm">
                <span className="flex justify-between">Corner threshold <b>{options.cornerThreshold}</b></span>
                <input type="range" min={0} max={10} step={1} value={options.cornerThreshold}
                  onChange={(e) => setOption("cornerThreshold", Number(e.target.value))} className="w-full" />
              </label>
              <label className="block text-sm">
                <span className="flex justify-between">Blur radius <b>{options.blurRadius}</b></span>
                <input type="range" min={0} max={5} step={1} value={options.blurRadius}
                  onChange={(e) => setOption("blurRadius", Number(e.target.value))} className="w-full" />
              </label>
              <label className="block text-sm">
                <span className="flex justify-between">Path precision (min edge length) <b>{options.pathPrecision}</b></span>
                <input type="range" min={1} max={30} step={1} value={options.pathPrecision}
                  onChange={(e) => setOption("pathPrecision", Number(e.target.value))} className="w-full" />
              </label>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0">
              <CardTitle className="text-base">SVG source</CardTitle>
              <div className="flex gap-2">
                <Button variant="outline" size="sm" onClick={copySvg} disabled={!svgMarkup}><Copy className="mr-2 h-4 w-4" />Copy</Button>
                <Button variant="outline" size="sm" onClick={clearAll} disabled={!sourceName}><Trash2 className="mr-2 h-4 w-4" />Clear</Button>
              </div>
            </CardHeader>
            <CardContent>
              <Textarea value={svgMarkup} readOnly placeholder="Vector SVG source appears here" className="min-h-[240px] font-mono text-xs" />
            </CardContent>
          </Card>
        </div>

        <div className="space-y-6">
          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0">
              <CardTitle className="text-base">Vector preview</CardTitle>
              <Button size="sm" onClick={downloadSvg} disabled={!svgMarkup}><Download className="mr-2 h-4 w-4" />Download .svg</Button>
            </CardHeader>
            <CardContent className="flex min-h-[420px] items-center justify-center bg-muted/20 p-6">
              {svgMarkup ? (
                <img src={`data:image/svg+xml;charset=utf-8,${encodeURIComponent(svgMarkup)}`}
                  alt="Traced vector SVG preview" className="max-h-[600px] max-w-full object-contain" />
              ) : (
                <div className="text-center text-muted-foreground">
                  <FileImage className="mx-auto mb-2 h-12 w-12 opacity-20" />
                  <p>Waiting for an image</p>
                </div>
              )}
            </CardContent>
          </Card>

          {status && (
            <Alert>
              <FileImage className="h-4 w-4" />
              <AlertTitle>{sourceName}</AlertTitle>
              <AlertDescription>{status}{downscaled ? " (downscaled to 1024px for tracing)" : ""}</AlertDescription>
            </Alert>
          )}

          <Card>
            <CardHeader><CardTitle className="text-base">Want AI semantic layers instead?</CardTitle></CardHeader>
            <CardContent className="space-y-3 text-sm text-muted-foreground">
              <p>
                Local tracing quantizes colors into layered paths and works on your device. For
                understanding-first redrawing with named semantic layers (charts, CAD, floor plans),
                try Baidu&apos;s open-source <b>Unlimited SVG</b> demo.
              </p>
              <p className="text-xs">
                <b>Third-party notice:</b> the link below leaves Craftisle and uploads your image to
                Hugging Face Spaces; it may require a HF account and queueing. It is not covered by
                the local no-upload guarantee above.
              </p>
              <a href={AI_DEMO_URL} target="_blank" rel="noopener noreferrer"
                className="inline-flex h-9 items-center justify-center rounded-md border border-input bg-background px-4 text-sm font-medium hover:bg-accent">
                Try Unlimited SVG on Hugging Face <ExternalLink className="ml-2 h-4 w-4" />
              </a>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
