"use client";

/**
 * Animated WebP Maker — a frame sequence encoded with ffmpeg's libwebp_anim.
 */

import { FileDropShell } from "@/components/tools/shells/FileDropShell";
import { AnimFfmpegRunner } from "@/components/tools/image/AnimFfmpegRunner";
import { ANIM_LIMITS } from "@/lib/tools-kit/anim-ffmpeg";
import { MAX_BYTES } from "@/lib/tools-kit/types";

export default function AnimatedWebpMakerTool() {
  return (
    <FileDropShell
      accept="image/png,image/jpeg,image/webp"
      multiple
      maxFiles={ANIM_LIMITS.maxFrames}
      maxBytes={MAX_BYTES.image}
      instructions={`Drop up to ${ANIM_LIMITS.maxFrames} images, one per frame. They are encoded to animated WebP on this device with ffmpeg's WebAssembly build.`}
      renderResult={(files, { clear }) => (
        <AnimFfmpegRunner
          files={files}
          clear={clear}
          from="frames"
          to="webp"
          showFps
          fallbackHint="If the engine will not load, the APNG Maker and the GIF encoder on this site do the same job without it."
        />
      )}
    />
  );
}
