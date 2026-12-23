/**
 * Podcast chapter lists.
 *
 * Three formats matter in practice: a plain timestamp list for the show notes,
 * ffmetadata for a chaptered re-mux, and ID3 CHAP frames for the audio file
 * itself (handled in id3.ts, which owns the binary side).
 */

export type Chapter = { startMs: number; endMs: number; title: string };

export type ParseResult = { chapters: Omit<Chapter, "endMs">[]; warnings: string[] };

const STAMP = /^\[?(\d{1,2}):([0-5]\d)(?::([0-5]\d))?(?:[.,](\d{1,3}))?\]?\s*(.*)$/;

export function parseChapterText(source: string): ParseResult {
  const chapters: Omit<Chapter, "endMs">[] = [];
  const warnings: string[] = [];
  let lastMs = -1;

  for (const rawLine of source.split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line || line.startsWith("#") || line.startsWith(";")) continue;
    const match = line.match(STAMP);
    if (!match) {
      warnings.push(`跳过没有时间戳的行：${line}`);
      continue;
    }
    const [, first, second, third, fraction, rest] = match;
    // Two groups means MM:SS, three means HH:MM:SS — the ambiguity is resolved
    // by which capture group matched, not by guessing from the values.
    const hours = third === undefined ? 0 : Number(first);
    const minutes = third === undefined ? Number(first) : Number(second);
    const seconds = third === undefined ? Number(second) : Number(third);
    const ms = fraction ? Number(fraction.padEnd(3, "0")) : 0;
    const startMs = hours * 3_600_000 + minutes * 60_000 + seconds * 1000 + ms;
    const title = (rest ?? "").replace(/^[-–—:]\s*/, "").trim();
    if (!title) warnings.push(`${first}:${second} 这一条没有标题`);
    if (startMs <= lastMs) warnings.push(`时间戳没有递增：${line.trim()}`);
    lastMs = startMs;
    chapters.push({ startMs, title: title || "（未命名）" });
  }

  return { chapters, warnings };
}

export function fillEnds(list: Omit<Chapter, "endMs">[], totalMs?: number): Chapter[] {
  const sorted = list.slice().sort((left, right) => left.startMs - right.startMs);
  return sorted.map((chapter, index) => {
    const next = sorted[index + 1];
    const endMs = next ? next.startMs : Math.max(chapter.startMs + 1000, totalMs ?? chapter.startMs + 60_000);
    return { startMs: chapter.startMs, endMs, title: chapter.title };
  });
}

export function formatStamp(ms: number, style: "mmss" | "hhmmss" = "mmss"): string {
  const total = Math.max(0, Math.round(ms / 1000));
  const hours = Math.floor(total / 3600);
  const minutes = Math.floor((total % 3600) / 60);
  const seconds = total % 60;
  const pad = (value: number) => String(value).padStart(2, "0");
  return style === "hhmmss" || hours > 0 ? `${pad(hours)}:${pad(minutes)}:${pad(seconds)}` : `${pad(minutes)}:${pad(seconds)}`;
}

export function toShowNotes(chapters: Chapter[]): string {
  return chapters.map((chapter) => `${formatStamp(chapter.startMs)} ${chapter.title}`).join("\n");
}

export function toFfmetadata(chapters: Chapter[], meta: { title?: string; artist?: string } = {}): string {
  const lines = [";FFMETADATA1"];
  if (meta.title) lines.push(`title=${escapeFf(meta.title)}`);
  if (meta.artist) lines.push(`artist=${escapeFf(meta.artist)}`);
  for (const chapter of chapters) {
    lines.push("[CHAPTER]", "TIMEBASE=1/1000", `START=${chapter.startMs}`, `END=${chapter.endMs}`, `title=${escapeFf(chapter.title)}`);
  }
  return lines.join("\n") + "\n";
}

function escapeFf(value: string): string {
  // ffmetadata treats '=', ';', '#' and '\' as syntax; newlines have no escape.
  return value.replace(/\\/g, "\\\\").replace(/([=;#])/g, "\\$1").replace(/\r?\n/g, " ");
}

export function toJson(chapters: Chapter[]): string {
  return JSON.stringify({ chapters }, null, 2);
}

export function totalDuration(chapters: Chapter[]): number {
  return chapters.reduce((max, chapter) => Math.max(max, chapter.endMs), 0);
}
