/**
 * SRT / WebVTT / ASS(SSA) parsing, serialisation and time shifting.
 *
 * Hand-written on purpose (no subsrt/subtitle package): the three formats are
 * plain text and the conversion only needs timestamp arithmetic plus careful
 * handling of the few structural differences:
 *
 *  - SRT uses `HH:MM:SS,mmm` and a numeric counter line.
 *  - WebVTT uses `HH:MM:SS.mmm`, a `WEBVTT` header, `NOTE` blocks and optional
 *    cue settings that must survive a round trip (`line:90%`).
 *  - ASS only carries cues inside `[Events]`; the `Format:` line defines the
 *    field order, `{...}` override tags and `\N` line breaks stay untouched.
 *
 * We do not render or interpret styling — a subtitle converter that silently
 * drops a typesetting directive is worse than one that admits it only handles
 * Dialogue lines.
 */

import { fail, ok, type ToolOutcome } from "./types";
import { pad } from "./format";

export type SubtitleFormat = "srt" | "vtt" | "ass";

export interface Cue {
  /** 1-based ordinal used when writing SRT / VTT counter lines. */
  index: number;
  startMs: number;
  endMs: number;
  /** Cue text, `\n` separated. */
  text: string;
  /** VTT cue settings (`line:90% align:start`) kept verbatim. */
  settings?: string;
  /** VTT cue identifier. */
  id?: string;
  /** ASS style name. */
  style?: string;
  /** ASS actor / name field. */
  name?: string;
}

/** Guess the format from the content. */
export function detectFormat(source: string): SubtitleFormat | null {
  const head = source.slice(0, 4000);
  if (/^\uFEFF?WEBVTT/.test(head)) return "vtt";
  if (/\[Events\]/i.test(source) || /^\s*Dialogue:/im.test(source)) return "ass";
  if (/\d{1,2}:\d{2}:\d{2},\d{1,3}\s*-->/.test(source)) return "srt";
  if (/\d{1,2}:\d{2}(:\d{2})?\.\d{1,3}\s*-->/.test(source)) return "vtt";
  return null;
}

/** Parse `HH:MM:SS,mmm` / `MM:SS.mmm` / `H:MM:SS.cc` into milliseconds. */
export function parseTimestamp(raw: string): number | null {
  const text = raw.trim().replace(",", ".");
  const match = /^(?:(\d+):)?(\d{1,2}):(\d{1,2})(?:\.(\d{1,3}))?$/.exec(text);
  if (!match) return null;
  const hours = Number(match[1] ?? 0);
  const minutes = Number(match[2]);
  const seconds = Number(match[3]);
  const fractionText = match[4] ?? "0";
  // ASS uses centiseconds ("0:00:01.50" = 1500 ms), SRT/VTT use 3 digits.
  const fraction = fractionText.length === 3 ? Number(fractionText) : Number(fractionText.padEnd(3, "0"));
  if (minutes > 59 || seconds > 59) return null;
  return hours * 3600000 + minutes * 60000 + seconds * 1000 + fraction;
}

/**
 * `HH:MM:SS<sep>mmm` for SRT and WebVTT.
 *
 * Millisecond precision only: `millis` is always 0-999 and never rounded, so
 * there is no carry to get wrong here. Sub-second rounding lives in
 * `formatAssTime`, which needs the carry handled explicitly.
 */
function formatClock(ms: number, separator: string): string {
  const clamped = Math.max(0, Math.round(ms));
  const hours = Math.floor(clamped / 3600000);
  const minutes = Math.floor((clamped % 3600000) / 60000);
  const seconds = Math.floor((clamped % 60000) / 1000);
  const fraction = pad(clamped % 1000, 3);
  return `${pad(hours)}:${pad(minutes)}:${pad(seconds)}${separator}${fraction}`;
}

/** SRT timestamp: `00:00:01,500`. */
export function formatSrtTime(ms: number): string {
  return formatClock(ms, ",");
}

