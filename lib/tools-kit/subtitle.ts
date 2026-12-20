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
