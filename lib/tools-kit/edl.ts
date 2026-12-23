/**
 * CMX 3600 edit list parsing.
 *
 * The format is positional and fixed-column-ish, but real lists in the wild
 * drift: Nucoda writes four-space separators, Resolve omits the dissolve
 * duration on cuts, and comments sit between events. So the parser splits on
 * whitespace and validates by shape rather than by column offset.
 */

export type EdlTransition = "cut" | "dissolve" | "wipe" | "key" | "other";

export type EdlEvent = {
  number: number;
  reel: string;
  track: string;
  transition: EdlTransition;
  transitionRaw: string;
  /** Frames of the transition, when the list states one. */
  transitionFrames: number | null;
  srcIn: string;
  srcOut: string;
  recIn: string;
  recOut: string;
  clipName: string | null;
  comments: string[];
};

export type EdlDoc = {
  title: string | null;
  fps: number;
  events: EdlEvent[];
  warnings: string[];
};

const TIME = /^\d{1,2}:\d{2}:\d{2}[:;]\d{2}$/;

function toFrames(timecode: string, fps: number): number | null {
  const match = timecode.match(/^(\d{1,2}):(\d{2}):(\d{2})[:;](\d{2})$/);
  if (!match) return null;
  const [, h, m, s, f] = match;
  const drop = timecode.includes(";");
  const base = Math.round(fps);
  let frames = ((Number(h) * 60 + Number(m)) * 60 + Number(s)) * base + Number(f);
  if (drop && (base === 30 || base === 60)) {
    const totalMinutes = Number(h) * 60 + Number(m);
    frames -= 2 * (totalMinutes - Math.floor(totalMinutes / 10));
  }
  return frames;
}

export function timecodeFrames(timecode: string, fps = 25): number | null {
  return toFrames(timecode, fps);
}

function classify(transition: string): EdlTransition {
  if (transition === "C") return "cut";
  if (transition.startsWith("D")) return "dissolve";
  if (transition.startsWith("W")) return "wipe";
  if (transition.startsWith("K")) return "key";
  return "other";
}

export function parseEdl(source: string, fps = 25): EdlDoc {
  const warnings: string[] = [];
  const events: EdlEvent[] = [];
  let title: string | null = null;
  let current: EdlEvent | null = null;

  for (const rawLine of source.split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line) continue;

    if (/^TITLE:/i.test(line)) {
      title = line.slice(line.indexOf(":") + 1).trim() || null;
      continue;
    }

    if (line.startsWith("*") || /^>>/i.test(line)) {
      const body = line.replace(/^\*+\s*/, "").replace(/^>>\s*/, "");
      const clip = body.match(/^FROM CLIP NAME:\s*(.+)$/i);
      if (clip && current) current.clipName = clip[1].trim();
      else if (current) current.comments.push(body);
      else warnings.push(`游离注释：${body}`);
      continue;
    }

    if (/^FCM:/i.test(line) || /^AUD\s/i.test(line) || /^EFFECTS NAME/i.test(line)) continue;

    const parts = line.split(/\s+/);
    const numberValue = Number(parts[0]);
    if (!Number.isInteger(numberValue)) {
      warnings.push(`无法解析的行：${line}`);
      continue;
    }

    // The four timecodes are the anchor: everything before them is the header,
    // everything after is free text that older lists use for the clip name.
    const times = parts.map((part, index) => (TIME.test(part) ? index : -1)).filter((index) => index >= 0);
    if (times.length < 4) {
      warnings.push(`事件 ${parts[0]} 缺少四个时间码`);
      continue;
    }
    const [i1, i2, i3, i4] = times.slice(0, 4);
    const header = parts.slice(1, i1);
    const reel = header[0] ?? "";
    const track = header[1] ?? "";
    const transitionRaw = header[2] ?? "C";
    const durationField = header[3];
    const trailing = parts.slice(i4 + 1).join(" ").trim() || null;

    const event: EdlEvent = {
      number: numberValue,
      reel,
      track,
      transition: classify(transitionRaw),
      transitionRaw,
      transitionFrames: durationField && /^\d+$/.test(durationField) ? Number(durationField) : null,
      srcIn: parts[i1],
      srcOut: parts[i2],
      recIn: parts[i3],
      recOut: parts[i4],
      clipName: trailing,
      comments: [],
    };
    events.push(event);
    current = event;
  }

  if (events.length === 0) warnings.push("没有解析到任何事件：这看起来不像 CMX 3600 剪辑表。");
  return { title, fps, events, warnings };
}

export type EdlRow = {
  event: number;
  reel: string;
  track: string;
  transition: string;
  clipName: string;
  sourceIn: string;
  sourceOut: string;
  recordIn: string;
  recordOut: string;
  durationFrames: number | null;
  durationSeconds: number | null;
  recordStartFrames: number | null;
};

export function toRows(doc: EdlDoc): EdlRow[] {
  return doc.events.map((event) => {
    const inFrames = toFrames(event.srcIn, doc.fps);
    const outFrames = toFrames(event.srcOut, doc.fps);
    const durationFrames = inFrames !== null && outFrames !== null ? outFrames - inFrames : null;
    return {
      event: event.number,
      reel: event.reel,
      track: event.track,
      transition: event.transitionRaw,
      clipName: event.clipName ?? "",
      sourceIn: event.srcIn,
      sourceOut: event.srcOut,
      recordIn: event.recIn,
      recordOut: event.recOut,
      durationFrames,
      durationSeconds: durationFrames === null ? null : Number((durationFrames / doc.fps).toFixed(3)),
      recordStartFrames: toFrames(event.recIn, doc.fps),
    };
  });
}

function csvCell(value: string): string {
  return /[",\n]/.test(value) ? `"${value.replace(/"/g, '""')}"` : value;
}

export function rowsToCsv(rows: EdlRow[]): string {
  const header = [
    "event",
    "reel",
    "track",
    "transition",
    "clip",
    "source_in",
    "source_out",
    "record_in",
    "record_out",
    "duration_frames",
    "duration_seconds",
  ];
  const lines = rows.map((row) =>
    [
      String(row.event),
      row.reel,
      row.track,
      row.transition,
      row.clipName,
      row.sourceIn,
      row.sourceOut,
      row.recordIn,
      row.recordOut,
      row.durationFrames === null ? "" : String(row.durationFrames),
      row.durationSeconds === null ? "" : String(row.durationSeconds),
    ]
      .map(csvCell)
      .join(","),
  );
  return [header.join(","), ...lines].join("\n");
}

export function summarize(doc: EdlDoc): { events: number; cuts: number; dissolves: number; totalFrames: number | null } {
  const rows = toRows(doc);
  const total = rows.reduce((sum, row) => sum + (row.durationFrames ?? 0), 0);
  return {
    events: rows.length,
    cuts: doc.events.filter((event) => event.transition === "cut").length,
    dissolves: doc.events.filter((event) => event.transition === "dissolve").length,
    totalFrames: rows.some((row) => row.durationFrames !== null) ? total : null,
  };
}