/** WebVTT timestamp: `00:00:01.500`. */
export function formatVttTime(ms: number): string {
  return formatClock(ms, ".");
}

/**
 * ASS timestamp: `0:00:01.50` (hours not padded, minutes/seconds padded,
 * centiseconds always two digits).
 *
 * 🔴 Round in the centisecond domain, THEN split. The old code did
 * `Math.round((ms % 1000) / 10)` and padded that on its own, so any value whose
 * millisecond remainder rounded up to 100 produced a three-digit field with no
 * carry into the seconds — 59999 ms rendered as `0:00:59.100` instead of
 * `0:01:00.00`. Rounding to whole centiseconds first makes the carry automatic.
 */
export function formatAssTime(ms: number): string {
  const centiseconds = Math.round(Math.max(0, ms) / 10);
  const hours = Math.floor(centiseconds / 360000);
  const minutes = Math.floor((centiseconds % 360000) / 6000);
  const seconds = Math.floor((centiseconds % 6000) / 100);
  const centis = centiseconds % 100;
  return `${hours}:${pad(minutes)}:${pad(seconds)}.${pad(centis, 2)}`;
}

// ---------------------------------------------------------------------------
// Parsing
// ---------------------------------------------------------------------------

function parseSrt(source: string): ToolOutcome<Cue[]> {
  const cues: Cue[] = [];
  const blocks = source.replace(/\r\n?/g, "\n").split(/\n{2,}/);
  for (const block of blocks) {
    const lines = block.split("\n").filter((line, i) => i === 0 || line.trim() !== "");
    if (lines.length === 0) continue;
    let cursor = 0;
    // Optional numeric counter line.
    if (/^\d+$/.test(lines[0].trim())) cursor = 1;
    const timeLine = lines[cursor];
    if (!timeLine || !timeLine.includes("-->")) continue;
    const [startRaw, endRaw] = timeLine.split("-->");
    const startMs = parseTimestamp(startRaw ?? "");
    // The right-hand side usually starts with a space: trim before splitting.
    const endMs = parseTimestamp((endRaw ?? "").trim().split(/\s+/)[0] ?? "");
    if (startMs === null || endMs === null) continue;
    const text = lines.slice(cursor + 1).join("\n").trim();
    if (!text) continue;
    cues.push({ index: cues.length + 1, startMs, endMs, text });
  }
  if (cues.length === 0) {
    return fail("No SRT cues were found. Expected blocks like \"1 / 00:00:01,000 --> 00:00:03,000 / text\".");
  }
  return ok(cues);
}

function parseVtt(source: string): ToolOutcome<Cue[]> {
  const cues: Cue[] = [];
  const blocks = source
    .replace(/^\uFEFF/, "")
    .replace(/\r\n?/g, "\n")
    .split(/\n{2,}/);
  for (const block of blocks) {
    const lines = block.split("\n");
    if (lines.length === 0) continue;
    const first = lines[0].trim();
    if (/^WEBVTT/.test(first) || /^NOTE/.test(first) || /^STYLE/.test(first) || /^REGION/.test(first)) {
      continue;
    }
    let cursor = 0;
    let id: string | undefined;
    if (!lines[0].includes("-->")) {
      id = lines[0].trim();
      cursor = 1;
    }
    const timeLine = lines[cursor];
    if (!timeLine || !timeLine.includes("-->")) continue;
    const [startRaw, rest] = timeLine.split("-->");
    const restParts = (rest ?? "").trim().split(/\s+/);
    const endRaw = restParts.shift() ?? "";
    const startMs = parseTimestamp(startRaw ?? "");
    const endMs = parseTimestamp(endRaw);
    if (startMs === null || endMs === null) continue;
    const text = lines.slice(cursor + 1).join("\n").trim();
    if (!text) continue;
    cues.push({
      index: cues.length + 1,
      startMs,
      endMs,
      text,
      id,
      settings: restParts.length ? restParts.join(" ") : undefined,
    });
  }
  if (cues.length === 0) {
    return fail("No WebVTT cues were found. Expected blocks like \"00:00:01.000 --> 00:00:03.000\".");
  }
  return ok(cues);
}

