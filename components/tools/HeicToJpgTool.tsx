"use client";

/** /heic-to-jpg — the shared HEIC converter pinned to JPEG output. */
import HeicConverterTool from "@/components/tools/HeicConverterTool";

export default function HeicToJpgTool() {
  return <HeicConverterTool target="jpeg" />;
}
