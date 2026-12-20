"use client";

/**
 * GIF to Animated WebP — usually a big size drop, but not guaranteed.
 */

import { FileDropShell } from "@/components/tools/shells/FileDropShell";
import { AnimFfmpegRunner } from "@/components/tools/image/AnimFfmpegRunner";
import { MAX_BYTES } from "@/lib/tools-kit/types";

export default function GifToAnimatedWebpConverterTool() {
  return (
    <FileDropShell
      accept=".gif,image/gif"
      maxBytes={MAX_BYTES.image}
      instructions="Drop one GIF. Animated WebP is usually much smaller at the same visual quality, but it depends on the content."
      renderResult={(files, { clear }) => (
        <AnimFfmpegRunner
          files={files}
          clear={clear}
          from="gif"
          to="webp"
          fallbackHint="If the engine will not load, the GIF to APNG converter works entirely without it."
        />
      )}
    />
  );
}