function parseAss(source: string): ToolOutcome<Cue[]> {
  const normalized = source.replace(/\r\n?/g, "\n");
  const eventsIndex = normalized.search(/\[Events\]/i);
  if (eventsIndex < 0) {
    return fail("This ASS/SSA file has no [Events] section, so there are no subtitle lines to read.");
  }
  const section = normalized.slice(eventsIndex);
  const lines = section.split("\n");
  let fields: string[] = ["layer", "start", "end", "style", "name", "marginl", "marginr", "marginv", "effect", "text"];

  const cues: Cue[] = [];
  for (const rawLine of lines) {
    const line = rawLine.trim();
    if (/^Format:/i.test(line)) {
      fields = line
        .slice(line.indexOf(":") + 1)
        .split(",")
        .map((f) => f.trim().toLowerCase());
      continue;
    }
    if (!/^Dialogue:/i.test(line)) continue;
    const payload = line.slice(line.indexOf(":") + 1).trimStart();
    const parts = splitAssFields(payload, fields.length);
    const map: Record<string, string> = {};
    fields.forEach((field, i) => {
      map[field] = parts[i] ?? "";
    });
    const startMs = parseTimestamp(map.start ?? "");
    const endMs = parseTimestamp(map.end ?? "");
    if (startMs === null || endMs === null) continue;
    const text = (map.text ?? "").replace(/\\N/gi, "\n").replace(/\\n/g, "\n");
    if (!text.trim()) continue;
    cues.push({
      index: cues.length + 1,
      startMs,
      endMs,
      text,
      style: map.style || undefined,
      name: map.name || undefined,
    });
  }

  if (cues.length === 0) {
    return fail("No Dialogue lines were found in the [Events] section of this ASS file.");
  }
  return ok(cues);
}

/** ASS Dialogue lines are comma separated, but the Text field may contain commas. */
function splitAssFields(payload: string, fieldCount: number): string[] {
  const out: string[] = [];
  let cursor = 0;
  for (let i = 0; i < fieldCount - 1; i += 1) {
    const comma = payload.indexOf(",", cursor);
    if (comma < 0) break;
    out.push(payload.slice(cursor, comma));
    cursor = comma + 1;
  }
  out.push(payload.slice(cursor));
  return out;
}

/** Parse any supported format. */
export function parseSubtitles(source: string, format?: SubtitleFormat): ToolOutcome<Cue[]> {
  const trimmed = (source || "").trim();
  if (!trimmed) return fail("Paste or open a subtitle file first.");
  const resolved = format ?? detectFormat(trimmed);
  if (!resolved) {
    return fail(
      "Could not recognise the subtitle format. Supported: SRT (.srt), WebVTT (.vtt) and ASS/SSA (.ass)."
    );
  }
  if (resolved === "srt") return parseSrt(trimmed);
  if (resolved === "vtt") return parseVtt(trimmed);
  return parseAss(trimmed);
}

// ---------------------------------------------------------------------------
// Serialisation
// ---------------------------------------------------------------------------

function serializeSrt(cues: Cue[]): string {
  return cues
    .map((cue, i) => `${i + 1}\n${formatSrtTime(cue.startMs)} --> ${formatSrtTime(cue.endMs)}\n${cue.text}`)
    .join("\n\n")
    .concat("\n");
}

function serializeVtt(cues: Cue[]): string {
  const blocks = cues.map((cue, i) => {
    const id = cue.id ? `${cue.id}\n` : "";
    const settings = cue.settings ? ` ${cue.settings}` : "";
    return `${id}${formatVttTime(cue.startMs)} --> ${formatVttTime(cue.endMs)}${settings}\n${cue.text}`;
  });
  return `WEBVTT\n\n${blocks.join("\n\n")}\n`;
}

