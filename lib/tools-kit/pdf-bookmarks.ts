/**
 * Read and write PDF bookmarks (the document outline).
 *
 * pdf-lib has no outline API, so the tree is walked and built by hand: /Outlines
 * is a linked list of items, each with /Title, /Parent, /Prev, /Next and a /Dest
 * that points at a page. Flat, one level — which is what "add a bookmark" means
 * for a report, and what every viewer renders without surprises.
 */

import {
  PDFArray,
  PDFDict,
  PDFDocument,
  PDFName,
  PDFNumber,
  PDFRef,
  PDFString,
} from "pdf-lib";

export interface Bookmark {
  title: string;
  /** 1-based page number, or null when the destination is not a page. */
  page: number | null;
}

export interface BookmarkEntry {
  title: string;
  /** 1-based; clamped into range. */
  page: number;
}

/** Every top-level bookmark, in document order. */
export async function readBookmarks(bytes: Uint8Array): Promise<Bookmark[]> {
  const doc = await PDFDocument.load(bytes, { ignoreEncryption: true });
  const pageRefs = doc.getPages().map((page) => page.ref);
  const outlines = doc.catalog.lookupMaybe(PDFName.of("Outlines"), PDFDict);
  if (!outlines) return [];

  const bookmarks: Bookmark[] = [];
  let item = outlines.lookupMaybe(PDFName.of("First"), PDFDict);
  let guard = 0;
  while (item && guard < 5000) {
    guard += 1;
    const title = item.lookupMaybe(PDFName.of("Title"), PDFString)?.decodeText() ?? "";
    bookmarks.push({ title: title.trim(), page: destinationPage(item, pageRefs) });
    item = item.lookupMaybe(PDFName.of("Next"), PDFDict);
  }
  return bookmarks;
}

/**
 * Replace the outline with a flat list. An empty list removes it, because an
 * /Outlines dictionary with no items makes some viewers show a broken panel.
 */
export async function writeBookmarks(source: Uint8Array, entries: BookmarkEntry[]): Promise<Uint8Array> {
  const doc = await PDFDocument.load(source, { ignoreEncryption: true });
  const pages = doc.getPages();
  const context = doc.context;

  if (entries.length === 0) {
    doc.catalog.delete(PDFName.of("Outlines"));
    return new Uint8Array(await doc.save());
  }

  const outlinesRef = context.nextRef();
  const itemRefs: PDFRef[] = [];
  const clamped = entries.map((entry) => {
    const page = Math.min(Math.max(Math.round(entry.page), 1), pages.length);
    return { title: entry.title.trim() || `Page ${page}`, page };
  });

  // Every ref is reserved before any dictionary is written: a /Next pointing at
  // a ref that does not exist yet is `undefined`, and pdf-lib only fails at save
  // time, far from the line that caused it.
  for (let index = 0; index < clamped.length; index += 1) itemRefs.push(context.nextRef());

  for (let index = 0; index < clamped.length; index += 1) {
    const pageRef = pages[clamped[index].page - 1].ref;
    const dict = context.obj({
      Title: PDFString.of(clamped[index].title),
      Parent: outlinesRef,
      Dest: context.obj([pageRef, PDFName.of("Fit")]),
    });
    if (index > 0) dict.set(PDFName.of("Prev"), itemRefs[index - 1]);
    if (index < clamped.length - 1) dict.set(PDFName.of("Next"), itemRefs[index + 1]);
    context.assign(itemRefs[index], dict);
  }

  const outlines = context.obj({
    Type: PDFName.of("Outlines"),
    First: itemRefs[0],
    Last: itemRefs[itemRefs.length - 1],
    Count: PDFNumber.of(clamped.length),
  });
  context.assign(outlinesRef, outlines);
  doc.catalog.set(PDFName.of("Outlines"), outlinesRef);

  // PageMode tells the reader to show the panel on open; without it the
  // bookmarks exist but stay hidden behind a click.
  doc.catalog.set(PDFName.of("PageMode"), PDFName.of("UseOutlines"));

  return new Uint8Array(await doc.save());
}

/** "Title | 3" per line; bare numbers get a default title. */
export function parseBookmarkSpec(input: string): BookmarkEntry[] {
  const entries: BookmarkEntry[] = [];
  for (const rawLine of input.split(/\r?\n/)) {
    const line = rawLine.trim();
    if (line === "" || line.startsWith("#")) continue;
    const parts = line.split("|").map((part) => part.trim());
    if (parts.length === 1) {
      const page = Number(parts[0]);
      if (!Number.isInteger(page) || page < 1) throw new Error(`「${line}」看不出是页码，写成「标题 | 页码」。`);
      entries.push({ title: `Page ${page}`, page });
      continue;
    }
    const page = Number(parts[parts.length - 1]);
    if (!Number.isInteger(page) || page < 1) throw new Error(`「${line}」的页码不是正整数。`);
    const title = parts.slice(0, -1).join(" | ").trim();
    if (title === "") throw new Error(`「${line}」没有标题。`);
    entries.push({ title, page });
  }
  if (entries.length === 0) throw new Error("没有解析到任何书签，每行写「标题 | 页码」。");
  return entries;
}

/** Markdown list, which is what people paste into notes. */
export function bookmarksToMarkdown(bookmarks: Bookmark[]): string {
  if (bookmarks.length === 0) return "这份 PDF 没有书签。";
  return bookmarks.map((item) => `- ${item.title}${item.page ? `（第 ${item.page} 页）` : ""}`).join("\n");
}

function destinationPage(item: PDFDict, pageRefs: PDFRef[]): number | null {
  const direct = item.lookupMaybe(PDFName.of("Dest"), PDFArray);
  const viaAction = item.lookupMaybe(PDFName.of("A"), PDFDict)?.lookupMaybe(PDFName.of("D"), PDFArray);
  const array = direct ?? viaAction;
  if (!array || array.size() === 0) return null;
  const target = array.get(0);
  if (!(target instanceof PDFRef)) return null;
  const index = pageRefs.findIndex((ref) => ref.toString() === target.toString());
  return index >= 0 ? index + 1 : null;
}
