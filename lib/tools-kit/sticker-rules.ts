/**
 * LINE animated sticker rules — the static spec check behind
 * `line-animated-sticker-checker`.
 *
 * 🔴 These numbers are transcribed from the LINE Creators Market guidelines as
 * verified on 2026-12-20 and are frozen in `LINE_RULES.asOf`. LINE can change
 * them; when it does, this table needs updating and the page says which version
 * it is checking against.
 *
 * 🔴 What it does NOT do: no content review, no artistic judgement, and no
 * pixel inspection — "all frames identical" needs a decode and is reported as
 * not checked rather than guessed from file size.
 */

export const LINE_RULES = {
  /** Guideline revision this table was transcribed from. */
  asOf: "2026-12-20",
  source: "LINE Creators Market — sticker guidelines (anonymous sticker / animated sticker)",
  modes: {
    /** Animated sticker: APNG, one side exactly 270. */
    sticker: {
      label: "Animated sticker",
      format: "APNG",
      minWidth: 270,
      maxWidth: 320,
      minHeight: 270,
      maxHeight: 270,
      /** One side must be exactly this value. */
      exactSide: 270,
      minFrames: 5,
      maxFrames: 20,
      minLoops: 1,
      maxLoops: 4,
      maxDurationMs: 4000,
      maxBytes: 1024 * 1024,
      requireAlpha: true,
    },
    /**
     * Main image: 240 x 240, and the checker expects the APNG container here
     * (that is what LINE's animated-sticker upload takes for the main image —
     * it is also the one that animates in the store preview). The chat tab
     * below is the only still PNG in this table.
     */
    "main": {
      label: "Main image",
      format: "APNG",
      minWidth: 240,
      maxWidth: 240,
      minHeight: 240,
      maxHeight: 240,
      exactSide: 240,
      minFrames: 1,
      maxFrames: 1,
      minLoops: 0,
      maxLoops: 0,
      maxDurationMs: 0,
      maxBytes: 1024 * 1024,
      requireAlpha: false,
    },
    /** Chat tab: a still 96x74 PNG. */
    "chat-tab": {
      label: "Chat tab",
      format: "PNG",
      minWidth: 96,
      maxWidth: 96,
      minHeight: 74,
      maxHeight: 74,
      exactSide: 0,
      minFrames: 1,
      maxFrames: 1,
      minLoops: 0,
      maxLoops: 0,
      maxDurationMs: 0,
      maxBytes: 1024 * 1024,
      requireAlpha: false,
    },
  },
} as const;

export type StickerMode = keyof typeof LINE_RULES.modes;

export interface StickerInfo {
  isApng: boolean;
  width: number;
  height: number;
  frames: number;
  loops: number;
  totalMs: number;
  hasAlpha: boolean;
  sizeBytes: number;
  bitDepth: number;
  interlaced: boolean;
  colorType: number;
}

export interface StickerCheck {
  id: string;
  label: string;
  ok: boolean;
  detail: string;
}

export interface StickerReport {
  mode: StickerMode;
  modeLabel: string;
  asOf: string;
  passed: boolean;
  checks: StickerCheck[];
}

const kb = (bytes: number) => `${Math.round(bytes / 1024)} KB`;

/** Run the static rule set for one mode against a file's structural info. */
export function checkSticker(info: StickerInfo, mode: StickerMode): StickerReport {
  const rules = LINE_RULES.modes[mode];
  const checks: StickerCheck[] = [];
  const push = (id: string, label: string, ok: boolean, detail: string) => {
    checks.push({ id, label, ok, detail });
  };

  push(
    "format",
    "File format",
    mode === "chat-tab" ? !info.isApng : info.isApng,
    mode === "chat-tab"
      ? info.isApng
        ? "This file is animated (APNG); the chat tab is a still PNG."
        : "Still PNG, as required for a chat tab."
      : info.isApng
        ? "Animated PNG detected."
        : "This is a plain PNG with no animation chunks (acTL)."
  );

  push(
    "bitdepth",
    "8-bit, non-interlaced",
    info.bitDepth === 8 && !info.interlaced,
    info.bitDepth === 8 && !info.interlaced
      ? "8-bit RGB/RGBA, not interlaced."
      : `Found ${info.bitDepth}-bit${info.interlaced ? ", interlaced" : ""} — LINE expects 8-bit non-interlaced files.`
  );

  push(
    "size",
    "Canvas size",
    info.width >= rules.minWidth &&
      info.width <= rules.maxWidth &&
      info.height >= rules.minHeight &&
      info.height <= rules.maxHeight,
    `${info.width} × ${info.height} (allowed ${rules.minWidth}–${rules.maxWidth} wide, ${rules.minHeight}–${rules.maxHeight} high).`
  );

  if (rules.exactSide > 0) {
    push(
      "exact-side",
      `One side exactly ${rules.exactSide} px`,
      info.width === rules.exactSide || info.height === rules.exactSide,
      `Width ${info.width}${info.width === rules.exactSide ? " ✓" : ""}, height ${info.height}${
        info.height === rules.exactSide ? " ✓" : ""
      } — at least one of them must be exactly ${rules.exactSide}.`
    );
  }

  if (mode !== "chat-tab") {
    push(
      "frames",
      "Frame count",
      info.frames >= rules.minFrames && info.frames <= rules.maxFrames,
      `${info.frames} frame(s) (allowed ${rules.minFrames}–${rules.maxFrames}).`
    );

    if (mode === "sticker") {
      push(
        "loops",
        "Loop count",
        info.loops >= rules.minLoops && info.loops <= rules.maxLoops,
        `${info.loops === 0 ? "Infinite" : info.loops} loop(s) (allowed ${rules.minLoops}–${rules.maxLoops}).`
      );
      push(
        "duration",
        "Total duration",
        info.totalMs > 0 && info.totalMs <= rules.maxDurationMs,
        `${info.totalMs} ms (maximum ${rules.maxDurationMs} ms).`
      );
    }
  }

  push(
    "bytes",
    "File size",
    info.sizeBytes <= rules.maxBytes,
    `${kb(info.sizeBytes)} (maximum ${kb(rules.maxBytes)}).`
  );

  if (rules.requireAlpha) {
    push(
      "alpha",
      "Transparent background",
      info.hasAlpha,
      info.hasAlpha
        ? "The file has an alpha channel (transparency data present)."
        : "No transparency found — an animated sticker is expected to have a transparent background."
    );
  }

  push(
    "colour-type",
    "Not palette-based",
    info.colorType !== 3,
    info.colorType === 3
      ? "This PNG uses an indexed palette; LINE expects truecolour (RGB/RGBA)."
      : `Colour type ${info.colorType} — truecolour or greyscale, not indexed.`
  );

  return {
    mode,
    modeLabel: rules.label,
    asOf: LINE_RULES.asOf,
    passed: checks.every((check) => check.ok),
    checks,
  };
}

/** The checks this tool deliberately does not perform, shown on the page. */
export const NOT_CHECKED = [
  "Content review — LINE reviews artwork themselves after you submit.",
  "Whether every frame is visually different (that needs a pixel decode, and the checker reads structure only).",
  "Colour profile or compression settings beyond what the chunk headers say.",
] as const;