function serializeAss(cues: Cue[]): string {
  const header = [
    "[Script Info]",
    "Title: Converted by Craftisle Subtitle Converter",
    "ScriptType: v4.00+",
    "WrapStyle: 0",
    "ScaledBorderAndShadow: yes",
    "",
    "[V4+ Styles]",
    "Format: Name, Fontname, Fontsize, PrimaryColour, SecondaryColour, OutlineColour, BackColour, Bold, Italic, Underline, StrikeOut, ScaleX, ScaleY, Spacing, Angle, BorderStyle, Outline, Shadow, Alignment, MarginL, MarginR, MarginV, Encoding",
    "Style: Default,Arial,20,&H00FFFFFF,&H000000FF,&H00000000,&H00000000,0,0,0,0,100,100,0,0,1,2,0,2,10,10,10,1",
    "",
    "[Events]",
    "Format: Layer, Start, End, Style, Name, MarginL, MarginR, MarginV, Effect, Text",
  ].join("\n");
  const lines = cues.map((cue) => {
    const style = cue.style || "Default";
    const name = cue.name || "";
    const text = cue.text.replace(/\n/g, "\\N");
    return `Dialogue: 0,${formatAssTime(cue.startMs)},${formatAssTime(cue.endMs)},${style},${name},0,0,0,,${text}`;
  });
  return `${header}\n${lines.join("\n")}\n`;
}

/** Write cues in the requested format. */
export function serializeSubtitles(cues: Cue[], format: SubtitleFormat): string {
  if (format === "srt") return serializeSrt(cues);
  if (format === "vtt") return serializeVtt(cues);
  return serializeAss(cues);
}

/** Move every cue (or only cues from `fromIndex` on) by `offsetMs` milliseconds. */
export function shiftCues(cues: Cue[], offsetMs: number, fromIndex = 1): Cue[] {
  return cues.map((cue, i) => {
    if (i + 1 < fromIndex) return cue;
    const startMs = Math.max(0, cue.startMs + offsetMs);
    const endMs = Math.max(startMs, cue.endMs + offsetMs);
    return { ...cue, startMs, endMs };
  });
}

export interface ConvertOptions {
  from?: SubtitleFormat;
  to: SubtitleFormat;
  /** Time shift in milliseconds, may be negative. */
  offsetMs?: number;
  /** Only shift cues from this 1-based ordinal onwards (default: all). */
  shiftFrom?: number;
}

export interface ConvertResult {
  text: string;
  cueCount: number;
  detectedFrom: SubtitleFormat;
  firstStartMs: number;
  lastEndMs: number;
  skipped: number;
}

/** Parse → shift → serialise, with a summary for the UI. */
export function convertSubtitles(source: string, options: ConvertOptions): ToolOutcome<ConvertResult> {
  const parsed = parseSubtitles(source, options.from);
  if (!parsed.ok) return parsed;

  const offset = Number.isFinite(options.offsetMs) ? Number(options.offsetMs) : 0;
  const fromIndex = Math.max(1, Math.trunc(options.shiftFrom ?? 1));
  const shifted = offset === 0 ? parsed.value : shiftCues(parsed.value, offset, fromIndex);
  const text = serializeSubtitles(shifted, options.to);

  const firstStartMs = shifted.reduce((min, cue) => Math.min(min, cue.startMs), Number.POSITIVE_INFINITY);
  const lastEndMs = shifted.reduce((max, cue) => Math.max(max, cue.endMs), 0);

  return ok({
    text,
    cueCount: shifted.length,
    detectedFrom: options.from ?? detectFormat(source) ?? "srt",
    firstStartMs: Number.isFinite(firstStartMs) ? firstStartMs : 0,
    lastEndMs,
    skipped: 0,
  });
}

