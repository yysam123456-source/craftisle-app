/**
 * Animated image conversion through the existing ffmpeg.wasm build.
 *
 * 🔴 Honest cost, stated on all five pages that use this module: the core is
 * ~6.9 MB brotli (30.7 MB wasm) and is fetched the first time anyone converts
 * an animated file. It runs locally — nothing is uploaded — but it is 10–100x
 * slower than a native Canvas path and there is no audio track in this format.
 *
 * Codecs verified in the bundled @ffmpeg/core build (2026-12-20):
 *   libwebp_anim ✅  ANMF ✅  APNG muxer/demuxer ✅  GIF demuxer/encoder ✅
 *   libaom ❌  libsvtav1 ❌  (so no AVIF — animated-avif-converter is deferred)
 */

import { fail, ok, type ToolOutcome } from "./types";

export const ANIM_LIMITS = {
  /** Per-file ceiling. */
  maxBytes: 30 * 1024 * 1024,
  /** Frame ceiling for the frames → WebP path. */
  maxFrames: 120,
  /** The engine download, quoted on the pages so the number is not invented twice. */
  engineBytes: 6.9 * 1024 * 1024,
} as const;

export type AnimFrom = "gif" | "apng" | "webp" | "frames";
export type AnimTo = "webp" | "apng" | "gif";

export interface ConvertAnimatedInput {
  files: File[];
  from: AnimFrom;
  to: AnimTo;
  /** Frames per second for the frames → WebP path. Defaults to 10. */
  fps?: number;
  /** 0 = loop forever. */
  loop?: number;
  onProgress?: (pct: number) => void;
}

export interface ConvertAnimatedResult {
  blob: Blob;
  filename: string;
  /** Size of the engine the run needed, for the "you just downloaded 7 MB" note. */
  engineBytes: number;
}

const EXT: Record<AnimFrom, string> = { gif: "gif", apng: "apng", webp: "webp", frames: "png" };
const OUT_MIME: Record<AnimTo, string> = {
  webp: "image/webp",
  apng: "image/apng",
  gif: "image/gif",
};

/**
 * Build the ffmpeg argument list.
 *
 * Exported separately so the argument strings can be unit-tested without
 * loading the wasm core (the tests assert the exact arrays).
 */
export function buildAnimArgs(input: {
  from: AnimFrom;
  to: AnimTo;
  frameCount?: number;
  fps?: number;
  loop?: number;
}): { args: string[]; outName: string } {
  const fps = input.fps && input.fps > 0 ? input.fps : 10;
  const loop = input.loop === undefined ? 0 : Math.max(0, Math.round(input.loop));

  const baseInput =
    input.from === "frames"
      ? ["-framerate", String(fps), "-i", "fr%04d.png"]
      : ["-i", `in0.${EXT[input.from]}`];

  if (input.to === "webp") {
    return {
      args: [
        ...baseInput,
        "-c:v",
        "libwebp_anim",
        "-loop",
        String(loop),
        "-q:v",
        "80",
        "-pix_fmt",
        "yuva420p",
      ],
      outName: "out.webp",
    };
  }

  if (input.to === "apng") {
    // `-plays` is understood by the APNG muxer; 0 means loop forever.
    return {
      args: [...baseInput, "-c:v", "apng", "-plays", String(loop), "-pix_fmt", "rgba"],
      outName: "out.apng",
    };
  }

  // GIF through the two-pass palette chain to keep banding down.
  return {
    args: [
      ...baseInput,
      "-vf",
      "split[s0][s1];[s0]palettegen=stats_mode=diff[p];[s1][p]paletteuse=dither=bayer",
      "-loop",
      String(loop),
    ],
    outName: "out.gif",
  };
}

/** Convert an animated image (or a frame sequence) with ffmpeg.wasm. */
export async function convertAnimated(input: ConvertAnimatedInput): Promise<ToolOutcome<ConvertAnimatedResult>> {
  const { files, from, to } = input;

  if (files.length === 0) return fail("Add the file you want to convert.");
  if (from === "frames") {
    if (files.length < 2) return fail("An animation needs at least two frames.");
    if (files.length > ANIM_LIMITS.maxFrames) {
      return fail(
        `This build converts at most ${ANIM_LIMITS.maxFrames} frames at a time — ${files.length} were selected. Split the animation into parts.`
      );
    }
  } else if (files.length > 1) {
    return fail(`Converting from ${from} takes exactly one input file.`);
  }

  const tooBig = files.find((file) => file.size > ANIM_LIMITS.maxBytes);
  if (tooBig) {
    return fail(
      `"${tooBig.name}" is above the ${Math.round(ANIM_LIMITS.maxBytes / (1024 * 1024))} MB limit for this tool.`
    );
  }

  const { args, outName } = buildAnimArgs({
    from,
    to,
    frameCount: files.length,
    fps: input.fps,
    loop: input.loop,
  });

  try {
    const { ffmpegRun } = await import("@/lib/engines/ffmpeg");

    if (from === "frames") {
      // The frame sequence is written as fr0000.png … so the image2 demuxer can
      // walk it with one -i pattern argument.
      const extraInputs = await Promise.all(
        files.map(async (file, index) => ({
          name: `fr${String(index).padStart(4, "0")}.png`,
          data: new Uint8Array(await file.arrayBuffer()),
        }))
      );
      const result = await ffmpegRun({
        files: [],
        extraInputs,
        args,
        outName,
        outMime: OUT_MIME[to],
        onProgress: input.onProgress,
      });
      return ok({ ...result, engineBytes: ANIM_LIMITS.engineBytes });
    }

    const result = await ffmpegRun({
      files,
      args,
      outName,
      outMime: OUT_MIME[to],
      onProgress: input.onProgress,
    });
    return ok({ ...result, engineBytes: ANIM_LIMITS.engineBytes });
  } catch (error) {
    const detail = error instanceof Error ? error.message : "";
    return fail(
      `The conversion engine could not finish${detail ? ` (${detail})` : ""}. ` +
        `The first conversion downloads about 7 MB of WebAssembly, so this is usually a blocked or offline network — ` +
        `try again, or use the APNG and GIF tools on this site, which run without the engine.`
    );
  }
}

/** Human label for the "about 7 MB" notice. */
export function engineNotice(): string {
  return `The first conversion downloads about ${Math.round(ANIM_LIMITS.engineBytes / (1024 * 1024))} MB of ffmpeg WebAssembly once, then runs locally. Nothing is uploaded.`;
}

/** Extension for a target format. */
export function outputExtension(to: AnimTo): string {
  return to === "apng" ? "apng" : to;
}
