/** A shot list is a table with a running time, and that is all it needs to be. */

export type Shot = {
  number: string;
  description: string;
  lens: string;
  movement: string;
  seconds: number;
  notes: string;
};

export type ShotParse = { shots: Shot[]; issues: string[]; columns: string[] };

const NUMBER_KEYS = ["number", "#", "no", "shot", "镜号", "镜次", "序号", "编号"];
const DESCRIPTION_KEYS = ["description", "shot", "action", "内容", "描述", "画面", "镜头内容"];
const LENS_KEYS = ["lens", "focal", "焦段", "镜头"];
const MOVEMENT_KEYS = ["movement", "camera", "运镜", "机位运动"];
const SECONDS_KEYS = ["seconds", "duration", "sec", "time", "时长", "秒数", "时长(秒)"];
const NOTES_KEYS = ["notes", "note", "备注", "说明"];

function pick(header: string[], keys: string[]): number {
  const lowered = header.map((cell) => cell.trim().toLowerCase());
  for (const key of keys) {
    const at = lowered.indexOf(key.toLowerCase());
    if (at >= 0) return at;
  }
  return -1;
}

function splitRow(line: string, tabbed: boolean): string[] {
  if (tabbed) return line.split("\t").map((cell) => cell.trim());
  const cells: string[] = [];
  let current = "";
  let quoted = false;
  for (const char of line) {
    if (char === '"') quoted = !quoted;
    else if (char === "," && !quoted) {
      cells.push(current.trim());
      current = "";
    } else current += char;
  }
  cells.push(current.trim());
  return cells;
}

export function parseShotList(text: string): ShotParse {
  const lines = text.split(/\r?\n/).filter((line) => line.trim().length > 0);
  if (!lines.length) return { shots: [], issues: ["没有内容。"], columns: [] };
  const tabbed = lines[0].includes("\t");
  const first = splitRow(lines[0], tabbed);
  const looksLikeHeader = [...NUMBER_KEYS, ...DESCRIPTION_KEYS, ...SECONDS_KEYS].some((key) =>
    first.some((cell) => cell.toLowerCase() === key.toLowerCase()),
  );

  const columns = looksLikeHeader ? first : ["number", "description", "lens", "movement", "seconds", "notes"];
  const index = {
    number: looksLikeHeader ? pick(columns, NUMBER_KEYS) : 0,
    description: looksLikeHeader ? pick(columns, DESCRIPTION_KEYS) : 1,
    lens: looksLikeHeader ? pick(columns, LENS_KEYS) : 2,
    movement: looksLikeHeader ? pick(columns, MOVEMENT_KEYS) : 3,
    seconds: looksLikeHeader ? pick(columns, SECONDS_KEYS) : 4,
    notes: looksLikeHeader ? pick(columns, NOTES_KEYS) : 5,
  };

  const rows = looksLikeHeader ? lines.slice(1) : lines;
  const issues: string[] = [];
  const shots: Shot[] = [];
  rows.forEach((line, rowIndex) => {
    const cells = splitRow(line, tabbed);
    const read = (at: number): string => (at >= 0 ? cells[at] ?? "" : "");
    const secondsText = read(index.seconds).replace(/[^\d.]/g, "");
    const seconds = Number(secondsText);
    if (!Number.isFinite(seconds) || seconds <= 0) issues.push(`第 ${rowIndex + 1} 行没有可用的时长，按 0 计。`);
    shots.push({
      number: read(index.number) || String(shots.length + 1),
      description: read(index.description),
      lens: read(index.lens),
      movement: read(index.movement),
      seconds: Number.isFinite(seconds) && seconds > 0 ? seconds : 0,
      notes: read(index.notes),
    });
  });
  return { shots, issues, columns };
}

export function shotTotals(shots: Shot[]): { count: number; seconds: number; average: number; byMovement: Record<string, number> } {
  const seconds = shots.reduce((sum, shot) => sum + shot.seconds, 0);
  const byMovement: Record<string, number> = {};
  for (const shot of shots) {
    const key = shot.movement.trim() || "未标注";
    byMovement[key] = (byMovement[key] ?? 0) + 1;
  }
  return { count: shots.length, seconds, average: shots.length ? seconds / shots.length : 0, byMovement };
}

function csvCell(value: string | number): string {
  const text = String(value);
  return /[",\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
}

export function toCsv(shots: Shot[]): string {
  const header = ["number", "description", "lens", "movement", "seconds", "notes"];
  const lines = [header.join(",")];
  for (const shot of shots) {
    lines.push([shot.number, shot.description, shot.lens, shot.movement, shot.seconds.toFixed(1), shot.notes].map(csvCell).join(","));
  }
  return lines.join("\n") + "\n";
}

export function formatClock(seconds: number): string {
  const total = Math.max(0, Math.round(seconds));
  const minutes = Math.floor(total / 60);
  return `${String(minutes).padStart(2, "0")}:${String(total % 60).padStart(2, "0")}`;
}

export function toMarkdown(shots: Shot[], title = "Shot list"): string {
  const totals = shotTotals(shots);
  const lines = [
    `# ${title}`,
    "",
    `${totals.count} 个镜头，总时长 ${formatClock(totals.seconds)}，平均每镜 ${totals.average.toFixed(1)} 秒。`,
    "",
    "| # | 画面 | 焦段 | 运镜 | 时长 | 备注 |",
    "| --- | --- | --- | --- | --- | --- |",
  ];
  for (const shot of shots) {
    lines.push(`| ${shot.number} | ${shot.description || "—"} | ${shot.lens || "—"} | ${shot.movement || "—"} | ${formatClock(shot.seconds)} | ${shot.notes || ""} |`);
  }
  return lines.join("\n") + "\n";
}
