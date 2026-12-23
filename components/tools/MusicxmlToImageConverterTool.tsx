"use client";

/** MusicXML → PNG or SVG engraving. */

import { NotationStudio } from "@/components/tools/NotationStudio";

export default function MusicxmlToImageConverterTool() {
  return <NotationStudio kind="musicxml" exports={["png", "svg"]} />;
}
