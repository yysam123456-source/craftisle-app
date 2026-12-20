"use client";

/**
 * Animated WebP to GIF — goes through the palettegen / paletteuse filter chain
 * so the 256-colour quantisation bands less.
 */

import { FileDropShell } from "@/components/tools/shells/FileDropShell";
import { AnimFfmpegRunner } from "@/components/tools/image/AnimFfmpegRunner";
import { MAX_BYTES } from "@/lib/tools-kit/types";

export default function AnimatedWebpToGifConverterTool() {
  return (
    <FileDropShell
      accept=".webp,image/webp"
      maxBytes={MAX_BYTES.image}
      instructions="Drop one animated WebP. It is converted to a looping GIF here; a two-pass palette filter keeps the colour banding down."
      renderResult={(files, { clear }) => (
        <AnimFfmpegRunner
          files={files}
          clear={clear}
          from="webp"
          to="gif"
          fallbackHint="If the engine will not load, the GIF encoder behind the APNG to GIF converter needs no engine."
        />
      )}
    />
  );
}
