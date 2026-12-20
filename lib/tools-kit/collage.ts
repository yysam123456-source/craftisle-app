/**
 * Collage layout maths and drawing for the Photo Collage Maker.
 *
 * Pure geometry plus one Canvas 2D painter, so the layout can be unit-tested
 * without a DOM. No image library (no fabric/konva): a grid of rounded cells
 * with a cover-fit crop covers what the tool promises.
 */

export interface CollagePreset {
  id: string;
  label: string;
  cols: number;
  rows: number;
}

export const COLLAGE_PRESETS: CollagePreset[] = [
  { id: "two", label: "2 photos — side by side", cols: 2, rows: 1 },
  { id: "three", label: "3 photos — a row", cols: 3, rows: 1 },
  { id: "four", label: "4 photos — 2 × 2 grid", cols: 2, rows: 2 },
  { id: "five", label: "5 photos — 3 × 2 grid", cols: 3, rows: 2 },
  { id: "six", label: "6 photos — 3 × 2 grid", cols: 3, rows: 2 },
  { id: "nine", label: "9 photos — 3 × 3 grid", cols: 3, rows: 3 },
];

export interface CellRect {
  x: number;
  y: number;
  w: number;
  h: number;
}

/** Smallest preset that can hold `count` photos (or an auto grid if none fit). */
export function presetForCount(count: number): CollagePreset {
  const needed = Math.max(1, count);
  const fitting = COLLAGE_PRESETS.filter((preset) => preset.cols * preset.rows >= needed).sort(
    (a, b) => a.cols * a.rows - b.cols * b.rows
  );
  if (fitting.length > 0) return fitting[0];
  const cols = Math.ceil(Math.sqrt(needed));
  const rows = Math.ceil(needed / cols);
  return { id: "auto", label: `Auto ${cols} × ${rows}`, cols, rows };
}

/**
 * Cell rectangles in row-major order.
 *
 * @param count how many cells to place (rest of the grid stays empty)
 * @param cols grid columns
 * @param rows grid rows
 * @param gap space between cells and around the outside
 */
export function computeCells(
  count: number,
  cols: number,
  rows: number,
  width: number,
  height: number,
  gap: number
): CellRect[] {
  const safeCols = Math.max(1, cols);
  const safeRows = Math.max(1, rows);
  const cellWidth = (width - gap * (safeCols + 1)) / safeCols;
  const cellHeight = (height - gap * (safeRows + 1)) / safeRows;
  const cells: CellRect[] = [];

  for (let index = 0; index < count; index += 1) {
    const column = index % safeCols;
    const row = Math.floor(index / safeCols);
    if (row >= safeRows) break;
    cells.push({
      x: gap + column * (cellWidth + gap),
      y: gap + row * (cellHeight + gap),
      w: cellWidth,
      h: cellHeight,
    });
  }
  return cells;
}

/** Draw a rounded rectangle path (arcTo works in every browser we target). */
function roundRectPath(
  ctx: CanvasRenderingContext2D,
  rect: CellRect,
  radius: number
): void {
  const r = Math.max(0, Math.min(radius, Math.min(rect.w, rect.h) / 2));
  ctx.beginPath();
  ctx.moveTo(rect.x + r, rect.y);
  ctx.arcTo(rect.x + rect.w, rect.y, rect.x + rect.w, rect.y + rect.h, r);
  ctx.arcTo(rect.x + rect.w, rect.y + rect.h, rect.x, rect.y + rect.h, r);
  ctx.arcTo(rect.x, rect.y + rect.h, rect.x, rect.y, r);
  ctx.arcTo(rect.x, rect.y, rect.x + rect.w, rect.y, r);
  ctx.closePath();
}

/** Draw one image into a cell using object-fit: cover semantics. */
export function drawCover(
  ctx: CanvasRenderingContext2D,
  image: CanvasImageSource & { width: number; height: number },
  rect: CellRect
): void {
  const imageRatio = image.width / image.height;
  const cellRatio = rect.w / rect.h;
  let sourceWidth = image.width;
  let sourceHeight = image.height;
  let sourceX = 0;
  let sourceY = 0;

  if (imageRatio > cellRatio) {
    sourceWidth = image.height * cellRatio;
    sourceX = (image.width - sourceWidth) / 2;
  } else {
    sourceHeight = image.width / cellRatio;
    sourceY = (image.height - sourceHeight) / 2;
  }

  ctx.drawImage(image, sourceX, sourceY, sourceWidth, sourceHeight, rect.x, rect.y, rect.w, rect.h);
}

export interface CollageOptions {
  width: number;
  height: number;
  cols: number;
  rows: number;
  gap: number;
  radius: number;
  background: string;
  /** Index order used to place the images (allows re-ordering). */
  order?: number[];
}

/**
 * Paint the whole collage: background, then one rounded, cover-cropped cell per
 * image. Returns the number of cells that were actually filled.
 */
export function drawCollage(
  ctx: CanvasRenderingContext2D,
  images: (CanvasImageSource & { width: number; height: number })[],
  options: CollageOptions
): number {
  const { width, height, cols, rows, gap, radius, background } = options;

  ctx.save();
  ctx.clearRect(0, 0, width, height);
  ctx.fillStyle = background;
  ctx.fillRect(0, 0, width, height);

  const order = options.order ?? images.map((_, index) => index);
  const sequence = order
    .map((index) => images[index])
    .filter((image): image is CanvasImageSource & { width: number; height: number } => Boolean(image));

  const cells = computeCells(sequence.length, cols, rows, width, height, gap);

  cells.forEach((rect, index) => {
    const image = sequence[index];
    if (!image) return;
    ctx.save();
    roundRectPath(ctx, rect, radius);
    ctx.clip();
    drawCover(ctx, image, rect);
    ctx.restore();
  });

  ctx.restore();
  return Math.min(cells.length, sequence.length);
}

/** Swap two positions in an order array (used by the reorder buttons). */
export function swapOrder(order: number[], a: number, b: number): number[] {
  const next = [...order];
  if (a < 0 || b < 0 || a >= next.length || b >= next.length) return next;
  [next[a], next[b]] = [next[b], next[a]];
  return next;
}
