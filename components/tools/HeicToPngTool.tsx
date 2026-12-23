"use client";

/** /heic-to-png — the shared HEIC converter pinned to PNG output. */
import HeicConverterTool from "@/components/tools/HeicConverterTool";

export default function HeicToPngTool() {
  return <HeicConverterTool target="png" />;
}
