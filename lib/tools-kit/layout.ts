/** Layout arithmetic for contact sheets, quilt grids and figure panels. */

export type Cell = { index: number; x: number; y: number; width: number; height: number };
export type SheetPlan = { width: number; height: number; cells: Cell[]; columns: number; rows: number };

/** Grid of equally sized cells for a contact sheet, with margin and gutter in pixels. */
export function planContactSheet(input: {
  count: number;
  columns: number;
  cellWidth: number;
  cellHeight: number;
  gap: number;
  margin: number;
}): SheetPlan {
  const count = Math.max(1, Math.round(input.count));
  const columns = Math.max(1, Math.min(count, Math.round(input.columns)));
  const rows = Math.ceil(count / columns);
  const gap = Math.max(0, input.gap);
  const margin = Math.max(0, input.margin);
  const width = margin * 2 + columns * input.cellWidth + (columns - 1) * gap;
  const height = margin * 2 + rows * input.cellHeight + (rows - 1) * gap;
  const cells: Cell[] = [];
  for (let index = 0; index < count; index += 1) {
    const column = index % columns;
    const row = Math.floor(index / columns);
    cells.push({
      index,
      x: margin + column * (input.cellWidth + gap),
      y: margin + row * (input.cellHeight + gap),
      width: input.cellWidth,
      height: input.cellHeight,
    });
  }
  return { width, height, cells, columns, rows };
}

export type QuiltBlock = { row: number; column: number; x: number; y: number; finishedWidth: number; finishedHeight: number };

/** Quilt blocks with sashing and borders, in inches; the finished size includes everything. */
export function quiltLayout(input: {
  blockWidth: number;
  blockHeight: number;
  columns: number;
  rows: number;
  sashing: number;
  border: number;
}): {
  blocks: QuiltBlock[];
  finishedWidth: number;
  finishedHeight: number;
  blockCount: number;
  stripInches: number;
} {
  const columns = Math.max(1, Math.round(input.columns));
  const rows = Math.max(1, Math.round(input.rows));
  const sashing = Math.max(0, input.sashing);
  const border = Math.max(0, input.border);
  const blocks: QuiltBlock[] = [];
  for (let row = 0; row < rows; row += 1) {
    for (let column = 0; column < columns; column += 1) {
      blocks.push({
        row,
        column,
        x: border + column * (input.blockWidth + sashing),
        y: border + row * (input.blockHeight + sashing),
        finishedWidth: input.blockWidth,
        finishedHeight: input.blockHeight,
      });
    }
  }
  const finishedWidth = border * 2 + columns * input.blockWidth + (columns - 1) * sashing;
  const finishedHeight = border * 2 + rows * input.blockHeight + (rows - 1) * sashing;
  // Sashing strips: horizontal runs between rows plus vertical runs between columns.
  const horizontal = sashing * (rows - 1) * finishedWidth;
  const vertical = sashing * (columns - 1) * finishedHeight;
  return { blocks, finishedWidth, finishedHeight, blockCount: blocks.length, stripInches: horizontal + vertical };
}

export type PanelRect = { label: string; x: number; y: number; width: number; height: number };
export const PANEL_LABELS = ["A", "B", "C", "D", "E", "F", "G", "H"];

/** Even panel grid for a multi-part figure, labels A, B, C… in reading order. */
export function figurePanels(input: {
  panels: number;
  columns: number;
  width: number;
  height: number;
  gap: number;
  margin: number;
}): { width: number; height: number; panels: PanelRect[] } {
  const count = Math.max(1, Math.min(PANEL_LABELS.length, Math.round(input.panels)));
  const columns = Math.max(1, Math.min(count, Math.round(input.columns)));
  const rows = Math.ceil(count / columns);
  const gap = Math.max(0, input.gap);
  const margin = Math.max(0, input.margin);
  const panelWidth = (input.width - margin * 2 - gap * (columns - 1)) / columns;
  const panelHeight = (input.height - margin * 2 - gap * (rows - 1)) / rows;
  const panels: PanelRect[] = [];
  for (let index = 0; index < count; index += 1) {
    const column = index % columns;
    const row = Math.floor(index / columns);
    panels.push({
      label: PANEL_LABELS[index],
      x: margin + column * (panelWidth + gap),
      y: margin + row * (panelHeight + gap),
      width: panelWidth,
      height: panelHeight,
    });
  }
  return { width: input.width, height: input.height, panels };
}

/** Redaction rectangle in image pixel coordinates from a drag on the preview. */
export type RedactionRect = { x: number; y: number; width: number; height: number };

export function normalizeRect(start: { x: number; y: number }, end: { x: number; y: number }): RedactionRect {
  const x = Math.min(start.x, end.x);
  const y = Math.min(start.y, end.y);
  return { x: Math.round(x), y: Math.round(y), width: Math.round(Math.abs(end.x - start.x)), height: Math.round(Math.abs(end.y - start.y)) };
}

export function scaleRect(rect: RedactionRect, factor: number): RedactionRect {
  return {
    x: Math.round(rect.x * factor),
    y: Math.round(rect.y * factor),
    width: Math.round(rect.width * factor),
    height: Math.round(rect.height * factor),
  };
}
