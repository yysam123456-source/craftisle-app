"use client";

/** MusicXML → engraved PDF page. */

import { NotationStudio } from "@/components/tools/NotationStudio";

export default function MusicxmlToPdfConverterTool() {
  return <NotationStudio kind="musicxml" exports={["pdf", "png"]} />;
}
