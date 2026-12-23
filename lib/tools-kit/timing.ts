/**
 * Digital timing diagrams from a tiny text DSL: one line per signal, one
 * character per clock cell. The parser is pure so the drawing code can stay
 * dumb and the numbers can be tested.
 */

export type Level = "0" | "1" | "x" | "z";

export type Wave = { name: string; levels: Level[] };

export type TimingDoc = { waves: Wave[]; cells: number; issues: string[] };

const SYMBOLS: Record<string, Level> = { "0": "0", "1": "1", x: "x", X: "x", z: "z", Z: "z", u: "x", U: "x" };

/**
 * Parse the DSL. `_` and `.` repeat the previous level, which keeps long flat
 * stretches readable: `0___1___` instead of eight characters of guessing.
 */
export function parseWaves(text: string): TimingDoc {
  const waves: Wave[] = [];
  const issues: string[] = [];

  for (const [index, raw] of text.split(/\r?\n/).entries()) {
    const line = raw.trim();
    if (!line || line.startsWith("#") || line.startsWith("//")) continue;
    const colon = line.indexOf(":");
    if (colon === -1) {
      issues.push(`第 ${index + 1} 行缺少冒号，格式是 名称: 0101`);
      continue;
    }
    const name = line.slice(0, colon).trim();
    const body = line.slice(colon + 1).replace(/[\s|]/g, "");
    if (!name) {
      issues.push(`第 ${index + 1} 行没有信号名。`);
      continue;
    }
    if (!body) {
      issues.push(`第 ${index + 1} 行的 ${name} 没有波形。`);
      continue;
    }
    const levels: Level[] = [];
    for (const char of body) {
      if (char === "_" || char === ".") {
        if (!levels.length) {
          issues.push(`${name} 以 ${char} 开头，前面没有可重复的电平。`);
          levels.push("0");
          continue;
        }
        levels.push(levels[levels.length - 1]);
        continue;
      }
      const level = SYMBOLS[char];
      if (!level) {
        issues.push(`${name} 里出现了不认识的符号 ${char}，只认 0 1 x z 和 _。`);
        levels.push("x");
        continue;
      }
      levels.push(level);
    }
    waves.push({ name, levels });
  }

  if (!waves.length && !issues.length) issues.push("还没有波形，先写一行 `CLK: 0101`。");
  const cells = waves.reduce((max, wave) => Math.max(max, wave.levels.length), 0);
  for (const wave of waves) {
    if (wave.levels.length !== cells) {
      issues.push(`${wave.name} 有 ${wave.levels.length} 格，其他信号是 ${cells} 格。`);
    }
  }

  return { waves, cells, issues };
}

export type TimingStyle = {
  cellWidth: number;
  rowHeight: number;
  labelWidth: number;
  padding: number;
  title: string;
};

export const DEFAULT_TIMING: TimingStyle = {
  cellWidth: 34,
  rowHeight: 56,
  labelWidth: 96,
  padding: 24,
  title: "",
};

export type TimingLayout = {
  width: number;
  height: number;
  top: number;
  left: number;
  signals: number;
};

export function layoutTiming(doc: TimingDoc, style: TimingStyle): TimingLayout {
  const signals = Math.max(doc.waves.length, 1);
  const header = style.title ? 34 : 12;
  return {
    width: style.padding * 2 + style.labelWidth + doc.cells * style.cellWidth,
    height: style.padding * 2 + header + signals * style.rowHeight,
    top: style.padding + header,
    left: style.padding + style.labelWidth,
    signals,
  };
}

/** Draw the diagram: labels on the left, one row per signal, shared grid. */
export function drawTiming(ctx: CanvasRenderingContext2D, doc: TimingDoc, style: TimingStyle): TimingLayout {
  const layout = layoutTiming(doc, style);
  const ink = "#0f172a";
  const high = "#2563eb";
  const grid = "#e2e8f0";
  const muted = "#64748b";

  ctx.fillStyle = "#ffffff";
  ctx.fillRect(0, 0, layout.width, layout.height);

  if (style.title) {
    ctx.fillStyle = ink;
    ctx.font = "600 16px ui-sans-serif, system-ui, sans-serif";
    ctx.textBaseline = "middle";
    ctx.fillText(style.title, style.padding, style.padding + 8);
  }

  ctx.font = "13px ui-monospace, SFMono-Regular, Menlo, monospace";
  ctx.textBaseline = "middle";

  for (let cell = 0; cell <= doc.cells; cell += 1) {
    const x = layout.left + cell * style.cellWidth;
    ctx.strokeStyle = grid;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(x + 0.5, layout.top);
    ctx.lineTo(x + 0.5, layout.top + layout.signals * style.rowHeight);
    ctx.stroke();
    if (cell < doc.cells) {
      ctx.fillStyle = muted;
      ctx.fillText(String(cell), x + style.cellWidth / 2 - 3, layout.top - 12);
    }
  }

  doc.waves.forEach((wave, row) => {
    const rowTop = layout.top + row * style.rowHeight;
    const highY = rowTop + 12;
    const lowY = rowTop + style.rowHeight - 14;
    const midY = (highY + lowY) / 2;

    ctx.fillStyle = ink;
    ctx.fillText(wave.name.slice(0, 14), style.padding, midY);

    ctx.strokeStyle = high;
    ctx.lineWidth = 2;
    ctx.beginPath();
    let previous: Level | null = null;
    wave.levels.forEach((level, cell) => {
      const x = layout.left + cell * style.cellWidth;
      const nextX = x + style.cellWidth;
      const y = level === "1" ? highY : level === "0" ? lowY : midY;
      if (previous === null) {
        ctx.moveTo(x, y);
      } else {
        const previousY = previous === "1" ? highY : previous === "0" ? lowY : midY;
        if (previousY !== y) {
          ctx.lineTo(x, previousY);
          ctx.lineTo(x, y);
        }
      }
      ctx.lineTo(nextX, y);
      previous = level;
    });
    ctx.stroke();

    wave.levels.forEach((level, cell) => {
      if (level !== "x" && level !== "z") return;
      const x = layout.left + cell * style.cellWidth;
      if (level === "z") {
        ctx.strokeStyle = muted;
        ctx.setLineDash([4, 3]);
        ctx.beginPath();
        ctx.moveTo(x, midY);
        ctx.lineTo(x + style.cellWidth, midY);
        ctx.stroke();
        ctx.setLineDash([]);
        return;
      }
      ctx.fillStyle = "rgba(100, 116, 139, 0.18)";
      ctx.fillRect(x, highY, style.cellWidth, lowY - highY);
      ctx.strokeStyle = muted;
      ctx.setLineDash([3, 3]);
      ctx.strokeRect(x + 0.5, highY + 0.5, style.cellWidth - 1, lowY - highY - 1);
      ctx.setLineDash([]);
      ctx.fillStyle = muted;
      ctx.fillText("x", x + style.cellWidth / 2 - 3, midY);
    });
  });

  return layout;
}

/** Canvas size with a floor so a one-cell diagram is still legible. */
export function canvasSize(doc: TimingDoc, style: TimingStyle): { width: number; height: number } {
  const layout = layoutTiming(doc, style);
  return {
    width: Math.max(420, Math.min(3200, layout.width)),
    height: Math.max(160, Math.min(2400, layout.height)),
  };
}
