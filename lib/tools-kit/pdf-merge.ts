/**
 * Merge PDFs.
 *
 * The most-searched PDF operation, and the one most sites put behind an upload.
 * Joining pages is a copy: no rasterising, no re-encoding, so the output keeps
 * the original text layer, links and image quality of every source.
 */

import { PDFDocument } from "pdf-lib";

export interface MergeSource {
  name: string;
  bytes: Uint8Array;
}

export interface MergeResult {
  bytes: Uint8Array;
  pages: number;
  /** Sources that could not be read, with the reason. */
  skipped: { name: string; reason: string }[];
  /** Pages contributed by each file, in output order. */
  order: { name: string; pages: number }[];
}

export async function mergePdfs(sources: MergeSource[]): Promise<MergeResult> {
  if (sources.length === 0) throw new Error("至少放一份 PDF 进来。");

  const output = await PDFDocument.create();
  const skipped: MergeResult["skipped"] = [];
  const order: MergeResult["order"] = [];

  for (const source of sources) {
    try {
      const doc = await PDFDocument.load(source.bytes, { ignoreEncryption: true });
      const pages = await output.copyPages(doc, doc.getPageIndices());
      for (const page of pages) output.addPage(page);
      order.push({ name: source.name, pages: pages.length });
    } catch (cause) {
      skipped.push({ name: source.name, reason: (cause as Error).message });
    }
  }

  if (order.length === 0) {
    throw new Error(`没有一份能读出来：${skipped.map((item) => `${item.name}（${item.reason}）`).join("；")}`);
  }

  return {
    bytes: new Uint8Array(await output.save()),
    pages: output.getPageCount(),
    skipped,
    order,
  };
}

/** Move one item within a list, for the up/down buttons. */
export function moveItem<T>(items: T[], from: number, to: number): T[] {
  if (from === to) return items;
  if (to < 0 || to >= items.length) return items;
  const next = [...items];
  const [item] = next.splice(from, 1);
  next.splice(to, 0, item);
  return next;
}
