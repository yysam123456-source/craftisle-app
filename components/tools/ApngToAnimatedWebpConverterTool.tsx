"use client";

/**
 * APNG to Animated WebP — ffmpeg re-muxes the frames into libwebp_anim.
 */

import { FileDropShell } from "@/components/tools/shells/FileDropShell";
import { AnimFfmpegRunner } from "@/components/tools/image/AnimFfmpegRunner";
import { MAX_BYTES } from "@/lib/tools-kit/types";

export default function ApngToAnimatedWebpConverterTool() {
  return (
    <FileDropShell
      accept=".png,.apng,image/png,image/apng"
      maxBytes={MAX_BYTES.image}
      instructions="Drop one animated PNG. Transparency, frame timing and the loop count are carried over by the encoder on this device."
      renderResult={(files, { clear }) => (
        <AnimFfmpegRunner
          files={files}
          clear={clear}
          from="apng"
          to="webp"
          fallbackHint="If the engine will not load, the APNG to GIF converter needs no engine at all."
        />
      )}
    />
  );
}
