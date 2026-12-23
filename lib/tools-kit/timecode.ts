/**
 * SMPTE timecode arithmetic, including drop-frame.
 *
 * Drop-frame is the part everyone gets wrong, so it is spelled out here: at
 * 29.97 fps the timecode *labels* skip frame numbers 00 and 01 at the top of
 * every minute except every tenth minute. No frames are dropped — the goal is to
 * keep the label within a frame of wall-clock time over an hour, which plain
 * non-drop drifts away from by about 3.6 seconds.
 */

export interface Timecode {
  hours: number;
  minutes: number;
  seconds: number;
  frames: number;
  /** True when the source used the ";" drop-frame separator. */
  dropFrame: boolean;
}

const COLON_OR_SEMI = /^(\d{1,3}):([0-5]?\d):([0-5]?\d)([:;.])(\d{1,3})$/;
const SHORT = /^([0-5]?\d):([0-5]?\d)([.,])(\d{1,3})$/;

/** Accepts `01:23:45:12`, `01:23:45;12` (drop-frame) and `23:45.12`. */
export function parseTimecode(text: string): Timecode | null {
  const raw = text.trim();
  if (!raw) return null;

  const full = COLON_OR_SEMI.exec(raw);
  if (full) {
    return {
      hours: Number(full[1]),
      minutes: Number(full[2]),
      seconds: Number(full[3]),
      frames: Number(full[5]),
      dropFrame: full[4] === ";",
    };
  }

  const short = SHORT.exec(raw);
  if (short) {
    return {
      hours: 0,
      minutes: Number(short[1]),
      seconds: Number(short[2]),
      frames: Number(short[4]),
      dropFrame: false,
    };
  }

  return null;
}

/** Frames elapsed since 00:00:00:00, honouring the drop-frame label rules. */
export function timecodeToFrames(tc: Timecode, fps: number): number {
  const nominal = Math.round(fps);
  const base = ((tc.hours * 60 + tc.minutes) * 60 + tc.seconds) * nominal + tc.frames;
  if (!tc.dropFrame) return base;

  const dropFrames = Math.round(fps * 0.066666);
  const totalMinutes = tc.hours * 60 + tc.minutes;
  const droppedSoFar = dropFrames * (totalMinutes - Math.floor(totalMinutes / 10));
  return base - droppedSoFar;
}

/** Inverse of `timecodeToFrames`; the label is the one a deck would display. */
export function framesToTimecode(totalFrames: number, fps: number, dropFrame = false): string {
  const nominal = Math.round(fps);
  const safeFrames = Math.max(0, Math.round(totalFrames));
  let frames = safeFrames;

  if (dropFrame) {
    // Inverting the drop rule needs the minute number, but the minute number is
    // what the answer changes. Fixed-point iteration settles in two rounds, and
    // is far easier to check than the closed form found in most references —
    // which is usually off by the two dropped labels at every minute boundary.
    const dropFrames = Math.round(fps * 0.066666);
    const framesPerMinute = nominal * 60;
    let label = frames;
    for (let pass = 0; pass < 4; pass += 1) {
      const minutes = Math.floor(label / framesPerMinute);
      const next = frames + dropFrames * (minutes - Math.floor(minutes / 10));
      if (next === label) break;
      label = next;
    }
    frames = label;
  }

  const framesPart = frames % nominal;
  const totalSeconds = Math.floor(frames / nominal);
  const seconds = totalSeconds % 60;
  const totalMinutes = Math.floor(totalSeconds / 60);
  const minutes = totalMinutes % 60;
  const hours = Math.floor(totalMinutes / 60) % 24; // 24 h is the SMPTE wrap

  const pad = (value: number) => String(value).padStart(2, "0");
  return `${pad(hours)}:${pad(minutes)}:${pad(seconds)}${dropFrame ? ";" : ":"}${pad(framesPart)}`;
}

export function framesToSeconds(frames: number, fps: number): number {
  return frames / fps;
}

export function secondsToFrames(seconds: number, fps: number): number {
  return Math.round(seconds * fps);
}

/** Sum two timecodes as frame offsets. */
export function addTimecodes(a: Timecode, b: Timecode, fps: number): string {
  const total = timecodeToFrames(a, fps) + timecodeToFrames(b, fps);
  return framesToTimecode(total, fps, a.dropFrame || b.dropFrame);
}

/** a − b, clamped at zero because negative timecode is not representable. */
export function subtractTimecodes(a: Timecode, b: Timecode, fps: number): string {
  const total = Math.max(0, timecodeToFrames(a, fps) - timecodeToFrames(b, fps));
  return framesToTimecode(total, fps, a.dropFrame || b.dropFrame);
}

export interface FrameRateInfo {
  fps: number;
  label: string;
  dropFrameCapable: boolean;
}

export const FRAME_RATES: FrameRateInfo[] = [
  { fps: 23.976, label: "23.976（电影 24p 的 NTSC 变体）", dropFrameCapable: false },
  { fps: 24, label: "24（电影）", dropFrameCapable: false },
  { fps: 25, label: "25（PAL / 欧洲电视）", dropFrameCapable: false },
  { fps: 29.97, label: "29.97（NTSC）", dropFrameCapable: true },
  { fps: 30, label: "30", dropFrameCapable: false },
  { fps: 50, label: "50（PAL 高帧）", dropFrameCapable: false },
  { fps: 59.94, label: "59.94（NTSC 高帧）", dropFrameCapable: true },
  { fps: 60, label: "60", dropFrameCapable: false },
];

export function findFrameRate(fps: number): FrameRateInfo | undefined {
  return FRAME_RATES.find((item) => Math.abs(item.fps - fps) < 0.0005);
}

/** Wall-clock duration of a frame count, for the "how long is this" reading. */
export function formatDuration(ms: number): string {
  const total = Math.max(0, Math.round(ms));
  const hours = Math.floor(total / 3600000);
  const minutes = Math.floor((total % 3600000) / 60000);
  const seconds = Math.floor((total % 60000) / 1000);
  const millis = total % 1000;
  const pad = (value: number, size = 2) => String(value).padStart(size, "0");
  return `${hours > 0 ? `${hours}:` : ""}${pad(minutes)}:${pad(seconds)}.${pad(millis, 3)}`;
}
