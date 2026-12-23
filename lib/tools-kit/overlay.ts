/**
 * Text drawn onto a canvas: caption blocks, watermarks, and the recorder glue.
 *
 * The wrap helper takes a measuring function instead of touching the canvas,
 * so the layout logic can be tested without a DOM.
 */

/** Greedy wrap by measured width, honouring explicit newlines. */
export function wrapTextLines(text: string, maxWidth: number, measure: (line: string) => number): string[] {
  const lines: string[] = [];
  // A word wider than the box still has to go somewhere: cut it at the widest prefix that fits.
  const emit = (line: string): void => {
    let rest = line;
    while (measure(rest) > maxWidth && rest.length > 1) {
      let cut = rest.length - 1;
      while (cut > 1 && measure(rest.slice(0, cut)) > maxWidth) cut -= 1;
      lines.push(rest.slice(0, cut));
      rest = rest.slice(cut);
    }
    if (rest.trim()) lines.push(rest);
  };
  for (const paragraph of text.split("\n")) {
    const words = paragraph.split(/(\s+)/).filter((part) => part !== "");
    let current = "";
    for (const word of words) {
      const candidate = current + word;
      if (current && measure(candidate) > maxWidth) {
        emit(current.trimEnd());
        current = word.trimStart();
      } else {
        current = candidate;
      }
    }
    emit(current.trimEnd());
  }
  return lines;
}

export type CaptionOptions = {
  fontSize: number;
  color?: string;
  background?: string;
  /** Distance from the bottom edge as a ratio of height, 0–0.5. */
  bottomRatio?: number;
  maxLines?: number;
  padding?: number;
};

/** Draw a centred caption block near the bottom of the frame. */
export function drawCaption(ctx: CanvasRenderingContext2D, text: string, width: number, height: number, options: CaptionOptions): number {
  const fontSize = Math.max(10, options.fontSize);
  const padding = options.padding ?? Math.round(fontSize * 0.45);
  const maxLines = options.maxLines ?? 3;
  ctx.font = `600 ${fontSize}px ui-sans-serif, system-ui, sans-serif`;
  ctx.textAlign = "center";
  ctx.textBaseline = "top";
  const lines = wrapTextLines(text, width * 0.86, (line) => ctx.measureText(line).width).slice(0, maxLines);
  if (!lines.length) return 0;
  const lineHeight = Math.round(fontSize * 1.3);
  const boxHeight = lines.length * lineHeight + padding * 2;
  const bottom = height - Math.round(height * (options.bottomRatio ?? 0.08));
  const top = bottom - boxHeight;
  const widest = Math.max(...lines.map((line) => ctx.measureText(line).width));
  const boxWidth = Math.min(width * 0.94, widest + padding * 2);

  if (options.background !== "none") {
    ctx.fillStyle = options.background ?? "rgba(0,0,0,0.55)";
    ctx.fillRect((width - boxWidth) / 2, top, boxWidth, boxHeight);
  }
  ctx.fillStyle = options.color ?? "#ffffff";
  lines.forEach((line, index) => {
    ctx.fillText(line, width / 2, top + padding + index * lineHeight);
  });
  return boxHeight;
}

export type WatermarkOptions = {
  fontSize: number;
  color?: string;
  opacity?: number;
  /** Padding from the chosen corner, in pixels. */
  margin?: number;
  position?: "top-left" | "top-right" | "bottom-left" | "bottom-right" | "center";
};

/** Draw one line of text in a corner, with a soft shadow so it reads on any picture. */
export function drawWatermark(ctx: CanvasRenderingContext2D, text: string, width: number, height: number, options: WatermarkOptions): void {
  const fontSize = Math.max(10, options.fontSize);
  const margin = options.margin ?? Math.round(width * 0.03);
  ctx.save();
  ctx.globalAlpha = Math.min(1, Math.max(0.05, options.opacity ?? 0.7));
  ctx.font = `700 ${fontSize}px ui-sans-serif, system-ui, sans-serif`;
  ctx.fillStyle = options.color ?? "#ffffff";
  ctx.shadowColor = "rgba(0,0,0,0.65)";
  ctx.shadowBlur = Math.round(fontSize * 0.35);
  const position = options.position ?? "bottom-right";
  const textWidth = ctx.measureText(text).width;
  let x = width - margin - textWidth;
  let y = height - margin - fontSize;
  ctx.textAlign = "left";
  ctx.textBaseline = "alphabetic";
  if (position === "top-left" || position === "bottom-left") x = margin;
  if (position === "top-left" || position === "top-right") y = margin + fontSize;
  if (position === "center") {
    x = (width - textWidth) / 2;
    y = height / 2 + fontSize / 2;
  }
  ctx.fillText(text, x, y);
  ctx.restore();
}

/** First container the browser will actually record. */
export function pickVideoMime(): string {
  const candidates = ["video/webm;codecs=vp9", "video/webm;codecs=vp8", "video/webm", "video/mp4"];
  if (typeof MediaRecorder === "undefined") return "";
  for (const candidate of candidates) {
    if (MediaRecorder.isTypeSupported(candidate)) return candidate;
  }
  return "";
}

export type Recording = {
  mime: string;
  stop: () => Promise<Blob>;
};

/**
 * Start recording a canvas, optionally mixing the audio of a video element.
 * `drawFrame` is called on every animation frame, so the caller owns the picture.
 */
export function startCanvasRecording(
  canvas: HTMLCanvasElement,
  audio: HTMLMediaElement | null,
  options: { fps?: number; videoBitsPerSecond?: number } = {},
): Recording {
  const mime = pickVideoMime();
  if (!mime) throw new Error("这个浏览器不支持录制画布（MediaRecorder 不可用）。");
  const stream = canvas.captureStream(options.fps ?? 30);
  if (audio) {
    try {
      const source = (audio as HTMLMediaElement & { captureStream?: () => MediaStream }).captureStream?.();
      const track = source?.getAudioTracks()[0];
      if (track) stream.addTrack(track);
    } catch {
      // Audio capture is optional: the picture track still records.
    }
  }
  const recorder = new MediaRecorder(stream, {
    mimeType: mime,
    videoBitsPerSecond: options.videoBitsPerSecond ?? 6_000_000,
  });
  const chunks: BlobPart[] = [];
  recorder.ondataavailable = (event) => {
    if (event.data.size) chunks.push(event.data);
  };
  recorder.start(1000);

  return {
    mime,
    stop: () =>
      new Promise<Blob>((resolve) => {
        recorder.onstop = () => {
          for (const track of stream.getTracks()) track.stop();
          resolve(new Blob(chunks, { type: mime }));
        };
        if (recorder.state === "inactive") recorder.onstop?.(new Event("stop"));
        else recorder.stop();
      }),
  };
}

/** Extension that matches what the recorder produced. */
export function extensionForMime(mime: string): string {
  if (mime.includes("mp4")) return "mp4";
  if (mime.includes("webm")) return "webm";
  return "bin";
}
