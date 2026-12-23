"use client";

/** ABC notation → engraved PDF page. */

import { NotationStudio } from "@/components/tools/NotationStudio";

export default function AbcNotationToPdfConverterTool() {
  return <NotationStudio kind="abc" exports={["pdf", "png"]} />;
}
