"use client";

/** ABC notation → PNG or SVG engraving. */

import { NotationStudio } from "@/components/tools/NotationStudio";

export default function AbcNotationToImageConverterTool() {
  return <NotationStudio kind="abc" exports={["png", "svg"]} />;
}
