/**
 * Self-contained HTML → PNG using an SVG <foreignObject> and canvas.
 *
 * This module only touches the DOM when `htmlToPng()` is called; importing it
 * in a node test is safe. JavaScript, external images, remote fonts and
 * iframes are deliberately not supported and produce warnings.
 */

import { fail, ok, type ToolOutcome } from "./types";

export interface HtmlToPngOptions {
  width?: number;
  height?: number;
  scale?: number;
  background?: string;
}

export interface HtmlToPngResult {
  blob: Blob;
  warnings: string[];
  width: number;
  height: number;
}

function escapeXml(text: string): string {
  return text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

/** Collect honest warnings about constructs the foreignObject cannot render. */
export function htmlWarnings(html: string): string[] {
  const warnings: string[] = [];
  if (/<script\b/i.test(html)) warnings.push("Scripts are not executed — the snapshot shows markup and CSS only.");
  if (/\b(?:src|href)\s*=\s*["'](?:https?:)?\/\//i.test(html) || /url\(\s*["']?(?:https?:)?\/\//i.test(html)) {
    warnings.push("External images, fonts or CSS are not loaded. Use inline data URLs or embedded CSS.");
  }
  if (/<iframe\b|<form\b|<input\b|<select\b/i.test(html)) {
    warnings.push("iframes and form controls may render blank inside a foreignObject.");
  }
  if (/@import\b/i.test(html)) warnings.push("@import rules are not fetched — inline your CSS instead.");
  return warnings;
}

/** Render pasted HTML to a PNG Blob in the browser. */
export async function htmlToPng(
  html: string,
  options: HtmlToPngOptions = {}
): Promise<ToolOutcome<HtmlToPngResult>> {
  if (!html.trim()) return fail("Paste some HTML first.");
  if (typeof document === "undefined" || typeof Image === "undefined") {
    return fail("Rendering needs a browser with canvas and Image support.");
  }
  const width = Math.min(4096, Math.max(1, Math.floor(options.width ?? 800)));
  const height = Math.min(4096, Math.max(1, Math.floor(options.height ?? 600)));
  const scale = Math.min(3, Math.max(1, options.scale ?? 1));
  if (width * scale > 4096 || height * scale > 4096) {
    return fail("The output would exceed 4096 px — reduce the size or scale.");
  }
  const svg =
    `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}">` +
    `<foreignObject width="100%" height="100%">` +
    `<div xmlns="http://www.w3.org/1999/xhtml" style="width:${width}px;height:${height}px;background:${escapeXml(
      options.background ?? "#ffffff"
    )};box-sizing:border-box;">${html}</div>` +
    `</foreignObject></svg>`;

  try {
    const url = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
    const image = new Image();
    await new Promise<void>((resolve, reject) => {
      image.onload = () => resolve();
      image.onerror = () => reject(new Error("The SVG snapshot could not be decoded."));
      image.src = url;
    });
    const canvas = document.createElement("canvas");
    canvas.width = width * scale;
    canvas.height = height * scale;
    const context = canvas.getContext("2d");
    if (!context) return fail("This browser did not give us a 2D canvas context.");
    context.scale(scale, scale);
    context.drawImage(image, 0, 0, width, height);
    const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/png"));
    if (!blob) return fail("The canvas could not be exported as PNG.");
    return ok({ blob, warnings: htmlWarnings(html), width: canvas.width, height: canvas.height });
  } catch (error) {
    return fail(
      `The HTML could not be rendered${error instanceof Error ? ` (${error.message})` : ""}. Keep the markup self-contained.`
    );
  }
}
