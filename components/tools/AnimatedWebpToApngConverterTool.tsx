"use client";

/**
 * Animated WebP to APNG — ffmpeg's apng encoder.
 */

import { FileDropShell } from "@/components/tools/shells/FileDropShell";
import { AnimFfmpegRunner } from "@/components/tools/image/AnimFfmpegRunner";
import { MAX_BYTES } from "@/lib/tools-kit/types";

export default function AnimatedWebpToApngConverterTool() {
  return (
    <FileDropShell
      accept=".webp,image/webp"
      maxBytes={MAX_BYTES.image}
      instructions="Drop one animated WebP. The frames are re-encoded as an APNG on this device — expect a noticeably larger file."
      renderResult={(files, { clear }) => (
        <AnimFfmpegRunner
          files={files}
          clear={clear}
          from="webp"
          to="apng"
          fallbackHint="If the engine will not load, the APNG Maker can rebuild an animation from still frames without it."
        />
      )}
    />
  );
}
