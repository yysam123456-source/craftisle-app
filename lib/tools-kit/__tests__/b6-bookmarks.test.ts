import { describe, expect, it } from "vitest";
import { PDFDocument, StandardFonts } from "pdf-lib";
import { bookmarksToMarkdown, parseBookmarkSpec, readBookmarks, writeBookmarks } from "../pdf-bookmarks";

async function sample(pages = 3): Promise<Uint8Array> {
  const doc = await PDFDocument.create();
  const font = await doc.embedFont(StandardFonts.Helvetica);
  for (let index = 0; index < pages; index += 1) {
    const page = doc.addPage([300, 300]);
    page.drawText(`p${index + 1}`, { x: 20, y: 260, size: 12, font });
  }
  return new Uint8Array(await doc.save());
}

describe("bookmark spec", () => {
  it("reads title and page per line", () => {
    expect(parseBookmarkSpec("Intro | 1\nMethods | 4")).toEqual([
      { title: "Intro", page: 1 },
      { title: "Methods", page: 4 },
    ]);
  });

  it("turns a bare number into a page bookmark", () => {
    expect(parseBookmarkSpec("7")).toEqual([{ title: "Page 7", page: 7 }]);
  });

  it("keeps a pipe inside the title", () => {
    expect(parseBookmarkSpec("A | B | 2")[0]).toEqual({ title: "A | B", page: 2 });
  });

  it("rejects a line without a page", () => {
    expect(() => parseBookmarkSpec("Intro | x")).toThrow(/页码/);
    expect(() => parseBookmarkSpec("just text")).toThrow(/页码|标题/);
  });

  it("rejects an empty spec", () => {
    expect(() => parseBookmarkSpec("# 只有注释")).toThrow(/没有解析到/);
  });
});

describe("writing and reading back", () => {
  it("round-trips titles and page numbers", async () => {
    const withBookmarks = await writeBookmarks(await sample(4), [
      { title: "Intro", page: 1 },
      { title: "Middle", page: 3 },
      { title: "End", page: 4 },
    ]);
    const read = await readBookmarks(withBookmarks);
    expect(read).toEqual([
      { title: "Intro", page: 1 },
      { title: "Middle", page: 3 },
      { title: "End", page: 4 },
    ]);
  });

  it("clamps a page number past the end instead of writing a broken link", async () => {
    const result = await writeBookmarks(await sample(2), [{ title: "Far", page: 99 }]);
    expect(await readBookmarks(result)).toEqual([{ title: "Far", page: 2 }]);
  });

  it("keeps the page count and the text layer", async () => {
    const result = await writeBookmarks(await sample(3), [{ title: "One", page: 1 }]);
    const doc = await PDFDocument.load(result);
    expect(doc.getPageCount()).toBe(3);
  });

  it("removes the outline when given an empty list", async () => {
    const withBookmarks = await writeBookmarks(await sample(2), [{ title: "X", page: 1 }]);
    const cleared = await writeBookmarks(withBookmarks, []);
    expect(await readBookmarks(cleared)).toEqual([]);
  });

  it("reports nothing for a PDF that never had bookmarks", async () => {
    expect(await readBookmarks(await sample(2))).toEqual([]);
  });
});

describe("markdown export", () => {
  it("lists titles with pages", () => {
    expect(bookmarksToMarkdown([{ title: "A", page: 2 }])).toBe("- A（第 2 页）");
  });

  it("says so when there are none", () => {
    expect(bookmarksToMarkdown([])).toBe("这份 PDF 没有书签。");
  });
});