// ---------------------------------------------------------------------------
// Quality checks and two-point retiming
// ---------------------------------------------------------------------------

export interface CheckOptions {
  /** Characters per second above which a cue is considered unreadable. */
  maxCps?: number;
  /** Maximum characters on one line. */
  maxLineLength?: number;
  maxLines?: number;
  minDurationMs?: number;
  maxDurationMs?: number;
  /** Flag gaps shorter than this between consecutive cues. 0 disables. */
  minGapMs?: number;
}

export type CheckLevel = "error" | "warning";

export interface CueIssue {
  level: CheckLevel;
  /** 1-based cue ordinal the issue belongs to. */
  cue: number;
  code: string;
  message: string;
}

/**
 * Find the things that actually annoy viewers: unreadable density, cues that
 * flash past, lines that overflow the safe area, and overlaps. Thresholds are
 * exposed because a 12-character Japanese cue and a 42-character German cue are
 * both "normal" and a single hard-coded number would flag one of them wrongly.
 */
export function checkCues(cues: Cue[], options: CheckOptions = {}): CueIssue[] {
  const maxCps = options.maxCps ?? 21;
  const maxLineLength = options.maxLineLength ?? 42;
  const maxLines = options.maxLines ?? 2;
  const minDuration = options.minDurationMs ?? 700;
  const maxDuration = options.maxDurationMs ?? 7000;
  const minGap = options.minGapMs ?? 0;
  const issues: CueIssue[] = [];

  for (const cue of cues) {
    const duration = cue.endMs - cue.startMs;
    if (duration <= 0) {
      issues.push({ level: "error", cue: cue.index, code: "negative-duration", message: `第 ${cue.index} 条结束时间不晚于开始时间。` });
    } else {
      if (duration < minDuration) {
        issues.push({ level: "warning", cue: cue.index, code: "short-duration", message: `第 ${cue.index} 条只显示 ${duration} ms，短于 ${minDuration} ms。` });
      }
      if (duration > maxDuration) {
        issues.push({
          level: "warning",
          cue: cue.index,
          code: "long-duration",
          message: `第 ${cue.index} 条停留 ${(duration / 1000).toFixed(1)} s，超过 ${(maxDuration / 1000).toFixed(1)} s。`,
        });
      }
      const chars = cue.text.replace(/\s+/g, "").length;
      const cps = chars / (duration / 1000);
      if (cps > maxCps) {
        issues.push({
          level: "warning",
          cue: cue.index,
          code: "reading-speed",
          message: `第 ${cue.index} 条 ${cps.toFixed(1)} 字/秒，超过 ${maxCps}（${chars} 字 / ${(duration / 1000).toFixed(2)} s）。`,
        });
      }
    }

    if (!cue.text.trim()) {
      issues.push({ level: "error", cue: cue.index, code: "empty-text", message: `第 ${cue.index} 条没有任何文字。` });
    }
    const lines = cue.text.split("\n");
    if (lines.length > maxLines) {
      issues.push({ level: "warning", cue: cue.index, code: "too-many-lines", message: `第 ${cue.index} 条有 ${lines.length} 行，超过 ${maxLines} 行。` });
    }
    lines.forEach((line, position) => {
      if (line.length > maxLineLength) {
        issues.push({
          level: "warning",
          cue: cue.index,
          code: "line-too-long",
          message: `第 ${cue.index} 条第 ${position + 1} 行 ${line.length} 字符，超过 ${maxLineLength}。`,
        });
      }
    });
  }

  // Sort a copy: an unsorted file must still report the overlaps it contains.
  const sorted = [...cues].sort((a, b) => a.startMs - b.startMs);
  for (let index = 1; index < sorted.length; index += 1) {
    const previous = sorted[index - 1];
    const current = sorted[index];
    const gap = current.startMs - previous.endMs;
    if (gap < 0) {
      issues.push({
        level: "error",
        cue: current.index,
        code: "overlap",
        message: `第 ${current.index} 条与第 ${previous.index} 条重叠 ${-gap} ms。`,
      });
    } else if (minGap > 0 && gap < minGap) {
      issues.push({
        level: "warning",
        cue: current.index,
        code: "short-gap",
        message: `第 ${current.index} 条与第 ${previous.index} 条只隔 ${gap} ms，容易看成一条。`,
      });
    }
  }

  return issues;
}

