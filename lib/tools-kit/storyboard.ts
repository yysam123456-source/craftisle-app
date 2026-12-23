/**
 * Storyboard layout: cells of pictures with a caption strip, packed into one
 * exported image. Pure geometry so the numbers can be checked in a test.
 */

export type StoryboardCell = { caption: string; seconds: number | null };

export type StoryboardPlan = {
  width: number;
  height: number;
  columns: number;
  rows: number;
  tileWidth: number;
  tileHeight: number;
  captionHeight: number;
  gap: number;
  boxes: { x: number; y: number; width: number; height: number; captionY: number; index: number }[];
};

export function parseStoryboardText(text: string): StoryboardCell[] {
  return text
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean)
    .map((line) => {
      const parts = line.split(/\s*[|\t]\s*/);
      const caption = (parts[0] ?? "").trim();
      const secondsText = (parts[1] ?? "").replace(/[^\d.]/g, "");
      const seconds = Number(secondsText);
      return { caption, seconds: Number.isFinite(seconds) && seconds > 0 ? seconds : null };
    });
}

export function planStoryboard(
  cells: StoryboardCell[],
  options: { columns?: number; tileWidth?: number; aspect?: number; captionHeight?: number; gap?: number } = {},
): StoryboardPlan {
  const columns = Math.max(1, Math.min(6, options.columns ?? 3));
  const tileWidth = Math.max(160, Math.min(960, Math.round(options.tileWidth ?? 480)));
  const aspect = options.aspect && options.aspect > 0 ? options.aspect : 9 / 16;
  const tileHeight = Math.round(tileWidth * aspect);
  const captionHeight = Math.max(24, options.captionHeight ?? 56);
  const gap = Math.max(0, options.gap ?? 16);
  const rows = Math.max(1, Math.ceil(Math.max(1, cells.length) / columns));
  const width = columns * tileWidth + (columns + 1) * gap;
  const height = rows * (tileHeight + captionHeight) + (rows + 1) * gap;
  const boxes = cells.map((_, index) => {
    const column = index % columns;
    const row = Math.floor(index / columns);
    const x = gap + column * (tileWidth + gap);
    const y = gap + row * (tileHeight + captionHeight + gap);
    return { x, y, width: tileWidth, height: tileHeight, captionY: y + tileHeight, index };
  });
  return { width, height, columns, rows, tileWidth, tileHeight, captionHeight, gap, boxes };
}

/** Wrap a caption into lines that fit the tile width at the given font size. */
export function wrapCaption(text: string, tileWidth: number, fontSize: number, maxLines = 2): string[] {
  const perLine = Math.max(4, Math.floor(tileWidth / (fontSize * 0.62)));
  const words = text.split(/\s+/).filter(Boolean);
  const lines: string[] = [];
  let current = "";
  const push = (value: string) => {
    if (lines.length < maxLines) lines.push(value);
  };
  for (const word of words) {
    const candidate = current ? `${current} ${word}` : word;
    if (candidate.length <= perLine) current = candidate;
    else {
      push(current);
      current = word;
    }
  }
  if (current) push(current);
  if (!lines.length) return [""];
  if (lines.length === maxLines && current && lines[maxLines - 1] !== current) {
    lines[maxLines - 1] = `${lines[maxLines - 1].slice(0, Math.max(0, perLine - 1))}…`;
  }
  return lines;
}