/**
 * Two-point linear remap: whatever was at `sourceA` must end up at `targetA`,
 * and likewise for B. A constant offset cannot fix a track timed for a different
 * frame rate or a different cut, because the error grows across the timeline;
 * two anchors turn that into a scale plus offset.
 */
export function linearRemap(cues: Cue[], sourceA: number, targetA: number, sourceB: number, targetB: number): Cue[] {
  if (sourceA === sourceB) throw new Error("两个参考时间点不能相同。");
  const scale = (targetB - targetA) / (sourceB - sourceA);
  const map = (value: number) => Math.max(0, Math.round(targetA + (value - sourceA) * scale));
  return cues.map((cue) => {
    const startMs = map(cue.startMs);
    const endMs = Math.max(startMs + 1, map(cue.endMs));
    return { ...cue, startMs, endMs };
  });
}

/** Total time covered by cues, ignoring overlaps. */
export function totalCueDurationMs(cues: Cue[]): number {
  return cues.reduce((sum, cue) => sum + Math.max(0, cue.endMs - cue.startMs), 0);
}

/** Characters per second for one cue, the number the readability check uses. */
export function cueCps(cue: Cue): number {
  const duration = cue.endMs - cue.startMs;
  if (duration <= 0) return Number.POSITIVE_INFINITY;
  return cue.text.replace(/\s+/g, "").length / (duration / 1000);
}

export interface MergeOptions {
  /** Which language goes on the top line. */
  primaryFirst?: boolean;
  /** Keep cues from the secondary track that no primary cue overlaps. */
  keepUnmatched?: boolean;
}

function overlapMs(a: Cue, b: Cue): number {
  return Math.min(a.endMs, b.endMs) - Math.max(a.startMs, b.startMs);
}

/**
 * Combine two subtitle tracks into one bilingual track.
 *
 * Alignment is by overlap, not by index: translated files routinely have one
 * extra cue where the original had a line break, and pairing by position then
 * shifts every following line by one. A primary cue keeps its own timing and
 * takes the secondary text of whichever cue overlaps it most.
 */
export function mergeBilingual(primary: Cue[], secondary: Cue[], options: MergeOptions = {}): Cue[] {
  const { primaryFirst = true, keepUnmatched = false } = options;
  const used = new Set<number>();
  const merged: Cue[] = [];

  primary.forEach((cue, index) => {
    let bestIndex = -1;
    let bestOverlap = 0;
    secondary.forEach((candidate, candidateIndex) => {
      if (used.has(candidateIndex)) return;
      const overlap = overlapMs(cue, candidate);
      if (overlap > bestOverlap) {
        bestOverlap = overlap;
        bestIndex = candidateIndex;
      }
    });

    const lines = [cue.text.trim()];
    if (bestIndex >= 0) {
      used.add(bestIndex);
      const other = secondary[bestIndex].text.trim();
      if (other) lines[primaryFirst ? "push" : "unshift"](other);
    }
    merged.push({ ...cue, index: index + 1, text: lines.filter(Boolean).join("\n") });
  });

  if (keepUnmatched) {
    secondary.forEach((cue, index) => {
      if (used.has(index)) return;
      merged.push({ ...cue, index: merged.length + 1 });
    });
    merged.sort((left, right) => left.startMs - right.startMs);
    merged.forEach((cue, index) => {
      cue.index = index + 1;
    });
  }

  return merged;
}
